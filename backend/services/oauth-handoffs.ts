import crypto from "node:crypto";
import { knex, qGet } from "../db-query";
import { isDatabaseTimestampFuture } from "../utils/timestamps";

const OAUTH_HANDOFF_TTL_MS = 5 * 60 * 1000;
const OAUTH_HANDOFF_RETAIN_EXPIRED_MS = 24 * 60 * 60 * 1000;

interface OAuthHandoffRow {
  code: string;
  user_id: string;
  expires_at: string;
  consumed_at: string | null;
}

export const createOAuthHandoff = async (userId: string) => {
  const code = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + OAUTH_HANDOFF_TTL_MS).toISOString();

  await knex("oauth_handoffs").insert({
    code,
    user_id: userId,
    expires_at: expiresAt,
    created_at: knex.fn.now(),
  });

  return { code, expiresAt };
};

export const consumeOAuthHandoff = async (code: string): Promise<{ userId: string } | null> => {
  const row = await qGet<OAuthHandoffRow>(
    `SELECT code, user_id, expires_at, consumed_at
     FROM oauth_handoffs
     WHERE code = ?`,
    [code],
  );

  if (!row || row.consumed_at) {
    return null;
  }

  if (!isDatabaseTimestampFuture(row.expires_at)) {
    return null;
  }

  const changedRows = await knex("oauth_handoffs")
    .where({ code })
    .whereNull("consumed_at")
    .update({ consumed_at: knex.fn.now() });

  if (changedRows === 0) {
    return null;
  }

  return { userId: row.user_id };
};

export const cleanupExpiredOAuthHandoffs = async (): Promise<void> => {
  const expiredBefore = new Date(Date.now() - OAUTH_HANDOFF_RETAIN_EXPIRED_MS).toISOString();

  await knex("oauth_handoffs")
    .whereNotNull("consumed_at")
    .orWhere("expires_at", "<", expiredBefore)
    .delete();
};
