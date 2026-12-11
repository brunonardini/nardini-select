import type { NextConfig } from 'next';
import { withSentryConfig } from '@sentry/nextjs/config';

// Netlify sets CONTEXT at build time (production, deploy-preview,
// branch-deploy), so deploy previews don't report as production.
const environment = process.env.CONTEXT ?? process.env.NODE_ENV;

// Set only by the CircleCI release job (nardini-select@X.Y.Z). Netlify deploy
// previews don't have it, so their release stays the built commit SHA.
const versionRelease = process.env.SENTRY_RELEASE;

const securityHeaders = [
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
  { key: 'Referrer-Policy', value: 'same-origin' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // `forbidden()` answers a signed-in non-admin with 403.
  experimental: { authInterrupts: true },
  async headers() {
    return ['/admin', '/admin/:path*', '/api/auth/:path*'].map((source) => ({
      source,
      headers: securityHeaders,
    }));
  },
  // `sharp` is a default server external package, loaded from node_modules
  // at run time. Its native binding loads libvips through the dynamic
  // linker, which the tracer cannot follow, so the upload route ships the
  // installed @img packages (the Linux x64 build on CircleCI) explicitly.
  outputFileTracingIncludes: {
    '/admin/api/catalogo/**/*': ['./node_modules/@img/**/*'],
  },
  env: {
    // Read by lib/catalog/io/image-store.ts. A Netlify build has CONTEXT;
    // the CLI deploy on CircleCI sets CONTEXT but not NETLIFY. Inlining
    // them keeps the image store on Netlify Blobs, checked against the
    // context, whatever the function sees. Local and E2E builds have
    // neither and use the local directory.
    CATALOG_IMAGE_RUNTIME:
      process.env.NETLIFY || process.env.CONTEXT ? 'netlify' : 'local',
    CATALOG_IMAGE_CONTEXT: process.env.CONTEXT ?? '',
    NEXT_PUBLIC_SENTRY_ENVIRONMENT: environment,
    ...(versionRelease && { NEXT_PUBLIC_SENTRY_RELEASE: versionRelease }),
  },
};

export default withSentryConfig(nextConfig, {
  org: 'bruno-nardini',
  project: 'nardini-select',

  // Uploads source maps for readable production stack traces. Without the
  // token (local builds, CI), the build still succeeds and skips the upload.
  // Client source maps are deleted after the upload, so they're never served.
  authToken: process.env.SENTRY_AUTH_TOKEN,
  widenClientFileUpload: true,

  release: {
    // Without SENTRY_RELEASE, the SDK names the release after the git commit.
    name: versionRelease,
    setCommits: { auto: true, ignoreMissing: true, ignoreEmpty: true },
    // Record a deploy only for versioned production releases.
    deploy: versionRelease ? { env: environment ?? 'production' } : false,
  },

  // Only print source map upload logs in CI.
  silent: !process.env.CI,
});
