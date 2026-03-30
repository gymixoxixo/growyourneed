/**
 * Knex query builder instance — supports both SQLite (dev/default) and PostgreSQL (production).
 *
 * Set DB_CLIENT=pg and the PG_* environment variables to use PostgreSQL.
 * The default remains better-sqlite3 for local development.
 *
 * Use this module for:
 *   - New queries that need to run on both databases
 *   - Gradual migration of existing routes away from raw better-sqlite3
 *
 * Existing code that imports `backend/db.ts` continues to work unchanged.
 *
 * Example usage in a route:
 *   import knex from '../db-knex';
 *   const rows = await knex('students').where({ school_id: req.user.school_id });
 */

import Knex from "knex";
import path from "path";
import logger from "./utils/logger";

const DB_CLIENT = process.env.DB_CLIENT || "sqlite3";

const knexConfig =
  DB_CLIENT === "pg"
    ? {
        client: "pg",
        connection: process.env.PG_CONNECTION_STRING || {
          host: process.env.PG_HOST || "localhost",
          port: parseInt(process.env.PG_PORT || "5432", 10),
          user: process.env.PG_USER || "eduflow",
          password: process.env.PG_PASSWORD || "",
          database: process.env.PG_DATABASE || "eduflow",
          ssl:
            process.env.PG_SSL === "true"
              ? { rejectUnauthorized: false }
              : false,
        },
        pool: {
          min: parseInt(process.env.PG_POOL_MIN || "2", 10),
          max: parseInt(process.env.PG_POOL_MAX || "10", 10),
        },
        migrations: {
          directory: path.join(process.cwd(), "backend/migrations"),
          tableName: "knex_migrations",
        },
      }
    : {
        client: "better-sqlite3",
        connection: {
          filename:
            process.env.DB_PATH || path.join(process.cwd(), "school.db"),
        },
        useNullAsDefault: true,
        pool: { min: 1, max: 1 },
        migrations: {
          directory: path.join(process.cwd(), "backend/migrations"),
          tableName: "knex_migrations",
        },
      };

const knex = Knex(knexConfig);

// Verify connectivity on startup (non-fatal — app still works if DB check fails at boot)
knex
  .raw("SELECT 1")
  .then(() => logger.info("db-knex: connected (driver=%s)", DB_CLIENT))
  .catch((err: Error) =>
    logger.warn("db-knex: connectivity check failed — %s", err.message),
  );

export default knex;
