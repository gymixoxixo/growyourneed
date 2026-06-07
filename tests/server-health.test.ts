import type { Application } from "express";
import type { Server as HttpServer } from "http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

interface StartedServer {
  app: Application;
  server: HttpServer;
  port: number;
}

const managedEnvKeys = [
  "NODE_ENV",
  "PORT",
  "JWT_SECRET",
  "DB_PATH",
  "DB_CLIENT",
  "PG_CONNECTION_STRING",
  "REDIS_URL",
  "SESSION_SECRET",
  "STORAGE_DRIVER",
  "SMTP_HOST",
  "STRIPE_SECRET_KEY",
  "STRIPE_PUBLISHABLE_KEY",
  "STRIPE_WEBHOOK_SECRET",
  "SENTRY_DSN",
  "LIVEKIT_URL",
  "LIVEKIT_API_KEY",
  "LIVEKIT_API_SECRET",
  "SEED_DEMO_ACCOUNTS",
] as const;

type ManagedEnvKey = (typeof managedEnvKeys)[number];

const originalEnv = managedEnvKeys.reduce<Partial<Record<ManagedEnvKey, string>>>(
  (snapshot, key) => {
    const value = process.env[key];
    if (value !== undefined) {
      snapshot[key] = value;
    }
    return snapshot;
  },
  {},
);

let startedServer: StartedServer | null = null;

function restoreManagedEnv(): void {
  for (const key of managedEnvKeys) {
    const originalValue = originalEnv[key];
    if (originalValue === undefined) {
      delete process.env[key];
    } else {
      process.env[key] = originalValue;
    }
  }
}

function setProductionEnvWithMissingRequirements(): void {
  process.env.NODE_ENV = "production";
  process.env.JWT_SECRET = "production-test-jwt-secret";
  process.env.DB_CLIENT = "sqlite3";
  process.env.PG_CONNECTION_STRING = "";
  process.env.REDIS_URL = "redis://localhost:6379";
  process.env.SESSION_SECRET = "session-secret-change-in-production";
  process.env.STORAGE_DRIVER = "local";
  process.env.SMTP_HOST = "";
  process.env.STRIPE_SECRET_KEY = "";
  process.env.STRIPE_PUBLISHABLE_KEY = "";
  process.env.STRIPE_WEBHOOK_SECRET = "";
  process.env.SENTRY_DSN = "";
  process.env.LIVEKIT_URL = "";
  process.env.LIVEKIT_API_KEY = "";
  process.env.LIVEKIT_API_SECRET = "";
}

describe("Production configuration guard", () => {
  afterAll(() => {
    restoreManagedEnv();
    vi.resetModules();
  });

  it("fails fast when production dependencies are not configured", async () => {
    setProductionEnvWithMissingRequirements();
    vi.resetModules();

    await expect(import("../backend/config")).rejects.toThrow(
      /FATAL production configuration error\(s\): .*DB_CLIENT must be set to 'pg' in production/,
    );
  });

  it("does not seed demo identities during production database bootstrap by default", async () => {
    const tempDbPath = path.join(
      os.tmpdir(),
      `growyourneed-production-seed-${Date.now()}.db`,
    );
    process.env.NODE_ENV = "production";
    process.env.DB_PATH = tempDbPath;
    process.env.SEED_DEMO_ACCOUNTS = "false";
    vi.resetModules();

    const { default: productionDb } = await import("../backend/db");

    try {
      const seededDemoUsers = productionDb
        .prepare(
          `SELECT email
           FROM users
           WHERE email IN (
             'admin@school.edu',
             'super@eduflow.dev',
             'individual.audit@eduflow.dev'
           )`,
        )
        .all() as Array<{ email: string }>;

      expect(seededDemoUsers).toEqual([]);
    } finally {
      productionDb.close();
      fs.rmSync(tempDbPath, { force: true });
      fs.rmSync(`${tempDbPath}-shm`, { force: true });
      fs.rmSync(`${tempDbPath}-wal`, { force: true });
      vi.resetModules();
      restoreManagedEnv();
    }
  });
});

describe("Mounted health routes", () => {
  beforeAll(async () => {
    restoreManagedEnv();
    process.env.NODE_ENV = "test";
    process.env.PORT = "0";
    vi.resetModules();

    const { startServer } = await import("../backend/server");
    startedServer = (await startServer()) as StartedServer;
  }, 120000);

  afterAll(async () => {
    await new Promise<void>((resolve, reject) => {
      if (!startedServer) {
        resolve();
        return;
      }

      startedServer.server.close((error?: Error | null) => {
        if (error) {
          reject(error);
          return;
        }
        resolve();
      });
    });

    restoreManagedEnv();
    vi.resetModules();
  });

  it("serves the canonical provider readiness contract from the mounted server", async () => {
    if (!startedServer) {
      throw new Error("Mounted server was not started");
    }

    const response = await request(startedServer.app)
      .get("/api/health/ready")
      .expect((res) => {
        expect([200, 503]).toContain(res.status);
      });

    expect(["ready", "degraded"]).toContain(response.body.status);
    expect(response.body.data).toBeTruthy();
    expect(Array.isArray(response.body.data.services)).toBe(true);
    expect(Array.isArray(response.body.data.blockers)).toBe(true);
    expect(Array.isArray(response.body.data.warnings)).toBe(true);
    expect(response.body.checks).toBeUndefined();
  });
});
