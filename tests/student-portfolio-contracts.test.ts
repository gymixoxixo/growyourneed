import { readFileSync } from "fs";
import { describe, expect, it } from "vitest";
import {
  studentPortfolioCreateSchema,
  studentPortfolioItemParamsSchema,
  studentPortfolioListQuerySchema,
  studentPortfolioUpdateSchema,
} from "../backend/validations";
import {
  STUDENT_PORTFOLIO_QUERY_KEY,
  type StudentPortfolioCreateResponse,
  type StudentPortfolioEmptyResponse,
  type StudentPortfolioItemResponse,
  type StudentPortfolioListResponse,
  type StudentPortfolioUpdatePayload,
} from "../src/hooks/student/useStudentPortfolio";
import {
  getSafeStudentPortfolioFileUrl,
  studentPortfolioCategories,
} from "../shared/student-portfolio";

describe("student portfolio contracts", () => {
  it("uses the student-specific portfolio query key", () => {
    expect(STUDENT_PORTFOLIO_QUERY_KEY).toEqual(["student-portfolio"]);
  });

  it("keeps portfolio categories aligned with validation", () => {
    expect(studentPortfolioCategories).toEqual([
      "essay",
      "project",
      "artwork",
      "certificate",
      "other",
    ]);
  });

  it("keeps portfolio file URLs restricted to safe URL forms", () => {
    expect(
      getSafeStudentPortfolioFileUrl("/uploads/portfolio/project.pdf"),
    ).toBe("/uploads/portfolio/project.pdf");
    expect(
      getSafeStudentPortfolioFileUrl(" https://example.com/project.pdf "),
    ).toBe("https://example.com/project.pdf");
    expect(
      getSafeStudentPortfolioFileUrl("//evil.example.test/project.pdf"),
    ).toBeNull();
    expect(getSafeStudentPortfolioFileUrl("javascript:alert(1)")).toBeNull();
    expect(getSafeStudentPortfolioFileUrl("")).toBeNull();
    expect(getSafeStudentPortfolioFileUrl(null)).toBeNull();
  });

  it("models portfolio list, item, create, and empty responses as success envelopes", () => {
    const listResponse: StudentPortfolioListResponse = {
      status: "success",
      data: [],
    };
    const itemResponse: StudentPortfolioItemResponse = {
      status: "success",
      data: {
        id: "portfolio-1",
        student_id: "student-1",
        title: "Science project",
        description: null,
        category: "project",
        file_url: null,
        achievement_date: null,
        school_id: "school-1",
        created_at: "2026-06-01T10:00:00.000Z",
        updated_at: "2026-06-01T10:00:00.000Z",
      },
    };
    const createResponse: StudentPortfolioCreateResponse = {
      status: "success",
      data: itemResponse.data,
    };
    const emptyResponse: StudentPortfolioEmptyResponse = {
      status: "success",
      data: null,
    };

    expect(listResponse.data).toEqual([]);
    expect(itemResponse.data.title).toBe("Science project");
    expect(createResponse.data.title).toBe("Science project");
    expect(emptyResponse.data).toBeNull();
  });

  it("allows update payloads to clear nullable portfolio fields", () => {
    const updatePayload: StudentPortfolioUpdatePayload = {
      description: null,
      file_url: null,
      achievement_date: null,
    };

    expect(updatePayload.description).toBeNull();
    expect(updatePayload.file_url).toBeNull();
    expect(updatePayload.achievement_date).toBeNull();
    expect(
      studentPortfolioUpdateSchema.safeParse({
        params: { id: "11111111-1111-4111-8111-111111111111" },
        body: updatePayload,
        query: {},
      }).success,
    ).toBe(true);
  });

  it("returns the typed delete success envelope from the portfolio hook", () => {
    const hookSource = readFileSync(
      "src/hooks/student/useStudentPortfolio.ts",
      "utf8",
    );

    expect(hookSource).toContain(
      "return useMutation<StudentPortfolioEmptyResponse, Error, string>",
    );
    expect(hookSource).toContain(
      "const { data } = await apiClient.delete<StudentPortfolioEmptyResponse>",
    );
    expect(hookSource).toContain("return data;");
    expect(hookSource).not.toContain("return useMutation<void, Error, string>");
  });

  it("rejects unsupported portfolio list, create, update, and delete inputs", () => {
    expect(
      studentPortfolioListQuerySchema.safeParse({
        query: { category: "project" },
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      studentPortfolioCreateSchema.safeParse({
        body: { title: "Valid title", category: "invalid" },
        query: {},
      }).success,
    ).toBe(false);
    expect(
      studentPortfolioCreateSchema.safeParse({
        body: {
          title: "Valid title",
          category: "project",
          file_url: "/uploads/portfolio/project.pdf",
        },
        query: {},
      }).success,
    ).toBe(true);
    expect(
      studentPortfolioCreateSchema.safeParse({
        body: {
          title: "Valid title",
          category: "project",
          file_url: "javascript:alert(1)",
        },
        query: {},
      }).success,
    ).toBe(false);
    expect(
      studentPortfolioUpdateSchema.safeParse({
        params: { id: "11111111-1111-4111-8111-111111111111" },
        query: {},
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentPortfolioUpdateSchema.safeParse({
        params: { id: "11111111-1111-4111-8111-111111111111" },
        query: {},
        body: {
          title: "Valid title",
          file_url: "javascript:alert(1)",
        },
      }).success,
    ).toBe(false);
    expect(
      studentPortfolioUpdateSchema.safeParse({
        params: { id: "11111111-1111-4111-8111-111111111111" },
        query: { owner_id: "student-2" },
        body: { title: "Valid title" },
      }).success,
    ).toBe(false);
    expect(
      studentPortfolioUpdateSchema.safeParse({
        params: { id: "11111111-1111-4111-8111-111111111111" },
        query: {},
        body: { title: "Valid title", owner_id: "student-2" },
      }).success,
    ).toBe(false);
    expect(
      studentPortfolioItemParamsSchema.safeParse({
        params: { id: "not-a-uuid" },
        query: {},
        body: undefined,
      }).success,
    ).toBe(false);
    expect(
      studentPortfolioItemParamsSchema.safeParse({
        params: { id: "portfolio-1" },
        query: {},
        body: { keep: true },
      }).success,
    ).toBe(false);
  });
});
