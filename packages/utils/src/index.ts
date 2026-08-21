export function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

export function toErrorMessage(error: unknown): string {
  if (error instanceof Error && isNonEmptyString(error.message)) {
    return error.message;
  }

  if (isNonEmptyString(error)) {
    return error;
  }

  return "An unexpected error occurred.";
}

export function joinDefined(
  values: readonly (string | null | undefined)[],
  separator = " ",
): string {
  return values.filter(isNonEmptyString).join(separator);
}
