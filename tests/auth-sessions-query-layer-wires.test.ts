import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string): string {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function expectNoRawDbAccess(source: string): void {
  expect(source).not.toContain('from "../db"');
  expect(source).not.toContain("db.prepare(");
  expect(source).not.toContain("db.transaction(");
  expect(source).not.toMatch(/\bdb\s*\./);
}

describe("auth session query-layer wires", () => {
  it("keeps session registry access on the shared query layer", () => {
    const sessions = read("backend/services/sessions.ts");
    const oauthHandoffs = read("backend/services/oauth-handoffs.ts");
    const authMiddleware = read("backend/middleware/auth.ts");
    const authRoute = read("backend/routes/auth.ts");
    const securityRoute = read("backend/routes/security.ts");
    const individualWorkspace = read("backend/utils/individual-workspace.ts");
    const oauth = read("backend/utils/oauth.ts");

    expect(sessions).toContain('import { knex, qAll, qGet, qRun } from "../db-query"');
    expect(sessions).toContain("getSecurityPolicyForSchool");
    expect(sessions).toContain("Promise<SessionRegistryEntry[]>");
    expect(sessions).toContain("RETAIN_REVOKED_SESSION_DAYS");
    expectNoRawDbAccess(sessions);
    expect(sessions).not.toContain("datetime('now'");

    expect(oauthHandoffs).toContain('import { knex, qGet } from "../db-query"');
    expect(oauthHandoffs).toContain("isDatabaseTimestampFuture(row.expires_at)");
    expect(oauthHandoffs).toContain("cleanupExpiredOAuthHandoffs = async");
    expectNoRawDbAccess(oauthHandoffs);
    expect(oauthHandoffs).not.toContain("datetime('now'");

    expect(authMiddleware).toContain("await findActiveSessionById(decoded.sid)");
    expect(authMiddleware).toContain("await touchAuthSession(decoded.sid)");
    expect(authMiddleware).toContain('import { qGet } from "../db-query"');
    expectNoRawDbAccess(authMiddleware);

    expect(authRoute).toContain("await createAuthSession({");
    expect(authRoute).toContain("await findSessionByRefreshToken(refreshToken)");
    expect(authRoute).toContain("await rotateAuthSession(session.id, newRefreshToken)");
    expect(authRoute).toContain("await revokeSessionByRefreshToken(req.body.refreshToken)");
    expect(authRoute).toContain("await revokeAllUserSessions(");
    expect(authRoute).toContain("await createOAuthHandoff(user.id)");
    expect(authRoute).toContain("await consumeOAuthHandoff(req.body.code)");
    expect(authRoute).toContain("isDatabaseTimestampFuture");
    expect(authRoute).toContain("parseDatabaseTimestampMs");
    expect(authRoute).toContain("isDatabaseTimestampFuture(user.password_reset_expires)");
    expect(authRoute).not.toContain("seedDemoAccounts");
    expectNoRawDbAccess(authRoute);
    expect(authRoute).not.toContain("password_reset_expires > datetime('now')");

    expect(individualWorkspace).toContain('import { knex } from "../db-query"');
    expect(individualWorkspace).toContain("knex.transaction(async (trx)");
    expect(individualWorkspace).toContain('await trx("users").insert');
    expect(individualWorkspace).toContain('withLock("provision_individual"');
    expect(individualWorkspace).toContain("const maxAttempts = 3");
    expectNoRawDbAccess(individualWorkspace);

    expect(oauth).toContain('import { qGet, qRun } from "../db-query"');
    expect(oauth).toContain("qGet<OAuthUserRow>");
    expect(oauth).toContain("await qRun(");
    expectNoRawDbAccess(oauth);

    expect(securityRoute).toContain("await listScopeSessions(req.user, req.sessionId)");
    expect(securityRoute).toContain("await revokeScopeSession(req.user, req.params.id)");
  });

  it("keeps user-facing demo role seeds in the guarded database bootstrap", () => {
    const dbBootstrap = read("backend/db.ts");
    const authRoute = read("backend/routes/auth.ts");

    expect(authRoute).not.toContain("teacher@school.edu");
    expect(authRoute).not.toContain("student@school.edu");
    expect(authRoute).not.toContain("parent@school.edu");
    expect(dbBootstrap).toContain("DEFAULT_SCHOOL_ROLE_USERS");
    expect(dbBootstrap).toContain("teacher@school.edu");
    expect(dbBootstrap).toContain("student@school.edu");
    expect(dbBootstrap).toContain("parent@school.edu");
    expect(dbBootstrap).toContain("DEFAULT_STUDENT_RECORD");
    expect(dbBootstrap).toContain("if (shouldSeedCanonicalDemoIdentities())");
  });
});
