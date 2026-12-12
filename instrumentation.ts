import * as Sentry from '@sentry/nextjs';

export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    await import('./sentry.server.config');

    // `next dev` prints only the root URL and sets PORT to the port in use.
    if (process.env.NODE_ENV === 'development') {
      console.log(
        `- Admin:         http://localhost:${process.env.PORT}/admin`,
      );
    }
  }

  if (process.env.NEXT_RUNTIME === 'edge') {
    await import('./sentry.edge.config');
  }
}

// Captures errors from Server Components, Route Handlers, and proxies.
export const onRequestError = Sentry.captureRequestError;
