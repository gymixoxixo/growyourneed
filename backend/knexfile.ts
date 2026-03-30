import type { Knex } from 'knex';
import path from 'path';

const DB_CLIENT = process.env.DB_CLIENT || 'sqlite3';

const config: Record<string, Knex.Config> = {
  sqlite3: {
    client: 'better-sqlite3',
    connection: {
      filename: path.join(process.cwd(), process.env.SQLITE_FILE || 'school.db'),
    },
    useNullAsDefault: true,
    pool: { min: 1, max: 1 },
  },
  pg: {
    client: 'pg',
    connection: {
      host: process.env.PG_HOST || 'localhost',
      port: parseInt(process.env.PG_PORT || '5432'),
      user: process.env.PG_USER || 'eduflow',
      password: process.env.PG_PASSWORD || '',
      database: process.env.PG_DATABASE || 'eduflow',
      ssl: process.env.PG_SSL === 'true' ? { rejectUnauthorized: false } : false,
    },
    pool: { min: 2, max: 10 },
    migrations: {
      directory: path.join(process.cwd(), 'backend/migrations'),
      tableName: 'knex_migrations',
    },
  },
};

export default config[DB_CLIENT] || config.sqlite3;
