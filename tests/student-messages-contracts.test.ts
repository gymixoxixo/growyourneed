import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import {
  studentMessageCreateSchema,
  studentMessageListQuerySchema,
  studentMessageReadParamsSchema,
} from "../backend/validations";
import {
  STUDENT_MESSAGES_QUERY_KEY,
  type StudentMessageListResponse,
  type StudentMessageResponse,
} from "../src/hooks/student/useStudentMessages";
import {
  getSafeMessageAttachmentUrl,
  type MessageAttachment,
} from "../shared/platform";
import {
  isStudentMessageAllowedRecipientRole,
  studentMessageAllowedRecipientRoles,
  studentMessageSubjectMaxLength,
} from "../shared/student-messages";

describe("student message contracts", () => {
  it("uses the student-specific messages query key", () => {
    expect(STUDENT_MESSAGES_QUERY_KEY).toEqual(["student-messages"]);
  });

  it("models list and item responses as success envelopes", () => {
    const listResponse: StudentMessageListResponse = {
      status: "success",
      data: [],
    };
    const itemResponse: StudentMessageResponse = {
      status: "success",
      data: {
        id: "message-1",
        thread_id: null,
        sender_id: "sender-1",
        sender_name: null,
        sender_role: null,
        receiver_id: "receiver-1",
        receiver_name: null,
        receiver_role: null,
        subject: null,
        content: "Hello",
        is_read: 0,
        read_at: null,
        delivery_status: "sent",
        school_id: "school-1",
        created_at: "2026-01-01T00:00:00.000Z",
        updated_at: "2026-01-02T00:00:00.000Z",
      },
    };

    expect(listResponse.data).toEqual([]);
    expect(itemResponse.data.delivery_status).toBe("sent");
  });

  it("keeps message attachment links sanitized before rendering", () => {
    expect(getSafeMessageAttachmentUrl("/uploads/general/note.txt")).toBe(
      "/uploads/general/note.txt",
    );
    expect(
      getSafeMessageAttachmentUrl(" https://school.example.test/note.txt "),
    ).toBe("https://school.example.test/note.txt");
    expect(getSafeMessageAttachmentUrl("//evil.example.test/note.txt")).toBeNull();
    expect(getSafeMessageAttachmentUrl("javascript:alert(1)")).toBeNull();
    expect(getSafeMessageAttachmentUrl("")).toBeNull();
    expect(getSafeMessageAttachmentUrl(null)).toBeNull();

    const attachment = {
      id: "attachment-1",
      original_name: "note.txt",
      mime_type: "text/plain",
      size: 512,
      category: "general",
      purpose: "message-attachment",
      file_url: null,
      storage_key: null,
      uploaded_by: null,
      thread_id: null,
      message_id: null,
      owner_type: "school",
      owner_id: "school-1",
      created_at: "2026-01-01T00:00:00.000Z",
    } satisfies MessageAttachment;

    expect(attachment.file_url).toBeNull();

    const workspace = readFileSync(
      "src/components/messaging/ThreadWorkspace.tsx",
      "utf8",
    );
    expect(workspace).toContain("getSafeMessageAttachmentUrl");
    expect(workspace).toContain(
      "thread-message-attachment-unavailable",
    );
    expect(workspace).not.toContain("href={attachment.file_url}");
  });

  it("uses one shared student recipient role policy for UI and backend enforcement", () => {
    expect(studentMessageAllowedRecipientRoles).toEqual([
      "admin",
      "teacher",
      "staff",
      "parent",
    ]);
    expect(isStudentMessageAllowedRecipientRole("teacher")).toBe(true);
    expect(isStudentMessageAllowedRecipientRole("student")).toBe(false);

    const studentPage = readFileSync(
      "src/pages/student/Messages/index.tsx",
      "utf8",
    );
    const messagingService = readFileSync(
      "backend/services/messaging.ts",
      "utf8",
    );

    expect(studentPage).toContain("studentMessageAllowedRecipientRoles");
    expect(studentPage).not.toContain(
      'allowedRoles={["admin", "teacher", "staff", "parent"]}',
    );
    expect(messagingService).toContain(
      "isStudentMessageAllowedRecipientRole",
    );
    expect(messagingService).toContain("assertMessagePeerRole");
  });

  it("keeps shared messaging workspace copy behind translation keys", () => {
    const workspace = readFileSync(
      "src/components/messaging/ThreadWorkspace.tsx",
      "utf8",
    );

    expect(workspace).toContain("useTranslation");
    expect(workspace).toContain("messaging.contacts.searchPlaceholder");
    expect(workspace).toContain("messaging.threadList.activeCount");
    expect(workspace).toContain("messaging.thread.participants");
    expect(workspace).toContain("messaging.call.inProgress");
    expect(workspace).toContain("messaging.attachments.unavailable");
    expect(workspace).toContain("messaging.composer.removeAttachment");
    expect(workspace).toContain("messaging.composer.send");
    expect(workspace).not.toContain('placeholder="Search contacts"');
    expect(workspace).not.toContain('toast.error("Choose a recipient');
    expect(workspace).not.toContain(">Attach files<");
  });

  it("uses returned message DTOs for student message cache updates", () => {
    const hook = readFileSync(
      "src/hooks/student/useStudentMessages.ts",
      "utf8",
    );

    expect(hook).toContain("function upsertStudentMessage");
    expect(hook).toContain("queryClient.setQueryData<StudentMessage[]>");
    expect(hook).toContain("onSuccess: (sentMessage)");
    expect(hook).toContain("onSuccess: (readMessage)");
    expect(hook).not.toContain(
      "onSuccess: () => {\n      queryClient.invalidateQueries({ queryKey: STUDENT_MESSAGES_QUERY_KEY });",
    );
  });

  it("rejects unsupported list, create, and read inputs", () => {
    expect(
      studentMessageListQuerySchema.safeParse({
        query: { page: "1" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      studentMessageCreateSchema.safeParse({
        body: {
          receiver_id: "not-a-uuid",
          content: "Valid content",
        },
        query: {},
      }).success,
    ).toBe(false);
    expect(
      studentMessageCreateSchema.safeParse({
        body: {
          receiver_id: "00000000-0000-4000-8000-000000000001",
          subject: "x".repeat(studentMessageSubjectMaxLength + 1),
          content: "Valid content",
        },
        query: {},
      }).success,
    ).toBe(false);
    expect(
      studentMessageReadParamsSchema.safeParse({
        params: { id: "not-a-uuid" },
        query: {},
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      studentMessageReadParamsSchema.safeParse({
        params: { id: "00000000-0000-4000-8000-000000000001" },
        query: {},
        body: { read: true },
      }).success,
    ).toBe(false);
  });
});
