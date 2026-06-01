import session from "express-session";
import db from "../db";

interface SessionRow {
  sess: string;
  expires_at: number;
}

const SESSION_TABLE = "oauth_sessions";
const DEFAULT_SESSION_TTL_MS = 10 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;

export class SQLiteSessionStore extends session.Store {
  private lastCleanupAt = 0;

  constructor() {
    super();
    this.ensureTable();
    this.purgeExpiredSessions();
  }

  private ensureTable() {
    db.prepare(
      `
        CREATE TABLE IF NOT EXISTS ${SESSION_TABLE} (
          sid TEXT PRIMARY KEY,
          sess TEXT NOT NULL,
          expires_at INTEGER NOT NULL,
          updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `,
    ).run();

    db.prepare(
      `
        CREATE INDEX IF NOT EXISTS idx_${SESSION_TABLE}_expires_at
        ON ${SESSION_TABLE} (expires_at)
      `,
    ).run();
  }

  private purgeExpiredSessions() {
    db.prepare(`DELETE FROM ${SESSION_TABLE} WHERE expires_at <= ?`).run(Date.now());
    this.lastCleanupAt = Date.now();
  }

  private runCleanupIfNeeded() {
    if (Date.now() - this.lastCleanupAt >= CLEANUP_INTERVAL_MS) {
      this.purgeExpiredSessions();
    }
  }

  private resolveExpiry(sessionData: session.SessionData) {
    const cookieExpires = sessionData.cookie?.expires;
    if (cookieExpires instanceof Date) {
      return cookieExpires.getTime();
    }

    if (typeof cookieExpires === "string") {
      const parsed = new Date(cookieExpires).getTime();
      if (Number.isFinite(parsed)) {
        return parsed;
      }
    }

    if (typeof sessionData.cookie?.maxAge === "number") {
      return Date.now() + sessionData.cookie.maxAge;
    }

    return Date.now() + DEFAULT_SESSION_TTL_MS;
  }

  override get(
    sid: string,
    callback: (err?: unknown, sessionData?: session.SessionData | null) => void,
  ) {
    try {
      this.runCleanupIfNeeded();

      const row = db
        .prepare(`SELECT sess, expires_at FROM ${SESSION_TABLE} WHERE sid = ?`)
        .get(sid) as SessionRow | undefined;

      if (!row) {
        callback(undefined, null);
        return;
      }

      if (row.expires_at <= Date.now()) {
        db.prepare(`DELETE FROM ${SESSION_TABLE} WHERE sid = ?`).run(sid);
        callback(undefined, null);
        return;
      }

      callback(undefined, JSON.parse(row.sess) as session.SessionData);
    } catch (error) {
      callback(error);
    }
  }

  override set(
    sid: string,
    sessionData: session.SessionData,
    callback?: (err?: unknown) => void,
  ) {
    try {
      this.runCleanupIfNeeded();

      db.prepare(
        `
          INSERT INTO ${SESSION_TABLE} (sid, sess, expires_at, updated_at)
          VALUES (?, ?, ?, CURRENT_TIMESTAMP)
          ON CONFLICT(sid) DO UPDATE SET
            sess = excluded.sess,
            expires_at = excluded.expires_at,
            updated_at = CURRENT_TIMESTAMP
        `,
      ).run(sid, JSON.stringify(sessionData), this.resolveExpiry(sessionData));

      callback?.();
    } catch (error) {
      callback?.(error);
    }
  }

  override destroy(sid: string, callback?: (err?: unknown) => void) {
    try {
      db.prepare(`DELETE FROM ${SESSION_TABLE} WHERE sid = ?`).run(sid);
      callback?.();
    } catch (error) {
      callback?.(error);
    }
  }

  override touch(
    sid: string,
    sessionData: session.SessionData,
    callback?: () => void,
  ) {
    try {
      this.runCleanupIfNeeded();

      db.prepare(
        `
          UPDATE ${SESSION_TABLE}
          SET sess = ?, expires_at = ?, updated_at = CURRENT_TIMESTAMP
          WHERE sid = ?
        `,
      ).run(JSON.stringify(sessionData), this.resolveExpiry(sessionData), sid);

      callback?.();
    } catch {
      callback?.();
    }
  }
}
