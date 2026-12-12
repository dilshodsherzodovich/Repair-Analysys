// Shared Sentry SDK options for the browser, Node.js server and edge runtimes.
// Errors go to the self-hosted GlitchTip (this app's "<name>-web" project), not sentry.io.
//
// Errors only: no performance tracing, no session replay, no logs.
// Nothing is sent when the DSN is empty (local dev, CI builds without it).
import type { ErrorEvent } from "@sentry/nextjs";

// Default integrations we do not want:
// - Console: records console.* output as breadcrumbs, which can hold API
//   responses with personal data.
// - BrowserSession: sends a "session" ping on every page load (release health),
//   which we do not use.
const DROPPED_INTEGRATIONS = ["Console", "BrowserSession"];

// Query params that must never leave the app (SSO callback code/state,
// WebSocket tickets, personal ids). Keys/tokens/passwords are always filtered
// by the SDK on top of this list.
const DENIED_QUERY_PARAMS = ["code", "state", "ticket", "pinfl", "jshr", "jshshir", "passport", "phone"];

function stripQuery(url: unknown): unknown {
  if (typeof url !== "string") return url;
  const i = url.indexOf("?");
  return i === -1 ? url : `${url.slice(0, i)}?[Filtered]`;
}

// Breadcrumb URLs (navigation, fetch, xhr) keep their raw query string, which
// the urlQueryParams setting does not cover: drop the query part entirely.
function scrubEvent(event: ErrorEvent): ErrorEvent {
  for (const crumb of event.breadcrumbs ?? []) {
    if (!crumb.data) continue;
    for (const key of ["url", "from", "to"]) {
      if (key in crumb.data) crumb.data[key] = stripQuery(crumb.data[key]);
    }
  }
  if (event.request) {
    delete event.request.cookies;
    delete event.request.data;
  }
  return event;
}

export function sentryOptions(dsn: string | undefined) {
  return {
    dsn: dsn || undefined,
    enabled: Boolean(dsn),
    environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT || "production",
    tracesSampleRate: 0,
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: { request: { deny: ["cookie", "authorization", "x-forwarded-for", "x-real-ip"] }, response: false },
      httpBodies: [],
      urlQueryParams: { deny: DENIED_QUERY_PARAMS },
    },
    ignoreErrors: [
      // Browser noise, not bugs in our code.
      "ResizeObserver loop limit exceeded",
      "ResizeObserver loop completed with undelivered notifications",
      "Non-Error promise rejection captured",
      // Flaky client networks; backend outages are reported by the API's own project.
      "Network Error",
      "Failed to fetch",
      "NetworkError when attempting to fetch resource.",
      "Load failed",
      "AbortError",
      "canceled",
    ],
    denyUrls: [/^chrome-extension:\/\//, /^moz-extension:\/\//, /^safari(-web)?-extension:\/\//],
    beforeSend: scrubEvent,
    integrations: <T extends { name: string }>(defaults: T[]) =>
      defaults.filter((i) => !DROPPED_INTEGRATIONS.includes(i.name)),
  };
}
