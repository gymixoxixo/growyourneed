import * as Sentry from "@sentry/react";

interface MonitoringUser {
  id?: string;
  email?: string | null;
  name?: string | null;
  role?: string | null;
}

let monitoringInitialized = false;

export function initClientMonitoring() {
  if (monitoringInitialized) {
    return;
  }

  const dsn = import.meta.env.VITE_SENTRY_DSN;
  if (!dsn) {
    monitoringInitialized = true;
    return;
  }

  Sentry.init({
    dsn,
    tracesSampleRate: 0.1,
    environment: import.meta.env.MODE,
  });

  monitoringInitialized = true;
}

export function setMonitoringUser(user: MonitoringUser | null) {
  if (!user?.id) {
    Sentry.setUser(null);
    return;
  }

  Sentry.setUser({
    id: user.id,
    email: user.email ?? undefined,
    username: user.name ?? undefined,
    segment: user.role ?? undefined,
  });
}

export function addRouteBreadcrumb(pathname: string) {
  Sentry.addBreadcrumb({
    category: "navigation",
    message: pathname,
    level: "info",
  });
}

export function captureClientError(error: Error, context?: Record<string, string | undefined>) {
  Sentry.captureException(error, context ? { extra: context } : undefined);
}
