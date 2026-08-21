import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const repoRoot = process.cwd();

function read(relativePath: string): string {
  return readFileSync(path.join(repoRoot, relativePath), "utf8");
}

describe("uploads query layer wires", () => {
  it("keeps uploads on shared async data access with explicit validation", () => {
    const route = read("backend/routes/uploads.ts");

    expect(route).toContain('import { qAll, qGet, qRun } from "../db-query";');
    expect(route).not.toMatch(/import\s+db\s+from\s+["']\.\.\/db["']/);
    expect(route).not.toContain(["db", "prepare"].join("."));
    expect(route).toContain("await qRun(");
    expect(route).toContain("await qGet<UploadRow>(");
    expect(route).toContain("await qAll<UploadListRow>(");
    expect(route).toContain("await qGet<UploadDeleteRow>(");
    expect(route).toContain("uploadListQuerySchema.safeParse(req.query)");
    expect(route).toContain("uploadIdParamsSchema.safeParse(req.params)");
    expect(route).toContain('z.string().uuid("Invalid upload ID")');
    expect(route).toContain('logger.debug("Upload analytics tracking skipped"');
    expect(route).not.toContain(["catch", "{"].join(" "));
  });

  it("keeps upload ownership tenant-sensitive across school, individual, and provider scopes", () => {
    const route = read("backend/routes/uploads.ts");
    const migration = read("backend/migrations/018_uploaded_files_tenant_scope_parity.ts");

    expect(route).toContain("schoolId: null");
    expect(route).toContain("ownerId: user.id");
    expect(route).toContain("owner_type = 'provider' AND owner_id = ?");
    expect(route).toContain("owner_type = 'individual' AND individual_account_id = ?");
    expect(route).toContain("owner_type = 'school' AND school_id = ?");
    expect(route).toContain("WHERE id = ? AND ${scope.query}");
    expect(route).toContain("data: { id: uploadId }");
    expect(route).not.toContain('ownerId: "platform"');
    expect(route).not.toContain("params: [scope.ownerId ??");

    expect(migration).toContain('tableBuilder.text("school_id").nullable().alter()');
    expect(migration).toContain("WHERE owner_type = 'provider'");
    expect(migration).toContain("THEN uploaded_by");
    expect(migration).toContain("WHERE owner_type = 'individual'");
  });

  it("keeps local and production migration commands pointed at backend migrations", () => {
    const knexfile = read("backend/knexfile.ts");

    expect(knexfile).toContain('directory: path.join(process.cwd(), "backend/migrations")');
    expect(knexfile).toContain('const DB_CLIENT = process.env.DB_CLIENT || "sqlite3"');
    expect(knexfile).toContain("sqlite3:");
    expect(knexfile).toContain("pg:");
    expect(knexfile).toContain("migrations,");
  });
});
