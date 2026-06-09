import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const repoRoot = process.cwd();

function readRepoFile(relativePath: string): string {
  return fs.readFileSync(path.join(repoRoot, relativePath), "utf-8");
}

describe("admin data-management frontend wires", () => {
  it("uses shared data-management envelopes across routes and hooks", () => {
    const sharedSource = readRepoFile("shared/data-management.ts");
    const routeSource = readRepoFile("backend/routes/data.ts");
    const exportServiceSource = readRepoFile("backend/services/school-data-export.ts");
    const metadataServiceSource = readRepoFile("backend/services/database-metadata.ts");
    const systemHookSource = readRepoFile("apps/web/src/hooks/admin-school/useSystem.ts");
    const settingsHookSource = readRepoFile("apps/web/src/hooks/admin-school/useSettings.ts");

    expect(sharedSource).toContain("DataManagementSuccessResponse");
    expect(sharedSource).toContain("BackupDeleteResponse");
    expect(sharedSource).toContain("IntegrationStatusListResponse");
    expect(sharedSource).toContain("DataManagementDbStatsResponse");

    expect(routeSource).toContain("BackupDeleteResponse");
    expect(routeSource).toContain("SchoolDataSettingsResponse");
    expect(routeSource).toContain("data: { id: req.params.id }");
    expect(routeSource).toContain("checkOllamaIntegration");
    expect(routeSource).toContain("logger.debug");
    expect(routeSource).toContain("listSchoolSettings(schoolId)");
    expect(routeSource).toContain("upsertSchoolSetting(schoolId, key, value)");
    expect(routeSource).toContain("getDatabaseEngine()");
    expect(routeSource).not.toContain("INSERT OR REPLACE INTO settings");
    expect(routeSource).not.toContain("db.prepare(");
    expect(routeSource).not.toContain("sqlite_master");
    expect(routeSource).not.toContain('message: "Backup deleted"');
    expect(routeSource).not.toContain("catch {");
    expect(exportServiceSource).toContain("knex.schema.hasTable");
    expect(exportServiceSource).toContain("columnInfo()");
    expect(exportServiceSource).not.toContain("sqlite_master");
    expect(exportServiceSource).not.toContain("pragma_table_info");
    expect(exportServiceSource).not.toContain("db.prepare(");
    expect(metadataServiceSource).toContain("information_schema.tables");
    expect(metadataServiceSource).toContain("sqlite_master");
    expect(metadataServiceSource).not.toContain("db.prepare(");

    expect(systemHookSource).toContain("BackupListResponse");
    expect(systemHookSource).toContain("BackupCreateResponse");
    expect(systemHookSource).toContain("BackupDeleteResponse");
    expect(systemHookSource).toContain("IntegrationStatusListResponse");
    expect(systemHookSource).not.toContain("interface ApiSuccessResponse");

    expect(settingsHookSource).toContain("DataManagementDbStatsResponse");
    expect(settingsHookSource).not.toContain("interface DbStatsResponse");
  });

  it("downloads school data and backups through authenticated apiClient hooks", () => {
    const hookSource = readRepoFile("apps/web/src/hooks/admin-school/useSystem.ts");

    expect(hookSource).toContain("export function useExportSchoolData");
    expect(hookSource).toContain("export function useDownloadBackup");
    expect(hookSource).toContain('apiClient.get<Blob>("/data/export-all"');
    expect(hookSource).toContain('responseType: "blob"');
    expect(hookSource).toContain("`/data/backups/${id}/download`");
  });

  it("does not render protected data downloads as direct browser links", () => {
    const settingsDataPage = readRepoFile(
      "apps/web/src/pages/admin-school/SettingsPage/Data/index.tsx",
    );
    const adminOpsSystemPage = readRepoFile(
      "apps/web/src/pages/admin-school/AdminOps/System/index.tsx",
    );

    expect(settingsDataPage).not.toContain('window.location.href = "/api/data/export-all"');
    expect(settingsDataPage).not.toContain("href={`/api/data/backups/${b.id}/download`}");
    expect(adminOpsSystemPage).not.toContain("href={`/api/data/backups/${b.id}/download`}");
    expect(settingsDataPage).toContain("useExportSchoolData");
    expect(settingsDataPage).toContain("useDownloadBackup");
    expect(adminOpsSystemPage).toContain("useDownloadBackup");
  });

  it("keeps data-management UI states truthful and free of mojibake", () => {
    const settingsDataPage = readRepoFile(
      "apps/web/src/pages/admin-school/SettingsPage/Data/index.tsx",
    );
    const adminOpsSystemPage = readRepoFile(
      "apps/web/src/pages/admin-school/AdminOps/System/index.tsx",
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

    expect(adminOpsSystemPage).toContain("isBackupsError");
    expect(adminOpsSystemPage).toContain("isIntegrationsLoading");
    expect(adminOpsSystemPage).toContain("isIntegrationsError");
    expect(adminOpsSystemPage).toContain("createBackup: mutations.createBackup.mutateAsync");
    expect(adminOpsSystemPage).toContain("onClick={model.actions.createBackup}");
    expect(adminOpsSystemPage).toContain("isDeletingBackup: mutations.deleteBackup.isPending");
    expect(adminOpsSystemPage).toContain("loading={model.isDeletingBackup}");
    expect(adminOpsSystemPage).not.toContain(mojibakeLead);
  });
});
