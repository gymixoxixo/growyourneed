import { describe, expect, it } from "vitest";
import {
  studentTranscriptNotesMaxLength,
  studentTranscriptPurposeMaxLength,
  studentTranscriptRequestStatuses,
  type StudentTranscriptRequest,
  type StudentTranscriptRequestCreateResponse,
  type StudentTranscriptRequestListResponse,
} from "../shared/student-transcript-requests";
import { STUDENT_TRANSCRIPT_REQUESTS_QUERY_KEY } from "../src/hooks/student/useStudentTranscriptRequests";
import {
  studentTranscriptRequestCreateSchema,
  studentTranscriptRequestListQuerySchema,
} from "../backend/validations";

describe("student transcript request contracts", () => {
  it("keeps transcript request statuses and response envelopes shared", () => {
    expect(STUDENT_TRANSCRIPT_REQUESTS_QUERY_KEY).toEqual([
      "student-transcript-requests",
    ]);
    expect(Array.from(studentTranscriptRequestStatuses)).toEqual([
      "pending",
      "processing",
      "ready",
      "delivered",
    ]);

    const listResponse = {
      status: "success",
      data: [],
    } satisfies StudentTranscriptRequestListResponse;
    const request = {
      id: "11111111-1111-4111-8111-111111111111",
      student_id: "student-1",
      student_name: "Transcript Student",
      purpose: "College application",
      status: "pending",
      notes: null,
      school_id: "school-1",
      created_at: "2026-01-01 00:00:00",
      updated_at: "2026-01-01 00:00:00",
    } satisfies StudentTranscriptRequest;
    const createResponse = {
      status: "success",
      data: request,
    } satisfies StudentTranscriptRequestCreateResponse;

    expect(listResponse.data).toEqual([]);
    expect(createResponse.data.id).toBe(
      "11111111-1111-4111-8111-111111111111",
    );
    expect(createResponse.data.status).toBe("pending");
  });

  it("keeps transcript request validation strict and aligned with shared limits", () => {
    expect(
      studentTranscriptRequestListQuerySchema.safeParse({
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentTranscriptRequestListQuerySchema.safeParse({
        query: { status: "pending" },
        body: {},
      }).success,
    ).toBe(false);

    expect(
      studentTranscriptRequestCreateSchema.safeParse({
        query: {},
        body: {
          purpose: "x".repeat(studentTranscriptPurposeMaxLength),
          notes: "x".repeat(studentTranscriptNotesMaxLength),
        },
      }).success,
    ).toBe(true);

    expect(
      studentTranscriptRequestCreateSchema.safeParse({
        query: {},
        body: {
          purpose: "x".repeat(studentTranscriptPurposeMaxLength + 1),
        },
      }).success,
    ).toBe(false);
    expect(
      studentTranscriptRequestCreateSchema.safeParse({
        query: {},
        body: {
          purpose: "Valid transcript request",
          notes: "x".repeat(studentTranscriptNotesMaxLength + 1),
        },
      }).success,
    ).toBe(false);
    expect(
      studentTranscriptRequestCreateSchema.safeParse({
        query: {},
        body: {
          purpose: "   ",
        },
      }).success,
    ).toBe(false);
    expect(
      studentTranscriptRequestCreateSchema.safeParse({
        query: { unexpected: "true" },
        body: {
          purpose: "Valid transcript request",
        },
      }).success,
    ).toBe(false);
    expect(
      studentTranscriptRequestCreateSchema.safeParse({
        query: {},
        body: {
          purpose: "Valid transcript request",
          status: "ready",
        },
      }).success,
    ).toBe(false);
  });
});
