import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import {
  studentSupportCategories,
  studentSupportPriorities,
  studentSupportTicketMessageMaxLength,
  studentSupportTicketSubjectMaxLength,
  supportTicketStatuses,
  type StudentSupportTicket,
  type StudentSupportTicketEmptyResponse,
  type StudentSupportTicketListResponse,
  type StudentSupportTicketResponse,
} from "../shared/student-support";
import {
  addStudentSupportTicketToResponse,
  removeStudentSupportTicketFromResponse,
  STUDENT_SUPPORT_QUERY_KEY,
  updateStudentSupportTicketInResponse,
  updateStudentSupportTicketListCaches,
} from "../src/hooks/student/useStudentSupport";
import {
  studentSupportTicketCreateSchema,
  studentSupportTicketListQuerySchema,
  studentSupportTicketParamSchema,
  studentSupportTicketUpdateSchema,
} from "../backend/validations";

const ticketId = "11111111-1111-4111-8111-111111111111";

function buildTicket(
  overrides: Partial<StudentSupportTicket> = {},
): StudentSupportTicket {
  return {
    id: ticketId,
    user_id: "user-1",
    subject: "Grade access problem",
    category: "grades",
    priority: "high",
    message: "I cannot see my latest grade.",
    status: "open",
    school_id: "school-1",
    individual_account_id: null,
    created_at: "2026-06-04T10:00:00.000Z",
    updated_at: "2026-06-04T10:00:00.000Z",
    ...overrides,
  };
}

describe("student support contracts", () => {
  it("keeps support unions, query key, and envelopes shared", () => {
    expect(STUDENT_SUPPORT_QUERY_KEY).toEqual(["student-support"]);
    expect(Array.from(studentSupportCategories)).toEqual([
      "general",
      "grades",
      "attendance",
      "technical",
      "assignments",
      "fees",
      "other",
    ]);
    expect(Array.from(studentSupportPriorities)).toEqual([
      "low",
      "normal",
      "high",
      "urgent",
    ]);
    expect(Array.from(supportTicketStatuses)).toEqual([
      "open",
      "in-progress",
      "resolved",
      "closed",
    ]);

    const ticket = buildTicket();
    const listResponse = {
      status: "success",
      data: [ticket],
      pagination: {
        page: 1,
        limit: 25,
        total: 1,
        totalPages: 1,
      },
    } satisfies StudentSupportTicketListResponse;
    const ticketResponse = {
      status: "success",
      data: ticket,
    } satisfies StudentSupportTicketResponse;
    const emptyResponse = {
      status: "success",
      data: null,
    } satisfies StudentSupportTicketEmptyResponse;

    expect(listResponse.data[0].priority).toBe("high");
    expect(ticketResponse.data.category).toBe("grades");
    expect(emptyResponse.data).toBeNull();
  });

  it("keeps support ticket validation strict and aligned with shared limits", () => {
    expect(
      studentSupportTicketListQuerySchema.safeParse({
        query: { status: "open", page: "1", limit: "25" },
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentSupportTicketListQuerySchema.safeParse({
        query: { status: "pending" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentSupportTicketListQuerySchema.safeParse({
        query: { page: "0" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentSupportTicketListQuerySchema.safeParse({
        query: { limit: "101" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentSupportTicketListQuerySchema.safeParse({
        query: { student_id: "someone-else" },
        body: {},
      }).success,
    ).toBe(false);

    expect(
      studentSupportTicketParamSchema.safeParse({
        params: { id: ticketId },
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentSupportTicketParamSchema.safeParse({
        params: { id: "not-a-ticket-id" },
        query: {},
        body: {},
      }).success,
    ).toBe(false);

    expect(
      studentSupportTicketCreateSchema.safeParse({
        query: {},
        body: {
          subject: "x".repeat(studentSupportTicketSubjectMaxLength),
          category: "technical",
          priority: "urgent",
          message: "x".repeat(studentSupportTicketMessageMaxLength),
        },
      }).success,
    ).toBe(true);
    expect(
      studentSupportTicketCreateSchema.safeParse({
        query: {},
        body: {
          subject: "Hi",
          category: "general",
          priority: "normal",
          message: "Valid support message",
        },
      }).success,
    ).toBe(false);
    expect(
      studentSupportTicketCreateSchema.safeParse({
        query: {},
        body: {
          subject: "x".repeat(studentSupportTicketSubjectMaxLength + 1),
          category: "general",
          priority: "normal",
          message: "Valid support message",
        },
      }).success,
    ).toBe(false);
    expect(
      studentSupportTicketCreateSchema.safeParse({
        query: {},
        body: {
          subject: "Valid subject",
          category: "billing",
          priority: "normal",
          message: "Valid support message",
        },
      }).success,
    ).toBe(false);
    expect(
      studentSupportTicketCreateSchema.safeParse({
        query: {},
        body: {
          subject: "Valid subject",
          category: "general",
          priority: "medium",
          message: "Valid support message",
        },
      }).success,
    ).toBe(false);
    expect(
      studentSupportTicketCreateSchema.safeParse({
        query: {},
        body: {
          subject: "Valid subject",
          category: "general",
          priority: "normal",
          message: "x".repeat(studentSupportTicketMessageMaxLength + 1),
        },
      }).success,
    ).toBe(false);
    expect(
      studentSupportTicketCreateSchema.safeParse({
        query: { status: "open" },
        body: {
          subject: "Valid subject",
          category: "general",
          priority: "normal",
          message: "Valid support message",
        },
      }).success,
    ).toBe(false);

    expect(
      studentSupportTicketUpdateSchema.safeParse({
        params: { id: ticketId },
        query: {},
        body: { status: "resolved" },
      }).success,
    ).toBe(true);
    expect(
      studentSupportTicketUpdateSchema.safeParse({
        params: { id: ticketId },
        query: {},
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentSupportTicketUpdateSchema.safeParse({
        params: { id: ticketId },
        query: { assignee: "staff" },
        body: { subject: "Valid subject" },
      }).success,
    ).toBe(false);
    expect(
      studentSupportTicketUpdateSchema.safeParse({
        params: { id: ticketId },
        query: {},
        body: { subject: "Valid subject", assigned_to: "staff" },
      }).success,
    ).toBe(false);
  });

  it("keeps student support list caches aligned after ticket mutations", () => {
    const openFilters = { status: "open", page: 1, limit: 2 } as const;
    const olderTicket = buildTicket({
      id: "22222222-2222-4222-8222-222222222222",
      subject: "Older ticket",
      created_at: "2026-06-01T10:00:00.000Z",
      updated_at: "2026-06-01T10:00:00.000Z",
    });
    const createdTicket = buildTicket({
      id: "33333333-3333-4333-8333-333333333333",
      subject: "New ticket",
      created_at: "2026-06-06T10:00:00.000Z",
      updated_at: "2026-06-06T10:00:00.000Z",
    });
    const currentResponse = {
      status: "success",
      data: [olderTicket],
      pagination: {
        page: 1,
        limit: 2,
        total: 1,
        totalPages: 1,
      },
    } satisfies StudentSupportTicketListResponse;

    const withCreated = addStudentSupportTicketToResponse(
      currentResponse,
      createdTicket,
      openFilters,
    );
    expect(withCreated.data.map((ticket) => ticket.id)).toEqual([
      createdTicket.id,
      olderTicket.id,
    ]);
    expect(withCreated.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 2,
      totalPages: 1,
    });

    const withClosedUpdate = updateStudentSupportTicketInResponse(
      withCreated,
      { ...createdTicket, status: "closed" },
      openFilters,
    );
    expect(withClosedUpdate.data.map((ticket) => ticket.id)).toEqual([
      olderTicket.id,
    ]);
    expect(withClosedUpdate.pagination.total).toBe(1);

    const withDelete = removeStudentSupportTicketFromResponse(
      withClosedUpdate,
      olderTicket.id,
    );
    expect(withDelete.data).toEqual([]);
    expect(withDelete.pagination).toEqual({
      page: 1,
      limit: 2,
      total: 0,
      totalPages: 0,
    });

    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    const listQueryKey = [
      ...STUDENT_SUPPORT_QUERY_KEY,
      "tickets",
      openFilters,
    ] as const;
    const detailQueryKey = [
      ...STUDENT_SUPPORT_QUERY_KEY,
      "tickets",
      "detail",
      olderTicket.id,
    ] as const;

    queryClient.setQueryData<StudentSupportTicketListResponse>(
      listQueryKey,
      currentResponse,
    );
    queryClient.setQueryData<StudentSupportTicket>(
      detailQueryKey,
      olderTicket,
    );

    updateStudentSupportTicketListCaches(queryClient, (current, filters) =>
      addStudentSupportTicketToResponse(current, createdTicket, filters),
    );

    expect(
      queryClient
        .getQueryData<StudentSupportTicketListResponse>(listQueryKey)
        ?.data.map((ticket) => ticket.id),
    ).toEqual([createdTicket.id, olderTicket.id]);
    expect(
      queryClient.getQueryData<StudentSupportTicket>(detailQueryKey),
    ).toEqual(olderTicket);
  });
});
