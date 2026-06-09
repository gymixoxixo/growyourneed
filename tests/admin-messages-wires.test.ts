import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin school messaging wires", () => {
  it("uses shared message contracts in platform and legacy admin hooks", () => {
    const shared = read("shared/platform.ts");
    const platformHook = read("apps/web/src/hooks/platform/useMessageThreads.ts");
    const adminHook = read("apps/web/src/hooks/admin-school/useMessages.ts");

    expect(shared).toContain("PlatformSuccessResponse");
    expect(shared).toContain("LegacyMessageItem");
    expect(shared).toContain("MessageThreadResponse");
    expect(shared).toContain("MessageUploadAttachmentResponse");

    expect(platformHook).toContain("MessageContactsResponse");
    expect(platformHook).toContain("MessageThreadResponse");
    expect(platformHook).toContain("MessageCallResponse");
    expect(platformHook).toContain("MessageUploadAttachmentResponse");
    expect(platformHook).not.toContain("data.data as");

    expect(adminHook).toContain("LegacyMessageListResponse");
    expect(adminHook).toContain("LegacyMessageDeleteResponse");
    expect(adminHook).not.toContain("data.data as");
    expect(adminHook).not.toContain("toast.");
  });

  it("keeps the admin page on the shared route-backed thread workspace", () => {
    const page = read("apps/web/src/pages/admin-school/TeacherCockpit/Messages/index.tsx");
    const compose = read(
      "apps/web/src/pages/admin-school/TeacherCockpit/Messages/ComposeMessageModal.tsx",
    );

    expect(page).toContain("ThreadWorkspace");
    expect(page).toContain('allowedRoles={["admin", "parent", "student", "staff", "teacher"]}');
    expect(compose).toContain("useSendMessage");
    expect(compose).toContain("useUsers");
    expect(compose).not.toContain("setTimeout");
  });

  it("strictly validates shared school message routes", () => {
    const route = read("backend/routes/messages.ts");
    const validations = read("backend/validations/index.ts");

    expect(route).toContain("School-scoped messaging access required");
    expect(route).toContain("validate(messageContactsSchema)");
    expect(route).toContain("validate(messageThreadParamsSchema)");
    expect(route).toContain("validate(messageThreadSendSchema)");
    expect(route).toContain("validate(messageCallParamsSchema)");
    expect(route).toContain("validate(messageListSchema)");
    expect(route).toContain("validate(messageUpdateSchema)");
    expect(route).toContain('res.json({ status: "success", data: { id: req.params.id } })');
    expect(route).not.toContain('message: "Message deleted"');

    expect(validations).toContain("export const messageListSchema");
    expect(validations).toContain("export const messageThreadParamsSchema");
    expect(validations).toContain("export const messageCallParamsSchema");
    expect(validations).toContain("export const messageUpdateSchema");
    expect(validations).toContain(".strict()");
  });
});
