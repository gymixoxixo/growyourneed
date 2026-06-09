import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const repoRoot = process.cwd();

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(repoRoot, relativePath), "utf-8");
}

describe("admin activity export frontend wires", () => {
  it("downloads activity exports through authenticated apiClient hooks", () => {
    const hookSource = readRepoFile("apps/web/src/hooks/admin-school/useActivityLogs.ts");

    expect(hookSource).toContain("export function useDownloadAdminExport");
    expect(hookSource).toContain("apiClient.get<Blob>(`/exports/${type}`");
    expect(hookSource).toContain('responseType: "blob"');
    expect(hookSource).toContain("downloadBlob(response.data, filename)");
  });

  it("does not navigate directly to protected export API URLs", () => {
    const pageSource = readRepoFile(
      "apps/web/src/pages/admin-school/ActivityLogs/Export/index.tsx",
    );

    expect(pageSource).not.toContain("window.location.href = `/api/exports/${type}`");
    expect(pageSource).not.toContain("`${window.location.origin}/api/exports/all`");
    expect(pageSource).toContain("useDownloadAdminExport");
    expect(pageSource).toContain('type: "all"');
  });
});
