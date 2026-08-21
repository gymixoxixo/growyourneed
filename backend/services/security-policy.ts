import crypto from "node:crypto";
import { AppError } from "../utils/error-handler";
import { listSchoolSettingsByKeys } from "./school-settings";

export interface SecurityPolicy {
  session_timeout_minutes: number;
  min_password_length: number;
  require_uppercase: boolean;
  require_numbers: boolean;
}

export const DEFAULT_SECURITY_POLICY: SecurityPolicy = {
  session_timeout_minutes: 30,
  min_password_length: 8,
  require_uppercase: true,
  require_numbers: true,
};

const SECURITY_SETTING_KEYS = new Set<keyof SecurityPolicy>([
  "session_timeout_minutes",
  "min_password_length",
  "require_uppercase",
  "require_numbers",
]);
const SECURITY_SETTING_STORAGE_KEYS = [
  "security_session_timeout_minutes",
  "security_min_password_length",
  "security_require_uppercase",
  "security_require_numbers",
] as const;

interface SecuritySettingRow {
  key: string;
  value: string;
}

const toBoolean = (value: string) => value === "true";

const toNumber = (value: string, fallback: number) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

export const normalizeSecurityPolicy = (input: Partial<SecurityPolicy>): SecurityPolicy => ({
  session_timeout_minutes: Math.min(
    1440,
    Math.max(
      5,
      Number.isFinite(input.session_timeout_minutes)
        ? Number(input.session_timeout_minutes)
        : DEFAULT_SECURITY_POLICY.session_timeout_minutes,
    ),
  ),
  min_password_length: Math.min(
    32,
    Math.max(
      8,
      Number.isFinite(input.min_password_length)
        ? Number(input.min_password_length)
        : DEFAULT_SECURITY_POLICY.min_password_length,
    ),
  ),
  require_uppercase: input.require_uppercase ?? DEFAULT_SECURITY_POLICY.require_uppercase,
  require_numbers: input.require_numbers ?? DEFAULT_SECURITY_POLICY.require_numbers,
});

const buildSecurityPolicyFromRows = (rows: readonly SecuritySettingRow[]): SecurityPolicy => {
  const partial: Partial<SecurityPolicy> = {};

  for (const row of rows) {
    const field = row.key.replace("security_", "") as keyof SecurityPolicy;
    if (!SECURITY_SETTING_KEYS.has(field)) {
      continue;
    }

    if (field === "require_uppercase" || field === "require_numbers") {
      partial[field] = toBoolean(row.value);
      continue;
    }

    partial[field] = toNumber(row.value, DEFAULT_SECURITY_POLICY[field] as number) as never;
  }

  return normalizeSecurityPolicy(partial);
};

export const getSecurityPolicyForSchool = async (
  schoolId: string | null,
): Promise<SecurityPolicy> => {
  if (!schoolId) {
    return DEFAULT_SECURITY_POLICY;
  }

  const rows = await listSchoolSettingsByKeys(schoolId, SECURITY_SETTING_STORAGE_KEYS);
  return buildSecurityPolicyFromRows(rows);
};

export const getSecurityPolicy = getSecurityPolicyForSchool;

const resolveSecurityPolicy = async (
  policyOrSchoolId: SecurityPolicy | string | null,
): Promise<SecurityPolicy> =>
  typeof policyOrSchoolId === "string" || policyOrSchoolId === null
    ? getSecurityPolicy(policyOrSchoolId)
    : normalizeSecurityPolicy(policyOrSchoolId);

const assertPasswordAgainstPolicy = (password: string, policy: SecurityPolicy) => {
  if (password.length < policy.min_password_length) {
    throw new AppError(
      `Password must be at least ${policy.min_password_length} characters long.`,
      400,
    );
  }

  if (policy.require_uppercase && !/[A-Z]/.test(password)) {
    throw new AppError("Password must include at least one uppercase letter.", 400);
  }

  if (policy.require_numbers && !/\d/.test(password)) {
    throw new AppError("Password must include at least one number.", 400);
  }

  return policy;
};

export const assertPasswordMeetsPolicy = async (
  password: string,
  policyOrSchoolId: SecurityPolicy | string | null,
): Promise<SecurityPolicy> => {
  const policy = await resolveSecurityPolicy(policyOrSchoolId);
  return assertPasswordAgainstPolicy(password, policy);
};

export const generatePolicyCompliantTemporaryPassword = async (
  policyOrSchoolId: SecurityPolicy | string | null,
): Promise<string> => {
  const policy = await resolveSecurityPolicy(policyOrSchoolId);
  const alphabet = "abcdefghijkmnopqrstuvwxyz";
  const uppercase = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const numbers = "23456789";
  const extras = "!@$%";
  const allCharacters = `${alphabet}${uppercase}${numbers}${extras}`;

  const required = [
    alphabet[Math.floor(Math.random() * alphabet.length)],
    policy.require_uppercase
      ? uppercase[Math.floor(Math.random() * uppercase.length)]
      : alphabet[Math.floor(Math.random() * alphabet.length)],
    policy.require_numbers
      ? numbers[Math.floor(Math.random() * numbers.length)]
      : alphabet[Math.floor(Math.random() * alphabet.length)],
    extras[Math.floor(Math.random() * extras.length)],
  ];

  while (required.length < policy.min_password_length) {
    const randomIndex = crypto.randomInt(0, allCharacters.length);
    required.push(allCharacters[randomIndex] ?? "x");
  }

  for (let index = required.length - 1; index > 0; index -= 1) {
    const swapIndex = crypto.randomInt(0, index + 1);
    [required[index], required[swapIndex]] = [required[swapIndex], required[index]];
  }

  const password = required.join("");
  assertPasswordAgainstPolicy(password, policy);
  return password;
};
