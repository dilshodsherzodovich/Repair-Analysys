import { withSentryConfig } from "@sentry/nextjs/config";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin();

/** @type {import('next').NextConfig} */
const nextConfig = {
  // --- ADD THIS FOR DOCKER ---
  output: "standalone",
  // ---------------------------

  eslint: {
    ignoreDuringBuilds: true,
  },
  typescript: {
    ignoreBuildErrors: true,
  },
  images: {
    unoptimized: true,
  },
};

// GlitchTip error tracking. Nothing is uploaded anywhere at build time (no
// source maps, no release creation, no telemetry); only the release name
// (SENTRY_RELEASE at build time, e.g. the git short SHA) goes into the bundles.
export default withSentryConfig(withNextIntl(nextConfig), {
  silent: true,
  telemetry: false,
  sourcemaps: { disable: true },
  release: {
    name: process.env.SENTRY_RELEASE || undefined,
    create: false,
    finalize: false,
  },
});
