import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin credential wires", () => {
  it("uses shared credential contracts and typed hook envelopes", () => {
    const shared = read("shared/admin-credentials.ts");
    const badgesHook = read("apps/web/src/hooks/admin-school/useBadges.ts");
    const certificatesHook = read("apps/web/src/hooks/admin-school/useCertificates.ts");
    const verificationHook = read("apps/web/src/hooks/admin-school/useVerification.ts");

    expect(shared).toContain("AdminCertificate");
    expect(shared).toContain("AdminBadge");
    expect(shared).toContain("icon: string | null");
    expect(shared).toContain("adminCertificateStatuses");
    expect(shared).toContain("adminCertificateTemplateTypes");

    expect(badgesHook).toContain("../../../shared/admin-credentials");
    expect(badgesHook).toContain("AdminBadgeListResponse");
    expect(badgesHook).toContain("AdminBadgeAwardListResponse");
    expect(badgesHook).toContain("AdminBadgeDeleteResponse");
    expect(badgesHook).toContain("AdminBadgeUpdatePayload");
    expect(badgesHook).toContain("useUpdateBadge");
    expect(badgesHook).toContain("useBadgeAwards");
    expect(badgesHook).toContain("useDeleteBadgeAward");
    expect(badgesHook).toContain("`/badges/${badgeId}/awards`");
    expect(badgesHook).toContain("`/badges/awards/${awardId}`");
    expect(badgesHook).toContain('"badge-awards"');
    expect(badgesHook).toContain("return data.data");
    expect(badgesHook).not.toContain("as Badge");
    expect(badgesHook).not.toContain("results");

    expect(certificatesHook).toContain("../../../shared/admin-credentials");
    expect(certificatesHook).toContain("AdminCertificateListResponse");
    expect(certificatesHook).toContain("AdminCertificateTemplateListResponse");
    expect(certificatesHook).toContain("AdminCertificateDeleteResponse");
    expect(certificatesHook).toContain("useUpdateCertificate");
    expect(certificatesHook).toContain("useDeleteCertificate");
    expect(certificatesHook).toContain("useUpdateCertificateTemplate");
    expect(certificatesHook).toContain("useDeleteCertificateTemplate");
    expect(certificatesHook).toContain("certificateFiltersKey");
    expect(certificatesHook).toContain("return data.data");
    expect(certificatesHook).not.toContain("as Certificate");
    expect(certificatesHook).not.toContain("results");

    expect(verificationHook).toContain("../../../shared/admin-credentials");
    expect(verificationHook).toContain("AdminVerifiedCertificateListResponse");
    expect(verificationHook).toContain("AdminCertificateVerificationResponse");
    expect(verificationHook).toContain("return data.data");
  });

  it("wires credential pages to real selectors and truthful certificate statuses", () => {
    const issueModal = read(
      "apps/web/src/pages/admin-school/Credentials/Certificates/IssueCertificateModal.tsx",
    );
    const certificatesPage = read(
      "apps/web/src/pages/admin-school/Credentials/Certificates/index.tsx",
    );
    const verificationPage = read(
      "apps/web/src/pages/admin-school/Credentials/Verification/index.tsx",
    );
    const createBadgeModal = read(
      "apps/web/src/pages/admin-school/Credentials/Badges/CreateBadgeModal.tsx",
    );
    const badgesPage = read("apps/web/src/pages/admin-school/Credentials/Badges/index.tsx");
    const badgeIcons = read("apps/web/src/pages/admin-school/Credentials/Badges/badge-icons.tsx");

    expect(issueModal).toContain("useStudents");
    expect(issueModal).toContain("useUpdateCertificate");
    expect(issueModal).toContain("certificate?: Certificate | null");
    expect(issueModal).toContain("updateCertificate.mutate");
    expect(issueModal).toContain('"credentials.edit_certificate"');
    expect(issueModal).toContain("studentRef = useRef<HTMLSelectElement>");
    expect(issueModal).toContain("studentRef.current?.focus()");
    expect(issueModal).toContain("Select a student");
    expect(issueModal).not.toContain("setTimeout");
    expect(issueModal).not.toContain("Student ID *");
    expect(issueModal).not.toContain("Enter student UUID");
    expect(issueModal).not.toContain("as CreateCertificatePayload");
    expect(issueModal).not.toContain("error: unknown");
    expect(issueModal).not.toContain("onClick={handleSubmit}");

    expect(certificatesPage).toContain("student_name");
    expect(certificatesPage).toContain("CreateCertificateTemplatePayload");
    expect(certificatesPage).toContain("useDeleteCertificate");
    expect(certificatesPage).toContain("useUpdateCertificateTemplate");
    expect(certificatesPage).toContain("editCertificate");
    expect(certificatesPage).toContain("deleteCertificateId");
    expect(certificatesPage).toContain("editTemplate");
    expect(certificatesPage).toContain("templateForm.content");
    expect(certificatesPage).toContain("openEditTemplate");
    expect(certificatesPage).toContain("updateTemplate.mutate");
    expect(certificatesPage).toContain("deleteCertificate.mutate");
    expect(certificatesPage).toContain("certificateModalOpen");
    expect(certificatesPage).toContain("adminCertificateTemplateTypes");
    expect(certificatesPage).not.toContain("new FormData");
    expect(certificatesPage).not.toContain("fd.get");
    expect(certificatesPage).not.toContain("as string");
    expect(certificatesPage).not.toContain("selectableTemplateTypes");

    expect(verificationPage).toContain('c.status === "active"');
    expect(verificationPage).toContain("No active certificates at this time.");
    expect(verificationPage).not.toContain('c.status === "pending"');
    expect(verificationPage).not.toContain('c.status === "issued"');

    expect(createBadgeModal).toContain('type="submit"');
    expect(createBadgeModal).toContain("useUpdateBadge");
    expect(createBadgeModal).toContain("badge?: Badge | null");
    expect(createBadgeModal).toContain("UpdateBadgePayload");
    expect(createBadgeModal).toContain("badgeIconOptions");
    expect(createBadgeModal).toContain("updateBadge.mutate");
    expect(createBadgeModal).toContain("nameRef.current?.focus()");
    expect(createBadgeModal).toContain("icon: form.icon.trim()");
    expect(createBadgeModal).not.toContain("setTimeout");
    expect(createBadgeModal).not.toContain("as CreateBadgePayload");
    expect(createBadgeModal).not.toContain("onClick={handleSubmit}");

    expect(badgesPage).toContain("type Badge");
    expect(badgesPage).toContain("type BadgeAward");
    expect(badgesPage).toContain("BadgeIconGlyph");
    expect(badgesPage).toContain("badgeModalOpen");
    expect(badgesPage).toContain("openEditBadge");
    expect(badgesPage).toContain("badge={editTarget}");
    expect(badgesPage).toContain("useBadgeAwards");
    expect(badgesPage).toContain("useDeleteBadgeAward");
    expect(badgesPage).toContain("awardHistoryBadge");
    expect(badgesPage).toContain("deleteAwardTarget");
    expect(badgesPage).toContain("badgeAwards.map");
    expect(badgesPage).toContain("setDeleteAwardTarget(award)");
    expect(badgesPage).toContain("deleteBadgeAward.mutate");
    expect(badgesPage).toContain('"credentials.award_history"');
    expect(badgesPage).toContain('"credentials.revoke_award"');
    expect(badgesPage).not.toContain("editName");
    expect(badgesPage).not.toContain("handleEditSubmit");
    expect(badgesPage).not.toContain("../../../../types");

    expect(badgeIcons).toContain("badgeIconOptions");
    expect(badgeIcons).toContain("resolveBadgeIcon");
    expect(badgeIcons).toContain("BadgeIconGlyph");
    expect(badgeIcons).toContain('value: "star"');
    expect(badgeIcons).toContain('value: "trophy"');
  });

  it("hardens credential routes with school scoping, admin protection, and strict validation", () => {
    const badgesRoute = read("backend/routes/badges.ts");
    const certificatesRoute = read("backend/routes/certificates.ts");
    const verificationRoute = read("backend/routes/verification.ts");
    const validations = read("backend/validations/index.ts");

    expect(badgesRoute).toContain('restrictTo("admin")');
    expect(badgesRoute).toContain('restrictTo("admin", "teacher")');
    expect(badgesRoute).toContain("School-scoped credential access required");
    expect(badgesRoute).toContain("ensureStudent");
    expect(badgesRoute).toContain("WHERE id = ? AND school_id = ?");
    expect(badgesRoute).toContain("validate(badgeListSchema)");
    expect(badgesRoute).toContain("validate(badgeUpdateSchema)");
    expect(badgesRoute).toContain("validate(badgeAwardSchema)");
    expect(badgesRoute).not.toContain("SELECT *");
    expect(badgesRoute).not.toContain("results:");
    expect(badgesRoute).not.toContain('message: "Badge deleted"');

    expect(certificatesRoute).toContain('router.use(restrictTo("admin"))');
    expect(certificatesRoute).toContain("School-scoped credential access required");
    expect(certificatesRoute).toContain("ensureStudent");
    expect(certificatesRoute).toContain("selectCertificate");
    expect(certificatesRoute).toContain("validate(certificateListSchema)");
    expect(certificatesRoute).toContain("validate(certificateUpdateSchema)");
    expect(certificatesRoute).toContain("validate(certificateTemplateUpdateSchema)");
    expect(certificatesRoute).not.toContain("SELECT *");
    expect(certificatesRoute).not.toContain("results:");
    expect(certificatesRoute).not.toContain('message: "Certificate deleted"');

    expect(verificationRoute).toContain('router.use(restrictTo("admin"))');
    expect(verificationRoute).toContain("validate(certificateVerificationListSchema)");
    expect(verificationRoute).toContain("validate(certificateVerificationIdSchema)");
    expect(verificationRoute).not.toContain("results:");
    expect(verificationRoute).not.toContain("SELECT *");

    expect(validations).toContain("export const badgeListSchema");
    expect(validations).toContain("export const badgeAwardSchema");
    expect(validations).toContain("export const certificateListSchema");
    expect(validations).toContain("export const certificateUpdateSchema");
    expect(validations).toContain("export const certificateTemplateUpdateSchema");
    expect(validations).toContain("adminCertificateStatuses");
    expect(validations).toContain("adminCertificateTemplateTypes");
    expect(validations).toContain("Date must use YYYY-MM-DD");
    expect(validations).toContain("Invalid credential date");
    expect(validations).toContain("credentialDateSchema.safeParse");
    expect(validations).toContain("At least one certificate field is required");
  });
});
