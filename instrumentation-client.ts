// Browser-side error tracking (GlitchTip). NEXT_PUBLIC_* values are baked in
// at build time: NEXT_PUBLIC_SENTRY_DSN must be in .env when the image is built.
import * as Sentry from "@sentry/nextjs";

import { sentryOptions } from "./lib/sentry-options";

Sentry.init(sentryOptions(process.env.NEXT_PUBLIC_SENTRY_DSN));
