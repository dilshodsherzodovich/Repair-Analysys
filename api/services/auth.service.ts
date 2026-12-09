import api, { refreshAccessToken } from "../axios";
import { LoginCredentials, LoginResponse, UserData } from "../types/auth";
import { config, getSmartDepoUrl } from "@/lib/config";

// Map organization_id to the EMM depo_id used by the TU-137 / TU-152 APIs.
const ORG_TO_EMM_ID: Record<number, number> = {
  1: 1,
  2: 2,
  3: 7,
  4: 6,
  5: 3,
  6: 4,
  7: 8,
  8: 5,
};

/** EMM depo id for the user's organization (from the server-provided user). */
export const getEmmDepoId = (user: UserData | null): number | undefined => {
  const orgId = user?.branch?.organization?.id;
  return orgId ? ORG_TO_EMM_ID[orgId] : undefined;
};

// Build an absolute URL on the API base the same way the axios instance does
// (baseURL + "/account/auth/..."), tolerating a trailing slash in the env var.
const apiUrl = (path: string): string =>
  `${config.api.baseUrl.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;

// One exchange per hand-off code: the code is single-use, so React StrictMode's
// double effect (or any re-render) must reuse the in-flight request.
const handoffExchanges = new Map<string, Promise<LoginResponse>>();

// Background refresh started by isAuthenticated() for an expired access token.
// Module-level so repeated checks (every render) share one attempt.
let expiredSessionRefresh: Promise<void> | null = null;

/**
 * The signed-in user, loaded from `/account/auth/me/` (useMe / loadMe) before
 * any page renders. Kept in memory only - never persisted, never taken from
 * the login response.
 */
let currentUser: UserData | null = null;

export const authService = {
  login: async (credentials: LoginCredentials): Promise<LoginResponse> => {
    try {
      const response = await api.post("/account/auth/login/", credentials);
      return response.data;
    } catch (error) {
      console.error("Login error:", error);
      throw error;
    }
  },

  /**
   * The current user as the server sees it. This is the only source of the
   * user's identity/role for UI decisions (via the `useMe` query); the user
   * object from the login/hand-off response is never trusted or stored.
   * Pass `accessToken` to query with a token that is not stored yet.
   */
  getMe: async (accessToken?: string): Promise<UserData> => {
    const response = await api.get<UserData>("/account/auth/me/", {
      ...(accessToken && {
        headers: { Authorization: `Bearer ${accessToken}` },
      }),
    });
    return response.data;
  },

  oauthCallback: async (code: string, state?: string): Promise<LoginResponse> => {
    const response = await api.get("/account/auth/oauth/callback/", {
      params: { code, ...(state !== undefined && { state }) },
    });
    return response.data;
  },

  /**
   * Exchange the one-time `auth_code` the portal hands over for a session.
   * Sent without an Authorization header (plain fetch, not the axios instance
   * which would attach any stale stored token). Rejects on non-2xx.
   */
  exchangeHandoffCode: (code: string): Promise<LoginResponse> => {
    let pending = handoffExchanges.get(code);
    if (!pending) {
      pending = fetch(apiUrl("/account/auth/handoff/exchange/"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      }).then(async (response) => {
        if (!response.ok) {
          throw new Error(`Auth code exchange failed (${response.status})`);
        }
        return (await response.json()) as LoginResponse;
      });
      handoffExchanges.set(code, pending);
    }
    return pending;
  },

  /**
   * Revoke the current session on the server. Never rejects: a failed or slow
   * request must not block the local logout (capped at a few seconds).
   * `keepalive` lets it complete even if the page navigates away.
   */
  revokeSession: async (): Promise<void> => {
    const access = localStorage.getItem("auth_token");
    const refresh = localStorage.getItem("refresh_token");
    if (!access) return;
    try {
      const request = fetch(apiUrl("/account/auth/logout/"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${access}`,
        },
        body: JSON.stringify({ refresh: refresh || "" }),
        keepalive: true,
      });
      await Promise.race([
        request,
        new Promise((resolve) => setTimeout(resolve, 3000)),
      ]);
    } catch (error) {
      console.error("Logout request failed:", error);
    }
  },

  clearStorage: (): void => {
    localStorage.removeItem("auth_token");
    localStorage.removeItem("refresh_token");
    localStorage.removeItem("auth_expiry");
    // Legacy keys: the user profile is no longer persisted client-side.
    localStorage.removeItem("user");
    localStorage.removeItem("user_emm_depo_id");
  },

  /**
   * Log out locally and send the user back to the portal.
   * Pass `{ revoke: true }` for a user-initiated logout so the server-side
   * session is revoked too; omit it when the session is already invalid
   * (expired token, 401), since there is nothing left to revoke.
   */
  logout: async (options?: { revoke?: boolean }): Promise<void> => {
    // revokeSession reads the tokens, so it must run BEFORE clearing storage.
    if (options?.revoke) {
      await authService.revokeSession();
    }
    authService.clearStorage();
    if (typeof window !== "undefined") {
      window.location.href = `${getSmartDepoUrl()}/?redirect_uri=${encodeURIComponent(
        window.location.origin,
      )}&clear_session=true`
    }
  },

  isAuthenticated: (): boolean => {
    const token = localStorage.getItem("auth_token");

    if (!token) {
      return false;
    }

    const expiry = localStorage.getItem("auth_expiry");
    if (expiry) {
      const expiryDate = new Date(expiry);
      const now = new Date();
      const isExpired = expiryDate <= now;

      if (isExpired) {
        // The refresh token may still be valid: refresh (single-flight) and
        // only log out if that fails, instead of logging out right away.
        if (authService.getRefreshToken()) {
          if (!expiredSessionRefresh) {
            expiredSessionRefresh = refreshAccessToken()
              .then((access) => {
                if (!access) authService.logout();
              })
              .finally(() => {
                expiredSessionRefresh = null;
              });
          }
          return true;
        }
        authService.logout();
        return false;
      }
    }

    return true;
  },

  getToken: (): string | null => {
    return localStorage.getItem("auth_token");
  },

  getRefreshToken: (): string | null => {
    return localStorage.getItem("refresh_token");
  },

  /** The server-provided user (see `currentUser`), or null before it loaded. */
  getUser: (): UserData | null => currentUser,

  setUser: (user: UserData | null): void => {
    currentUser = user;
  },

  /** Persist the session tokens only; the user comes from `getMe`. */
  storeAuth: (
    accessToken: string,
    refreshToken: string,
    expiryDate?: string,
  ): void => {
    localStorage.setItem("auth_token", accessToken);
    localStorage.setItem("refresh_token", refreshToken);

    if (expiryDate) {
      localStorage.setItem("auth_expiry", expiryDate);
    }
  },

  storeToken: (token: string, expiryDate: string): void => {
    localStorage.setItem("auth_token", token);
    localStorage.setItem("auth_expiry", expiryDate);
  },

  getTokenExpiry: (token: string): Date | null => {
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));
      return new Date(payload.exp * 1000);
    } catch (error) {
      console.error("Error decoding token:", error);
      return null;
    }
  },
};

// Old builds kept the login response (incl. role) under "user". Nothing reads it
// any more; delete it as soon as the app loads so no editable copy of the user
// profile stays in the browser. The user always comes from /account/auth/me/.
if (typeof window !== "undefined") {
  localStorage.removeItem("user");
  localStorage.removeItem("user_emm_depo_id");
}
