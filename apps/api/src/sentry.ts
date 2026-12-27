import * as Sentry from '@sentry/node';

/** Off unless SENTRY_DSN is set. Sends no cookies, bodies or IP addresses. */
export function startSentry() {
  const dsn = process.env.SENTRY_DSN;
  if (!dsn) return;
  Sentry.init({
    dsn,
    environment: process.env.APP_ENV ?? 'development',
    tracesSampleRate: 0,
    // Everything here is collected by default: customers' data must stay out
    dataCollection: {
      userInfo: false,
      cookies: false,
      httpHeaders: false,
      httpBodies: [],
      urlQueryParams: false,
      databaseQueryData: false,
    },
    beforeSend(event) {
      delete event.request;
      delete event.user;
      return event;
    },
  });
}
