import crypto from "node:crypto";
import { v4 as uuidv4 } from "uuid";
import type { SessionRegistryEntry } from "../../shared/platform";
import { knex, qAll, qGet, qRun } from "../db-query";
import { parseDatabaseTimestampMs } from "../utils/timestamps";
import { getSecurityPolicyForSchool } from "./security-policy";

const DEFAULT_SESSION_TTL_DAYS = 30;
const RETAIN_REVOKED_SESSION_DAYS = 30;

interface SessionUserScope {
  userId: string;
  schoolId: string | null;
  individualAccountId: string | null;
}

interface CreateAuthSessionInput extends SessionUserScope {
  refreshToken: string;
  ipAddress: string | null;
  userAgent: string | null;
}

interface SessionRegistryRow {
  id: string;
  user_id: string;
  school_id: string | null;
  individual_account_id: string | null;
  refresh_token_hash: string;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  last_seen_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
}

interface ScopedUser {
  id: string;
  role: string;
  school_id: string | null;
  individual_account_id: string | null;
}

type PublicSessionRow = Omit<SessionRegistryRow, "refresh_token_hash"> & {
  user_name: string | null;
  user_email: string;
  user_role: string;
};

const sessionTtlDays = Number(process.env.AUTH_SESSION_TTL_DAYS || DEFAULT_SESSION_TTL_DAYS);

const buildExpiryIso = () =>
  new Date(Date.now() + sessionTtlDays * 24 * 60 * 60 * 1000).toISOString();

const SESSION_SELECT = `SELECT
   id,
   user_id,
   school_id,
   individual_account_id,
   refresh_token_hash,
   ip_address,
   user_agent,
   created_at,
   last_seen_at,
   expires_at,
   revoked_at
 FROM session_registry`;

export const hashRefreshToken = (refreshToken: string) =>
  crypto.createHash("sha256").update(refreshToken).digest("hex");

const isAbsoluteSessionExpired = (expiresAt: string | null): boolean => {
  const expiresAtMs = parseDatabaseTimestampMs(expiresAt);
  return expiresAtMs !== null && expiresAtMs <= Date.now();
};

const isSessionIdleExpired = async (
  row: Pick<
    SessionRegistryRow,
    "created_at" | "last_seen_at" | "school_id" | "individual_account_id"
  >,
): Promise<boolean> => {
  const policy = await getSecurityPolicyForSchool(row.individual_account_id ? null : row.school_id);
  const lastActivity = row.last_seen_at || row.created_at;
  const lastActivityMs = parseDatabaseTimestampMs(lastActivity);
  if (lastActivityMs === null) {
    return false;
  }

  return Date.now() - lastActivityMs >= policy.session_timeout_minutes * 60 * 1000;
};

const isActiveSessionRow = async (row: SessionRegistryRow): Promise<boolean> => {
  if (row.revoked_at || isAbsoluteSessionExpired(row.expires_at)) {
    return false;
  }

  return !(await isSessionIdleExpired(row));
};

const mapActiveSessionRow = async (row?: SessionRegistryRow) => {
  if (!(row && (await isActiveSessionRow(row)))) {
    return;
  }

  return row;
};

export const findSessionByRefreshTokenHash = async (
  refreshTokenHash: string,
  options?: { activeOnly?: boolean },
): Promise<SessionRegistryRow | undefined> => {
  const row = await qGet<SessionRegistryRow>(
    `${SESSION_SELECT}
       WHERE refresh_token_hash = ?`,
    [refreshTokenHash],
  );

  if (options?.activeOnly === false) {
    return row;
  }

  return mapActiveSessionRow(row);
};

export const createAuthSession = async (
  input: CreateAuthSessionInput,
): Promise<{ sessionId: string; refreshTokenHash: string; expiresAt: string }> => {
  const sessionId = uuidv4();
  const expiresAt = buildExpiryIso();
  const refreshTokenHash = hashRefreshToken(input.refreshToken);
  const schoolId = input.individualAccountId ? null : input.schoolId;

  await knex("session_registry").insert({
    id: sessionId,
    user_id: input.userId,
    school_id: schoolId,
    individual_account_id: input.individualAccountId,
    refresh_token_hash: refreshTokenHash,
    ip_address: input.ipAddress,
    user_agent: input.userAgent,
    created_at: knex.fn.now(),
    last_seen_at: knex.fn.now(),
    expires_at: expiresAt,
  });

  return { sessionId, refreshTokenHash, expiresAt };
};

export const findSessionByRefreshToken = async (
  refreshToken: string,
): Promise<SessionRegistryRow | undefined> => {
  const refreshTokenHash = hashRefreshToken(refreshToken);
  return findSessionByRefreshTokenHash(refreshTokenHash);
};

export const findActiveSessionById = async (
  sessionId: string,
): Promise<SessionRegistryRow | undefined> => {
  const row = await qGet<SessionRegistryRow>(
    `${SESSION_SELECT}
       WHERE id = ?`,
    [sessionId],
  );

  return mapActiveSessionRow(row);
};

export const touchAuthSession = async (sessionId: string): Promise<void> => {
  await qRun(
    `UPDATE session_registry
     SET last_seen_at = CURRENT_TIMESTAMP
     WHERE id = ?
       AND revoked_at IS NULL`,
    [sessionId],
  );
};

export const rotateAuthSession = async (
  sessionId: string,
  refreshToken: string,
): Promise<{ refreshTokenHash: string; expiresAt: string }> => {
  const refreshTokenHash = hashRefreshToken(refreshToken);
  const expiresAt = buildExpiryIso();

  await qRun(
    `UPDATE session_registry
     SET refresh_token_hash = ?,
         last_seen_at = CURRENT_TIMESTAMP,
         expires_at = ?
     WHERE id = ?`,
    [refreshTokenHash, expiresAt, sessionId],
  );

  return { refreshTokenHash, expiresAt };
};

export const revokeAuthSession = async (sessionId: string): Promise<void> => {
  await qRun(
    `UPDATE session_registry
     SET revoked_at = CURRENT_TIMESTAMP
     WHERE id = ? AND revoked_at IS NULL`,
    [sessionId],
  );
};

export const revokeSessionByRefreshToken = async (
  refreshToken: string,
): Promise<SessionRegistryRow | undefined> => {
  const session = await findSessionByRefreshTokenHash(hashRefreshToken(refreshToken), {
    activeOnly: false,
  });
  if (!session) {
    return;
  }

  await revokeAuthSession(session.id);
  return session;
};

export const revokeAllUserSessions = async (
  userId: string,
  options?: { exceptSessionId?: string },
): Promise<void> => {
  if (options?.exceptSessionId) {
    await qRun(
      `UPDATE session_registry
       SET revoked_at = CURRENT_TIMESTAMP
       WHERE user_id = ?
         AND id != ?
         AND revoked_at IS NULL`,
      [userId, options.exceptSessionId],
    );
    return;
  }

  await qRun(
    `UPDATE session_registry
     SET revoked_at = CURRENT_TIMESTAMP
     WHERE user_id = ?
       AND revoked_at IS NULL`,
    [userId],
  );
};

const resolveSessionStatus = async (
  row: Pick<
    SessionRegistryRow,
    | "revoked_at"
    | "expires_at"
    | "created_at"
    | "last_seen_at"
    | "school_id"
    | "individual_account_id"
  >,
): Promise<SessionRegistryEntry["status"]> => {
  if (row.revoked_at) {
    return "revoked";
  }

  if (isAbsoluteSessionExpired(row.expires_at)) {
    return "expired";
  }

  if (await isSessionIdleExpired(row)) {
    return "expired";
  }

  return "active";
};

export const listScopeSessions = async (
  requester: ScopedUser,
  currentSessionId?: string,
): Promise<SessionRegistryEntry[]> => {
  const isSchoolAdmin = requester.role === "admin" && Boolean(requester.school_id);
  const isProvider = requester.role === "provider";
  const isIndividual = requester.role === "individual";

  let sql = `SELECT
      sr.id,
      sr.user_id,
      sr.school_id,
      sr.individual_account_id,
      sr.ip_address,
      sr.user_agent,
      sr.created_at,
      sr.last_seen_at,
      sr.expires_at,
      sr.revoked_at,
      u.name as user_name,
      u.email as user_email,
      u.role as user_role
    FROM session_registry sr
    JOIN users u ON u.id = sr.user_id
    WHERE 1 = 1`;
  const params: Array<string | null> = [];

  if (isProvider) {
    sql += " AND u.role = 'provider'";
  } else if (isSchoolAdmin) {
    sql += " AND sr.school_id = ?";
    params.push(requester.school_id);
  } else if (isIndividual) {
    sql += " AND sr.individual_account_id = ?";
    params.push(requester.individual_account_id);
  } else {
    sql += " AND sr.user_id = ?";
    params.push(requester.id);
  }

  sql += " ORDER BY COALESCE(sr.last_seen_at, sr.created_at) DESC";

  const rows = await qAll<PublicSessionRow>(sql, params);
  const sessions: SessionRegistryEntry[] = [];

  for (const row of rows) {
    sessions.push({
      id: row.id,
      user_id: row.user_id,
      user_name: row.user_name,
      user_email: row.user_email,
      user_role: row.user_role,
      school_id: row.school_id,
      individual_account_id: row.individual_account_id,
      ip_address: row.ip_address,
      user_agent: row.user_agent,
      created_at: row.created_at,
      last_seen_at: row.last_seen_at,
      expires_at: row.expires_at,
      revoked_at: row.revoked_at,
      status: await resolveSessionStatus(row),
      is_current_session: currentSessionId === row.id,
    });
  }

  return sessions;
};

export const revokeScopeSession = async (
  requester: ScopedUser,
  sessionId: string,
): Promise<boolean> => {
  const row = await qGet<
    Pick<SessionRegistryRow, "id" | "user_id" | "school_id" | "individual_account_id">
  >(
    `SELECT id, user_id, school_id, individual_account_id
       FROM session_registry
       WHERE id = ?`,
    [sessionId],
  );

  if (!row) {
    return false;
  }

  const isAuthorized =
    requester.role === "provider"
      ? true
      : requester.role === "admin" && requester.school_id
        ? row.school_id === requester.school_id
        : requester.role === "individual" && requester.individual_account_id
          ? row.individual_account_id === requester.individual_account_id
          : row.user_id === requester.id;

  if (!isAuthorized) {
    return false;
  }

  await revokeAuthSession(sessionId);
  return true;
};

export const cleanupExpiredSessions = async (): Promise<void> => {
  const cutoff = new Date(
    Date.now() - RETAIN_REVOKED_SESSION_DAYS * 24 * 60 * 60 * 1000,
  ).toISOString();

  await qRun(
    `DELETE FROM session_registry
     WHERE (revoked_at IS NOT NULL AND revoked_at < ?)
        OR (expires_at IS NOT NULL AND expires_at < ?)`,
    [cutoff, cutoff],
  );
};
