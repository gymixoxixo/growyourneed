interface CorsOriginPolicy {
  isProduction: boolean;
  configuredOrigins: string[];
}

const DEV_LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1"]);

export const parseCorsOriginList = (value?: string | null): string[] => {
  if (!value) {
    return [];
  }

  return [
    ...new Set(
      value
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    ),
  ];
};

export const isDevelopmentLoopbackOrigin = (origin: string): boolean => {
  try {
    const parsed = new URL(origin);
    return parsed.protocol === "http:" && DEV_LOOPBACK_HOSTS.has(parsed.hostname);
  } catch {
    return false;
  }
};

export const isCorsOriginAllowed = (
  origin: string | undefined | null,
  policy: CorsOriginPolicy,
): boolean => {
  if (origin === undefined || origin === null) {
    return true;
  }

  if (policy.configuredOrigins.includes(origin)) {
    return true;
  }

  if (!policy.isProduction && isDevelopmentLoopbackOrigin(origin)) {
    return true;
  }

  return false;
};

export const buildCorsOriginValidator =
  (policy: CorsOriginPolicy) =>
  (origin: string | undefined, callback: (err: Error | null, allow?: boolean) => void): void => {
    if (isCorsOriginAllowed(origin, policy)) {
      callback(null, true);
      return;
    }

    callback(new Error(`Origin ${origin} not allowed by CORS`), false);
  };
