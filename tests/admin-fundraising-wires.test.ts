import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin fundraising wires", () => {
  it("uses shared fundraising contracts and typed hook envelopes", () => {
    const shared = read("shared/admin-fundraising.ts");
    const hook = read("apps/web/src/hooks/admin-school/useAdminFundraising.ts");

    expect(shared).toContain("AdminFundraisingCampaign");
    expect(shared).toContain("AdminFundraisingDonation");
    expect(shared).toContain("AdminFundraisingCampaignCreatePayload");
    expect(shared).toContain("AdminFundraisingDonationCreatePayload");
    expect(shared).toContain("adminFundraisingCampaignStatuses");
    expect(shared).toContain('"draft"');
    expect(shared).toContain('"active"');
    expect(shared).toContain('"completed"');
    expect(shared).toContain('"cancelled"');

    expect(hook).toContain("../../../shared/admin-fundraising");
    expect(hook).toContain("AdminFundraisingCampaignListResponse");
    expect(hook).toContain("AdminFundraisingCampaignResponse");
    expect(hook).toContain("AdminFundraisingDonationResponse");
    expect(hook).toContain("AdminFundraisingDeleteResponse");
    expect(hook).toContain("return data.data");
    expect(hook).toContain("mutationFn: async ({ campaign_id, ...payload })");
    expect(hook).not.toContain("interface FundraisingCampaign");
    expect(hook).not.toContain("status: string");
    expect(hook).not.toContain("data.data as");
  });

  it("wires the fundraising page to shared statuses and real mutation states", () => {
    const page = read("apps/web/src/pages/admin-school/Finance/Fundraising/index.tsx");

    expect(page).toContain("../../../../../shared/admin-fundraising");
    expect(page).toContain("adminFundraisingCampaignStatuses");
    expect(page).toContain("useFundraisingCampaigns(campaignFilters)");
    expect(page).toContain("statusLabel(campaign.status)");
    expect(page).toContain("isCampaignStatus(value)");
    expect(page).toContain("isDeleting: deleteCampaign.isPending");
    expect(page).toContain("loading={actions.isDeleting}");
    expect(page).toContain("ErrorState");
    expect(page).not.toContain("interface FundraisingCampaign");
    expect(page).not.toContain("campaigns as FundraisingCampaign");
    expect(page).not.toContain("as typeof status");
    expect(page).not.toContain("Ã¢â‚¬â€");
  });

  it("hardens fundraising routes with admin-only protection and strict validation", () => {
    const route = read("backend/routes/admin/fundraising.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("validate(fundraisingCampaignListSchema)");
    expect(route).toContain("validate(fundraisingCampaignCreateSchema)");
    expect(route).toContain("validate(fundraisingCampaignUpdateSchema)");
    expect(route).toContain("validate(fundraisingCampaignIdSchema)");
    expect(route).toContain("validate(fundraisingDonationListSchema)");
    expect(route).toContain("validate(fundraisingDonationSchema)");
    expect(route).toContain("DELETE FROM fundraising_campaigns WHERE id = ? AND school_id = ?");
    expect(route).toContain("UPDATE fundraising_campaigns");
    expect(route).not.toContain('restrictTo("admin", "staff")');
    expect(route).not.toContain("data: null");

    expect(validations).toContain("export const fundraisingCampaignListSchema");
    expect(validations).toContain("export const fundraisingCampaignIdSchema");
    expect(validations).toContain("export const fundraisingCampaignCreateSchema");
    expect(validations).toContain("export const fundraisingCampaignUpdateSchema");
    expect(validations).toContain("export const fundraisingDonationListSchema");
    expect(validations).toContain("export const fundraisingDonationSchema");
    expect(validations).toContain("adminFundraisingCampaignStatuses");
    expect(validations).toContain("At least one fundraising campaign field is required");
  });
});
