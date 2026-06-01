import crypto from "crypto";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import type { SessionRegistryEntry } from "../../shared/platform";
import { getSecurityPolicy } from "./security-policy";

const DEFAULT_SESSION_TTL_DAYS = 30;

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

const parseStoredTimestampMs = (value: string | null) => {
  if (!value) {
    return null;
  }

  const normalized = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(value)
    ? `${value.replace(" ", "T")}Z`
    : value;
  const parsed = new Date(normalized).getTime();
  return Number.isFinite(parsed) ? parsed : null;
};

const isSessionIdleExpired = (
  row: Pick<
    SessionRegistryRow,
    "created_at" | "last_seen_at" | "school_id" | "individual_account_id"
  >,
) => {
  const policy = getSecurityPolicy(
    row.individual_account_id ? null : row.school_id,
  );
  const lastActivity = row.last_seen_at || row.created_at;
  const lastActivityMs = parseStoredTimestampMs(lastActivity);
  if (lastActivityMs === null) {
    return false;
  }

  return (
    Date.now() - lastActivityMs >=
    policy.session_timeout_minutes * 60 * 1000
  );
};

const mapActiveSessionRow = (row?: SessionRegistryRow) => {
  if (!row || isSessionIdleExpired(row)) {
    return undefined;
  }

  return row;
};

export const findSessionByRefreshTokenHash = (
  refreshTokenHash: string,
  options?: { activeOnly?: boolean },
): SessionRegistryRow | undefined => {
  const row = db
    .prepare(
      `${SESSION_SELECT}
       WHERE refresh_token_hash = ?
         ${options?.activeOnly === false ? "" : "AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)"}`,
    )
    .get(refreshTokenHash) as SessionRegistryRow | undefined;

  if (options?.activeOnly === false) {
    return row;
  }

  return mapActiveSessionRow(row);
};

export const createAuthSession = (
  input: CreateAuthSessionInput,
): { sessionId: string; refreshTokenHash: string; expiresAt: string } => {
  const sessionId = uuidv4();
  const expiresAt = buildExpiryIso();
  const refreshTokenHash = hashRefreshToken(input.refreshToken);
  const schoolId = input.individualAccountId ? null : input.schoolId;

  db.prepare(
    `INSERT INTO session_registry (
       id,
       user_id,
       school_id,
       individual_account_id,
       refresh_token_hash,
       ip_address,
       user_agent,
       created_at,
       last_seen_at,
       expires_at
     ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, ?)`,
  ).run(
    sessionId,
    input.userId,
    schoolId,
    input.individualAccountId,
    refreshTokenHash,
    input.ipAddress,
    input.userAgent,
    expiresAt,
  );

  return { sessionId, refreshTokenHash, expiresAt };
};

export const findSessionByRefreshToken = (
  refreshToken: string,
): SessionRegistryRow | undefined => {
  const refreshTokenHash = hashRefreshToken(refreshToken);
  return findSessionByRefreshTokenHash(refreshTokenHash);
};

export const findActiveSessionById = (
  sessionId: string,
): SessionRegistryRow | undefined => {
  const row = db
    .prepare(
      `${SESSION_SELECT}
       WHERE id = ?
         AND revoked_at IS NULL
         AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)`,
    )
    .get(sessionId) as SessionRegistryRow | undefined;

  return mapActiveSessionRow(row);
};

export const touchAuthSession = (sessionId: string) => {
  db.prepare(
    `UPDATE session_registry
     SET last_seen_at = CURRENT_TIMESTAMP
     WHERE id = ?
       AND revoked_at IS NULL
       AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)`,
  ).run(sessionId);
};

export const rotateAuthSession = (
  sessionId: string,
  refreshToken: string,
): { refreshTokenHash: string; expiresAt: string } => {
  const refreshTokenHash = hashRefreshToken(refreshToken);
  const expiresAt = buildExpiryIso();

  db.prepare(
    `UPDATE session_registry
     SET refresh_token_hash = ?,
         last_seen_at = CURRENT_TIMESTAMP,
         expires_at = ?
     WHERE id = ?`,
  ).run(refreshTokenHash, expiresAt, sessionId);

  return { refreshTokenHash, expiresAt };
};

export const revokeAuthSession = (sessionId: string) => {
  db.prepare(
    `UPDATE session_registry
     SET revoked_at = CURRENT_TIMESTAMP
     WHERE id = ? AND revoked_at IS NULL`,
  ).run(sessionId);
};

export const revokeSessionByRefreshToken = (refreshToken: string) => {
  const session = findSessionByRefreshTokenHash(hashRefreshToken(refreshToken), {
    activeOnly: false,
  });
  if (!session) {
    return undefined;
  }

  revokeAuthSession(session.id);
  return session;
};

export const revokeAllUserSessions = (
  userId: string,
  options?: { exceptSessionId?: string },
) => {
  if (options?.exceptSessionId) {
    db.prepare(
      `UPDATE session_registry
       SET revoked_at = CURRENT_TIMESTAMP
       WHERE user_id = ?
         AND id != ?
         AND revoked_at IS NULL`,
    ).run(userId, options.exceptSessionId);
    return;
  }

  db.prepare(
    `UPDATE session_registry
     SET revoked_at = CURRENT_TIMESTAMP
     WHERE user_id = ?
       AND revoked_at IS NULL`,
  ).run(userId);
};

const resolveSessionStatus = (
  row: Pick<
    SessionRegistryRow,
    "revoked_at" | "expires_at" | "created_at" | "last_seen_at" | "school_id"
  >,
): SessionRegistryEntry["status"] => {
  if (row.revoked_at) {
    return "revoked";
  }

  if (row.expires_at && new Date(row.expires_at).getTime() <= Date.now()) {
    return "expired";
  }

  if (isSessionIdleExpired(row)) {
    return "expired";
  }

  return "active";
};

export const listScopeSessions = (
  requester: ScopedUser,
  currentSessionId?: string,
): SessionRegistryEntry[] => {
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

  const rows = db.prepare(sql).all(...params) as Array<
    Omit<SessionRegistryRow, "refresh_token_hash"> & {
      user_name: string | null;
      user_email: string;
      user_role: string;
    }
  >;

  return rows.map((row) => ({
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
    status: resolveSessionStatus(row),
    is_current_session: currentSessionId === row.id,
  }));
};

export const revokeScopeSession = (
  requester: ScopedUser,
  sessionId: string,
): boolean => {
  const row = db
    .prepare(
      `SELECT id, user_id, school_id, individual_account_id
       FROM session_registry
       WHERE id = ?`,
    )
    .get(sessionId) as
    | {
        id: string;
        user_id: string;
        school_id: string | null;
        individual_account_id: string | null;
      }
    | undefined;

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

  revokeAuthSession(sessionId);
  return true;
};

export const cleanupExpiredSessions = () => {
  db.prepare(
    `DELETE FROM session_registry
     WHERE (revoked_at IS NOT NULL AND revoked_at < datetime('now', '-30 days'))
        OR (expires_at IS NOT NULL AND expires_at < datetime('now', '-30 days'))`,
  ).run();
};
