// Server-only backend base URL resolver.
//
// Mirrors lib/config.getApiBaseUrl but runs inside route handlers. The URL is
// not a secret; it lives here so server routes (which proxy credentialed calls)
// resolve the same backend the client talks to, without importing client config.

export function getServerApiBaseUrl(): string {
  const isDev = process.env.NODE_ENV === "development";
  const url = isDev
    ? process.env.NEXT_PUBLIC_DEV_API_BASE_URL
    : process.env.NEXT_PUBLIC_PROD_API_BASE_URL;
  // Trim trailing slashes so callers can append "/account/auth/login/" cleanly.
  return (url || "").replace(/\/+$/, "");
}
