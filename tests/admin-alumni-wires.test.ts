import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin alumni wires", () => {
  it("uses shared alumni contracts and typed hook envelopes", () => {
    const shared = read("shared/admin-alumni.ts");
    const hook = read("apps/web/src/hooks/admin-school/useAlumni.ts");

    expect(shared).toContain("AdminAlumni");
    expect(shared).toContain("AdminAlumniDonation");
    expect(shared).toContain("AdminAlumniStats");
    expect(shared).toContain("adminAlumniEngagementLevels");
    expect(shared).toContain("adminAlumniDonationStatuses");
    expect(shared).toContain("adminAlumniPaymentMethods");
    expect(shared).toContain('"active"');
    expect(shared).toContain('"moderate"');
    expect(shared).toContain('"inactive"');
    expect(shared).toContain('"pledged"');
    expect(shared).toContain('"completed"');
    expect(shared).toContain('"cancelled"');

    expect(hook).toContain("../../../shared/admin-alumni");
    expect(hook).toContain("AdminAlumniListResponse");
    expect(hook).toContain("AdminAlumniStatsResponse");
    expect(hook).toContain("AdminAlumniDonationResponse");
    expect(hook).toContain("AdminAlumniDeleteResponse");
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("interface Alumni");
    expect(hook).not.toContain("interface AlumniDonation");
    expect(hook).not.toContain("data.data as");
    expect(hook).not.toContain("total_alumni");
    expect(hook).not.toContain("active_alumni");
  });

  it("wires alumni pages to real contracts and truthful existing actions", () => {
    const directory = read("apps/web/src/pages/admin-school/Alumni/Directory.tsx");
    const donations = read("apps/web/src/pages/admin-school/Alumni/Donations.tsx");

    expect(directory).toContain("useTranslation");
    expect(directory).toContain("adminAlumniEngagementLevels");
    expect(directory).toContain("useCreateAlumni");
    expect(directory).toContain("useUpdateAlumni");
    expect(directory).toContain("useDeleteAlumni");
    expect(directory).toContain("stats?.total");
    expect(directory).toContain("stats?.active");
    expect(directory).toContain("isAxiosError");
    expect(directory).toContain("refetchStats");
    expect(directory).toContain("alumni.directory.load_failed");
    expect(directory).not.toContain("stats?.total_alumni");
    expect(directory).not.toContain("stats?.active_alumni");
    expect(directory).not.toContain("lost-contact");
    expect(directory).not.toContain("unknown");

    expect(donations).toContain("adminAlumniPaymentMethods");
    expect(donations).toContain("AdminAlumniDonationStatus");
    expect(donations).toContain("useCreateAlumniDonation");
    expect(donations).toContain("STATUS_COLORS");
    expect(donations).toContain("pledged");
    expect(donations).toContain("completed");
    expect(donations).toContain("cancelled");
    expect(donations).toContain("isAxiosError");
    expect(donations).toContain("alumni.donations.alumni_load_failed");
    expect(donations).toContain("alumni.donations.load_failed");
    expect(donations).not.toContain("failed:");
    expect(donations).not.toContain("pending:");
    expect(donations).not.toContain("Ã¢â‚¬â€");
    expect(donations).not.toContain("Ãƒ");
    expect(donations).not.toContain("Send");
    expect(donations).not.toContain("unknown");
  });

  it("hardens alumni routes with admin-only protection and strict validation", () => {
    const route = read("backend/routes/alumni.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("validate(alumniListSchema)");
    expect(route).toContain("validate(alumniStatsSchema)");
    expect(route).toContain("validate(alumniIdSchema)");
    expect(route).toContain("validate(alumniUpdateSchema)");
    expect(route).toContain("validate(alumniDonationCreateSchema)");
    expect(route).toContain("WHERE id = ? AND school_id = ?");
    expect(route).toContain("d.status");
    expect(route).not.toContain("data: null");
    expect(route).not.toContain("lost-contact");
    expect(route).not.toContain("return res.status(404)");

    expect(validations).toContain("export const alumniListSchema");
    expect(validations).toContain("export const alumniStatsSchema");
    expect(validations).toContain("export const alumniIdSchema");
    expect(validations).toContain("export const alumniUpdateSchema");
    expect(validations).toContain("export const alumniDonationCreateSchema");
    expect(validations).toContain("adminAlumniEngagementLevels");
    expect(validations).toContain("adminAlumniDonationStatuses");
    expect(validations).toContain("adminAlumniPaymentMethods");
    expect(validations).toContain("At least one alumni field is required");
    expect(validations).not.toContain("lost-contact");
  });
});
