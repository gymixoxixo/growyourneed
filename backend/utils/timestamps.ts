const SQLITE_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;

export const parseDatabaseTimestampMs = (value: string | null | undefined): number | null => {
  if (!value) {
    return null;
  }

  const normalized = SQLITE_TIMESTAMP_PATTERN.test(value) ? `${value.replace(" ", "T")}Z` : value;
  const parsed = new Date(normalized).getTime();
  return Number.isFinite(parsed) ? parsed : null;
};

export const isDatabaseTimestampFuture = (
  value: string | null | undefined,
  nowMs = Date.now(),
): boolean => {
  const parsed = parseDatabaseTimestampMs(value);
  return parsed !== null && parsed > nowMs;
};
