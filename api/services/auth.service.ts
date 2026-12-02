import api, { refreshAccessToken } from "../axios";
import { LoginCredentials, LoginResponse, UserData } from "../types/auth";
import { config, getSmartDepoUrl } from "@/lib/config";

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
    localStorage.removeItem("user");
    localStorage.removeItem("auth_expiry");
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
    const user = localStorage.getItem("user");

    if (!token || !user) {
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

  getUser: (): UserData | null => {
    try {
      const userData = localStorage.getItem("user");
      return userData ? JSON.parse(userData) : null;
    } catch (error) {
      console.error("Error parsing stored user:", error);
      return null;
    }
  },

  storeAuth: (
    accessToken: string,
    refreshToken: string,
    user: UserData,
    expiryDate?: string,
  ): void => {
    localStorage.setItem("auth_token", accessToken);
    localStorage.setItem("refresh_token", refreshToken);
    localStorage.setItem("user", JSON.stringify(user));
    localStorage.setItem(
      "user_emm_depo_id",
      ORG_TO_EMM_ID[user?.branch?.organization?.id]?.toString() || "",
    );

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
