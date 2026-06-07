import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const repoRoot = process.cwd();

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(repoRoot, relativePath), "utf-8");
}

describe("admin data-management frontend wires", () => {
  it("uses shared data-management envelopes across routes and hooks", () => {
    const sharedSource = readRepoFile("shared/data-management.ts");
    const routeSource = readRepoFile("backend/routes/data.ts");
    const systemHookSource = readRepoFile("src/hooks/admin-school/useSystem.ts");
    const settingsHookSource = readRepoFile(
      "src/hooks/admin-school/useSettings.ts",
    );

    expect(sharedSource).toContain("DataManagementSuccessResponse");
    expect(sharedSource).toContain("BackupDeleteResponse");
    expect(sharedSource).toContain("IntegrationStatusListResponse");
    expect(sharedSource).toContain("DataManagementDbStatsResponse");

    expect(routeSource).toContain("BackupDeleteResponse");
    expect(routeSource).toContain("SchoolDataSettingsResponse");
    expect(routeSource).toContain('data: { id: req.params.id }');
    expect(routeSource).toContain("checkOllamaIntegration");
    expect(routeSource).toContain("logger.debug");
    expect(routeSource).not.toContain('message: "Backup deleted"');
    expect(routeSource).not.toContain("catch {");

    expect(systemHookSource).toContain("BackupListResponse");
    expect(systemHookSource).toContain("BackupCreateResponse");
    expect(systemHookSource).toContain("BackupDeleteResponse");
    expect(systemHookSource).toContain("IntegrationStatusListResponse");
    expect(systemHookSource).not.toContain("interface ApiSuccessResponse");

    expect(settingsHookSource).toContain("DataManagementDbStatsResponse");
    expect(settingsHookSource).not.toContain("interface DbStatsResponse");
  });

  it("downloads school data and backups through authenticated apiClient hooks", () => {
    const hookSource = readRepoFile("src/hooks/admin-school/useSystem.ts");

    expect(hookSource).toContain("export function useExportSchoolData");
    expect(hookSource).toContain("export function useDownloadBackup");
    expect(hookSource).toContain('apiClient.get<Blob>("/data/export-all"');
    expect(hookSource).toContain('responseType: "blob"');
    expect(hookSource).toContain("`/data/backups/${id}/download`");
  });

  it("does not render protected data downloads as direct browser links", () => {
    const settingsDataPage = readRepoFile(
      "src/pages/admin-school/SettingsPage/Data/index.tsx",
    );
    const adminOpsSystemPage = readRepoFile(
      "src/pages/admin-school/AdminOps/System/index.tsx",
    );

    expect(settingsDataPage).not.toContain('window.location.href = "/api/data/export-all"');
    expect(settingsDataPage).not.toContain('href={`/api/data/backups/${b.id}/download`}');
    expect(adminOpsSystemPage).not.toContain(
      'href={`/api/data/backups/${b.id}/download`}',
    );
    expect(settingsDataPage).toContain("useExportSchoolData");
    expect(settingsDataPage).toContain("useDownloadBackup");
    expect(adminOpsSystemPage).toContain("useDownloadBackup");
  });

  it("keeps data-management UI states truthful and free of mojibake", () => {
    const settingsDataPage = readRepoFile(
      "src/pages/admin-school/SettingsPage/Data/index.tsx",
    );
    const adminOpsSystemPage = readRepoFile(
      "src/pages/admin-school/AdminOps/System/index.tsx",
    );
    const mojibakeLead = String.fromCharCode(0xe2);

    expect(settingsDataPage).toContain("backupsError");
    expect(settingsDataPage).toContain("integrationsError");
    expect(settingsDataPage).toContain("dbStatsLoading");
    expect(settingsDataPage).toContain("dbStatsError");
    expect(settingsDataPage).toContain("deleteBkp.mutate(deleteBackupId, {");
    expect(settingsDataPage).toContain("loading={deleteBkp.isPending}");
    expect(settingsDataPage).not.toContain("Daily at 3:00 AM");
    expect(settingsDataPage).not.toContain('"30 days"');
    expect(settingsDataPage).not.toContain(mojibakeLead);

    expect(adminOpsSystemPage).toContain("backupsError");
    expect(adminOpsSystemPage).toContain("integrationsLoading");
    expect(adminOpsSystemPage).toContain("integrationsError");
    expect(adminOpsSystemPage).toContain("handleCreateBackup");
    expect(adminOpsSystemPage).toContain("loading={deleteBackup.isPending}");
    expect(adminOpsSystemPage).not.toContain(mojibakeLead);
  });
});
