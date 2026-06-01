import request from "supertest";
import { describe, expect, it } from "vitest";
import authRouter from "../backend/routes/auth";
import { buildApp, cleanupSchoolWorkspace } from "./helpers";

describe("Provisioning stress test", () => {
  it("handles concurrent registrations without SQLITE_BUSY / database locked", async () => {
    const app = buildApp({ path: "/api/auth", router: authRouter });

    const concurrency = 12;
    const password = "StressPass123!";
    const base = `stress-provision-${Date.now()}`;

    const responses = await Promise.all(
      Array.from({ length: concurrency }, (_, i) => {
        const email = `${base}-${i}@example.com`;
        return request(app)
          .post("/api/auth/register")
          .send({
            name: `Stress User ${i}`,
            email,
            password,
          });
      }),
    );

    const serverErrors = responses.filter((r) => r.status >= 500);
    if (serverErrors.length > 0) {
      const summary = responses.map((r) => ({
        status: r.status,
        body: r.body,
      }));
      // Print detailed failures to test output for debugging
      // eslint-disable-next-line no-console
      console.error(
        "Provisioning stress failures:",
        JSON.stringify(summary, null, 2),
      );
    }

    expect(serverErrors.length).toBe(0);

    // Cleanup any created workspaces/accounts
    for (const res of responses) {
      const accountId = res.body?.data?.individual_account_id;
      if (accountId) cleanupSchoolWorkspace(accountId);
    }
  }, 20000);
});
