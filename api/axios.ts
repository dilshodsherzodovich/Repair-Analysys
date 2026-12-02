import axios, {
  AxiosInstance,
  InternalAxiosRequestConfig,
  AxiosResponse,
} from "axios";
import { config, validateConfig } from "@/lib/config";

// Validate configuration on import
validateConfig();

// Create axios instance for main API
const api: AxiosInstance = axios.create({
  baseURL: config.api.baseUrl,
  timeout: config.api.timeout,
  headers: {
    "Content-Type": "application/json",
    "ngrok-skip-browser-warning": "any",
  },
});

// ---------------------------------------------------------------------------
// Silent access-token refresh
// ---------------------------------------------------------------------------

// Requests that must never trigger a refresh / retry on 401.
const NO_REFRESH_ENDPOINTS = [
  "/user/login/",
  "/auth/login/",
  "/auth/refresh/",
  "/auth/logout/",
  "/handoff/exchange/",
  "/oauth/callback/",
];

const isNoRefreshEndpoint = (url?: string): boolean =>
  !!url && NO_REFRESH_ENDPOINTS.some((path) => url.includes(path));

// Refresh proactively when the access token expires within this window.
const REFRESH_MARGIN_MS = 60 * 1000;

type AuthRequestConfig = InternalAxiosRequestConfig & {
  // Set when the stored access token was attached to this request.
  _usedStoredToken?: boolean;
  // Set once the request has been retried after a refresh.
  _retriedAfterRefresh?: boolean;
};

const getJwtExpiry = (token: string): Date | null => {
  try {
    const payload = JSON.parse(atob(token.split(".")[1]));
    return typeof payload.exp === "number" ? new Date(payload.exp * 1000) : null;
  } catch {
    return null;
  }
};

// Single-flight: every caller that needs a refresh shares this promise.
let refreshInFlight: Promise<string | null> | null = null;

/**
 * Exchange the stored refresh token for a new access token and store it the
 * same way login does (auth_token + auth_expiry from the JWT `exp`).
 * Resolves to the new access token, or null when there is no refresh token or
 * the refresh failed. Never rejects.
 */
export const refreshAccessToken = (): Promise<string | null> => {
  if (refreshInFlight) return refreshInFlight;

  const refresh = localStorage.getItem("refresh_token");
  if (!refresh) return Promise.resolve(null);

  // Plain fetch (not this axios instance): no Authorization header, no interceptors.
  refreshInFlight = fetch(
    `${config.api.baseUrl.replace(/\/+$/, "")}/account/auth/refresh/`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh }),
    }
  )
    .then(async (response) => {
      if (!response.ok) return null;
      const data = await response.json();
      const access: string | undefined = data?.access;
      if (!access) return null;

      // Logged out or logged in again while the refresh was in flight.
      if (localStorage.getItem("refresh_token") !== refresh) {
        return localStorage.getItem("auth_token");
      }

      localStorage.setItem("auth_token", access);
      const expiry = getJwtExpiry(access);
      if (expiry) {
        localStorage.setItem("auth_expiry", expiry.toISOString());
      } else {
        localStorage.removeItem("auth_expiry");
      }
      return access;
    })
    .catch((error) => {
      if (config.debug.enabled) {
        console.error("Token refresh failed:", error);
      }
      return null;
    })
    .finally(() => {
      refreshInFlight = null;
    });

  return refreshInFlight;
};

// Request interceptor to add auth token (but not for login endpoint)
api.interceptors.request.use(
  async (requestConfig: AuthRequestConfig) => {
    if (
      requestConfig.url?.includes("/user/login/") ||
      requestConfig.url?.includes("/auth/oauth/callback/")
    ) {
      return requestConfig;
    }

    // Don't override Authorization header if it's already set (for one-time tokens)
    if (requestConfig.headers?.Authorization) {
      return requestConfig;
    }

    let token = localStorage.getItem("auth_token");

    // Refresh first if the access token is (about to be) expired.
    if (
      token &&
      !isNoRefreshEndpoint(requestConfig.url) &&
      localStorage.getItem("refresh_token")
    ) {
      const expiry = getJwtExpiry(token);
      if (expiry && expiry.getTime() - Date.now() < REFRESH_MARGIN_MS) {
        const refreshed = await refreshAccessToken();
        if (refreshed) {
          token = refreshed;
        } else {
          // Already tried: a 401 must not trigger a second refresh.
          requestConfig._retriedAfterRefresh = true;
        }
      }
    }

    if (token && requestConfig.headers) {
      requestConfig.headers.Authorization = `Bearer ${token}`;
      requestConfig._usedStoredToken = true;
    }
    return requestConfig;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor for error handling
api.interceptors.response.use(
  (response: AxiosResponse) => {
    // Check if request has no_page parameter
    const hasNoPage =
      response.config.params?.no_page === true ||
      response.config.params?.no_page === "true" ||
      response.config.url?.includes("no_page=true");

    if (hasNoPage) {
      // Wrap response data in PaginatedData structure
      response.data = {
        results: response.data,
        count: response.data?.length || 0,
        next: null,
        previous: null,
      };
    }

    return response;
  },
  async (error) => {
    // Expired access token: refresh once (single-flight) and retry the request.
    const original = error.config as AuthRequestConfig | undefined;
    if (
      error.response?.status === 401 &&
      original?._usedStoredToken &&
      !original._retriedAfterRefresh &&
      !isNoRefreshEndpoint(original.url) &&
      localStorage.getItem("refresh_token")
    ) {
      original._retriedAfterRefresh = true;
      const newToken = await refreshAccessToken();
      if (newToken) {
        original.headers.Authorization = `Bearer ${newToken}`;
        return api(original);
      }
      // Refresh failed: fall through to the session-expired handling below.
    }

    // Only redirect to login for genuine authentication issues
    if (error.response?.status === 401) {
      const token = localStorage.getItem("auth_token");

      // Only redirect if:
      // 1. We have a token (meaning user was logged in)
      // 2. We are not already on the login page
      // 3. The error is specifically about authentication (not just any 401)
      if (
        token &&
        typeof window !== "undefined" &&
        !window.location.pathname.includes("/login")
      ) {
        // Check if this is likely a token expiration issue
        const errorMessage = error.response?.data?.message || "";
        const isAuthError =
          error.response?.data?.Unauthorized ||
          errorMessage.toLowerCase().includes("unauthorized") ||
          errorMessage.toLowerCase().includes("token") ||
          errorMessage.toLowerCase().includes("authentication");

        if (isAuthError) {
          console.log(
            "Authentication error detected, showing session expired modal..."
          );
          localStorage.removeItem("auth_token");
          localStorage.removeItem("refresh_token");
          localStorage.removeItem("user");
          localStorage.removeItem("auth_expiry");
          // Instead of redirecting, dispatch a custom event
          if (typeof window !== "undefined") {
            window.dispatchEvent(new Event("session-expired"));
          }
          // Do not redirect here; modal will handle re-login
        }
      }
    }

    // Log the error for debugging (only in development or when debug is enabled)
    if (config.debug.enabled) {
      console.error("API Error:", error);
    }

    return Promise.reject(error);
  }
);

export default api;
