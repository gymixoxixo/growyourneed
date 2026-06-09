import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string): string {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin webhooks wires", () => {
  it("defines shared webhook contracts for all API envelopes", () => {
    const shared = read("shared/webhooks.ts");

    expect(shared).toContain("WebhookSuccessResponse");
    expect(shared).toContain("WebhookListResponse");
    expect(shared).toContain("WebhookResponse");
    expect(shared).toContain("WebhookDeleteResult");
    expect(shared).toContain("WebhookDeleteResponse");
    expect(shared).toContain("WebhookPingResponse");
    expect(shared).toContain("WebhookDeliveriesApiResponse");
    expect(shared).toContain("webhookDeliveryPageSize");
    expect(shared).toContain("webhookNameMaxLength");
    expect(shared).toContain("webhookUrlMaxLength");
  });

  it("uses typed webhook hooks without local success-envelope drift", () => {
    const hook = read("apps/web/src/hooks/admin-school/useWebhooks.ts");

    expect(hook).toContain("../../../shared/webhooks");
    expect(hook).toContain("WebhookListResponse");
    expect(hook).toContain("WebhookResponse");
    expect(hook).toContain("WebhookDeleteResponse");
    expect(hook).toContain("WebhookPingResponse");
    expect(hook).toContain("WebhookDeliveriesApiResponse");
    expect(hook).toContain("return data.data");
    expect(hook).not.toContain("interface ApiSuccessResponse");
    expect(hook).not.toContain("interface ApiPaginatedResponse");
    expect(hook).not.toContain("apiClient.delete(`/webhooks/${id}`)");
    expect(hook).not.toContain(["as", "any"].join(" "));
  });

  it("hardens webhook routes with school context and strict validation", () => {
    const route = read("backend/routes/webhooks.ts");
    const validations = read("backend/validations/index.ts");
    const delivery = read("backend/utils/webhook-delivery.ts");

    expect(route).toContain('router.use(restrictTo("admin"))');
    expect(route).toContain("School-scoped admin access required");
    expect(route).toContain("requireSchoolId(req)");
    expect(route).toContain("validate(webhookListSchema)");
    expect(route).toContain("validate(webhookCreateSchema)");
    expect(route).toContain("validate(webhookUpdateSchema)");
    expect(route).toContain("validate(webhookParamsSchema)");
    expect(route).toContain("validate(webhookDeliveriesQuerySchema)");
    expect(route).toContain("is_active ?? true");
    expect(route).toContain("getDeleteResult(req.params.id)");
    expect(route).toContain("webhookDeliveryPageSize");
    expect(route).not.toContain("data: null");
    expect(route).not.toContain("SELECT *");
    expect(route).not.toContain("req.user.school_id,");

    expect(validations).toContain("export const webhookListSchema");
    expect(validations).toContain('z.string().uuid("Invalid webhook ID")');
    expect(validations).toContain("At least one webhook field is required");
    expect(validations).toContain("webhookNameMaxLength");
    expect(validations).toContain("webhookUrlMaxLength");
    expect(validations).toContain(".strict()");

    expect(delivery).toContain("hook: WebhookDeliveryTarget");
    expect(delivery).not.toContain("hook: WebhookRow");
  });

  it("wires the admin webhooks page to shared events and truthful retry states", () => {
    const page = read("apps/web/src/pages/admin-school/SettingsPage/Webhooks/index.tsx");

    expect(page).toContain("webhookSubscriptionEvents");
    expect(page).toContain("WEBHOOK_EVENT_LABELS");
    expect(page).toContain("Array.from(new Set");
    expect(page).toContain("ErrorState onRetry={() => void refetch()}");
    expect(page).toContain("********************************");
    expect(page).not.toContain("â†");
    expect(page).not.toContain("â†’");
    expect(page).not.toContain("â€¢â€¢");
    expect(page).not.toContain("Ãƒ");
  });
});
