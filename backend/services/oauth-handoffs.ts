import crypto from "crypto";
import db from "../db";

const OAUTH_HANDOFF_TTL_MS = 5 * 60 * 1000;

interface OAuthHandoffRow {
  code: string;
  user_id: string;
  expires_at: string;
  consumed_at: string | null;
}

export const createOAuthHandoff = (userId: string) => {
  const code = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + OAUTH_HANDOFF_TTL_MS).toISOString();

  db.prepare(
    `INSERT INTO oauth_handoffs (
       code,
       user_id,
       expires_at,
       created_at
     ) VALUES (?, ?, ?, CURRENT_TIMESTAMP)`,
  ).run(code, userId, expiresAt);

  return { code, expiresAt };
};

export const consumeOAuthHandoff = (
  code: string,
): { userId: string } | null => {
  const row = db
    .prepare(
      `SELECT code, user_id, expires_at, consumed_at
       FROM oauth_handoffs
       WHERE code = ?`,
    )
    .get(code) as OAuthHandoffRow | undefined;

  if (!row || row.consumed_at) {
    return null;
  }

  if (new Date(row.expires_at).getTime() <= Date.now()) {
    return null;
  }

  const result = db
    .prepare(
      `UPDATE oauth_handoffs
       SET consumed_at = CURRENT_TIMESTAMP
       WHERE code = ?
         AND consumed_at IS NULL`,
    )
    .run(code);

  if (result.changes === 0) {
    return null;
  }

  return { userId: row.user_id };
};

export const cleanupExpiredOAuthHandoffs = () => {
  db.prepare(
    `DELETE FROM oauth_handoffs
     WHERE consumed_at IS NOT NULL
        OR expires_at < datetime('now', '-1 day')`,
  ).run();
};
