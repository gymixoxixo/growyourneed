import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import db from "../backend/db";

/** Health endpoint is defined inline in server.ts — recreate a minimal version for testing */
function healthApp() {
  const app = express();
  app.get("/api/health", (_req, res) => {
    let dbOk = false;
    try {
      const row = db.prepare("SELECT 1 as ok").get() as
        | { ok: number }
        | undefined;
      dbOk = row?.ok === 1;
    } catch {
      /* DB unreachable */
    }
    res.status(dbOk ? 200 : 503).json({
      status: dbOk ? "ok" : "degraded",
      uptime: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
      database: dbOk ? "connected" : "error",
    });
  });
  return app;
}

describe("Health endpoint", () => {
  it("returns 200 with status ok", async () => {
    const res = await request(healthApp()).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body.database).toBe("connected");
    expect(res.body.uptime).toBeGreaterThanOrEqual(0);
    expect(res.body.timestamp).toBeDefined();
  });
});
