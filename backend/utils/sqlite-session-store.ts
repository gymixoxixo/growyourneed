import session from "express-session";
import { knex, qGet, qRun } from "../db-query";
import logger from "./logger";

interface SessionRow {
  sess: string;
  expires_at: number;
}

const SESSION_TABLE = "oauth_sessions";
const DEFAULT_SESSION_TTL_MS = 10 * 60 * 1000;
const CLEANUP_INTERVAL_MS = 5 * 60 * 1000;

export class SQLiteSessionStore extends session.Store {
  private lastCleanupAt = 0;
  private readonly ready: Promise<void>;

  constructor() {
    super();
    this.ready = this.ensureTable().then(() => this.purgeExpiredSessions());
    this.ready.catch((error: unknown) => {
      logger.error("SQLiteSessionStore initialization failed", { error });
    });
  }

  private async ensureTable(): Promise<void> {
    const hasTable = await knex.schema.hasTable(SESSION_TABLE);
    if (!hasTable) {
      await knex.schema.createTable(SESSION_TABLE, (table) => {
        table.text("sid").primary();
        table.text("sess").notNullable();
        table.bigInteger("expires_at").notNullable();
        table.timestamp("updated_at").notNullable().defaultTo(knex.fn.now());
      });
    }

    await knex.schema.raw(
      `CREATE INDEX IF NOT EXISTS idx_${SESSION_TABLE}_expires_at ON ${SESSION_TABLE} (expires_at)`,
    );
  }

  private async purgeExpiredSessions(): Promise<void> {
    await qRun(`DELETE FROM ${SESSION_TABLE} WHERE expires_at <= ?`, [Date.now()]);
    this.lastCleanupAt = Date.now();
  }

  private async runCleanupIfNeeded(): Promise<void> {
    if (Date.now() - this.lastCleanupAt >= CLEANUP_INTERVAL_MS) {
      await this.purgeExpiredSessions();
    }
  }

  private resolveExpiry(sessionData: session.SessionData): number {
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
  ): void {
    this.getSession(sid).then(
      (sessionData) => callback(undefined, sessionData),
      (error: unknown) => callback(error),
    );
  }

  private async getSession(sid: string): Promise<session.SessionData | null> {
    await this.ready;
    await this.runCleanupIfNeeded();

    const row = await qGet<SessionRow>(
      `SELECT sess, expires_at FROM ${SESSION_TABLE} WHERE sid = ?`,
      [sid],
    );

    if (!row) {
      return null;
    }

    if (row.expires_at <= Date.now()) {
      await qRun(`DELETE FROM ${SESSION_TABLE} WHERE sid = ?`, [sid]);
      return null;
    }

    try {
      return JSON.parse(row.sess) as session.SessionData;
    } catch (error) {
      await qRun(`DELETE FROM ${SESSION_TABLE} WHERE sid = ?`, [sid]);
      throw error;
    }
  }

  override set(
    sid: string,
    sessionData: session.SessionData,
    callback?: (err?: unknown) => void,
  ): void {
    this.setSession(sid, sessionData).then(
      () => callback?.(),
      (error: unknown) => callback?.(error),
    );
  }

  private async setSession(sid: string, sessionData: session.SessionData): Promise<void> {
    await this.ready;
    await this.runCleanupIfNeeded();

    await qRun(
      `
          INSERT INTO ${SESSION_TABLE} (sid, sess, expires_at, updated_at)
          VALUES (?, ?, ?, CURRENT_TIMESTAMP)
          ON CONFLICT(sid) DO UPDATE SET
            sess = excluded.sess,
            expires_at = excluded.expires_at,
            updated_at = CURRENT_TIMESTAMP
        `,
      [sid, JSON.stringify(sessionData), this.resolveExpiry(sessionData)],
    );
  }

  override destroy(sid: string, callback?: (err?: unknown) => void): void {
    this.destroySession(sid).then(
      () => callback?.(),
      (error: unknown) => callback?.(error),
    );
  }

  private async destroySession(sid: string): Promise<void> {
    await this.ready;
    await qRun(`DELETE FROM ${SESSION_TABLE} WHERE sid = ?`, [sid]);
  }

  override touch(
    sid: string,
    sessionData: session.SessionData,
    callback?: (err?: unknown) => void,
  ): void {
    this.touchSession(sid, sessionData).then(
      () => callback?.(),
      (error: unknown) => callback?.(error),
    );
  }

  private async touchSession(sid: string, sessionData: session.SessionData): Promise<void> {
    await this.ready;
    await this.runCleanupIfNeeded();

    await qRun(
      `
          UPDATE ${SESSION_TABLE}
          SET sess = ?, expires_at = ?, updated_at = CURRENT_TIMESTAMP
          WHERE sid = ?
        `,
      [JSON.stringify(sessionData), this.resolveExpiry(sessionData), sid],
    );
  }
}
