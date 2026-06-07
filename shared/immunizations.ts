export interface ImmunizationEntrySummary {
  name: string | null;
  status: string | null;
  date: string | null;
  notes: string | null;
}

export const IMMUNIZATION_NAME_KEYS = [
  "name",
  "vaccine",
  "vaccine_name",
  "immunization",
  "title",
  "label",
] as const;

export const IMMUNIZATION_STATUS_KEYS = ["status", "state", "result"] as const;

export const IMMUNIZATION_DATE_KEYS = [
  "date",
  "administered_at",
  "date_administered",
  "completed_at",
  "received_at",
] as const;

export const IMMUNIZATION_NOTES_KEYS = [
  "notes",
  "note",
  "comment",
  "remarks",
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function textFromValue(value: unknown): string | null {
  if (typeof value === "string" && value.trim()) return value.trim();
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "boolean") return value ? "true" : "false";
  return null;
}

function textFromKeys(record: Record<string, unknown>, keys: readonly string[]) {
  for (const key of keys) {
    const value = textFromValue(record[key]);
    if (value) return value;
  }
  return null;
}

function hasMeaningfulJsonValue(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (textFromValue(value)) return true;
  if (Array.isArray(value)) return value.some(hasMeaningfulJsonValue);
  if (isRecord(value)) return Object.values(value).some(hasMeaningfulJsonValue);
  return false;
}

function entryHasValue(entry: ImmunizationEntrySummary) {
  return Boolean(entry.name || entry.status || entry.date || entry.notes);
}

function parseTextEntries(value: string): ImmunizationEntrySummary[] {
  return value
    .split(/[,;\n]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .map((name) => ({
      name,
      status: null,
      date: null,
      notes: null,
    }));
}

function entryFromRecord(
  record: Record<string, unknown>,
): ImmunizationEntrySummary | null {
  const entry = {
    name: textFromKeys(record, IMMUNIZATION_NAME_KEYS),
    status: textFromKeys(record, IMMUNIZATION_STATUS_KEYS),
    date: textFromKeys(record, IMMUNIZATION_DATE_KEYS),
    notes: textFromKeys(record, IMMUNIZATION_NOTES_KEYS),
  };

  if (entryHasValue(entry)) return entry;

  const firstMeaningfulValue = Object.values(record)
    .map(textFromValue)
    .find((value): value is string => value !== null);

  return firstMeaningfulValue
    ? {
        name: firstMeaningfulValue,
        status: null,
        date: null,
        notes: null,
      }
    : null;
}

function entryFromValue(value: unknown): ImmunizationEntrySummary | null {
  const text = textFromValue(value);
  if (text) {
    return {
      name: text,
      status: null,
      date: null,
      notes: null,
    };
  }

  if (isRecord(value)) return entryFromRecord(value);
  return null;
}

export function parseImmunizationEntries(
  value: string | null | undefined,
): ImmunizationEntrySummary[] {
  const trimmed = value?.trim();
  if (!trimmed) return [];

  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      return parsed
        .map(entryFromValue)
        .filter((entry): entry is ImmunizationEntrySummary => entry !== null);
    }
    const entry = entryFromValue(parsed);
    return entry ? [entry] : [];
  } catch {
    return parseTextEntries(trimmed);
  }
}

export function hasImmunizationRecord(
  value: string | null | undefined,
): boolean {
  const trimmed = value?.trim();
  if (!trimmed) return false;

  const entries = parseImmunizationEntries(trimmed);
  if (entries.length > 0) return true;

  try {
    return hasMeaningfulJsonValue(JSON.parse(trimmed));
  } catch {
    return trimmed.length > 0;
  }
}

export function formatImmunizationEntry(
  entry: ImmunizationEntrySummary,
  fallback: string,
) {
  const title = entry.name ?? fallback;
  const details = [entry.status, entry.date].filter(
    (part): part is string => Boolean(part),
  );
  return details.length ? `${title} - ${details.join(" / ")}` : title;
}
