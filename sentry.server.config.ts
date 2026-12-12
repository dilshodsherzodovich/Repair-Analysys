// Node.js server-side error tracking (GlitchTip). Loaded from instrumentation.ts.
// SENTRY_DSN is read at runtime (container .env); falls back to the build-time public DSN.
import * as Sentry from "@sentry/nextjs";

import { sentryOptions } from "./lib/sentry-options";

Sentry.init(sentryOptions(process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN));
