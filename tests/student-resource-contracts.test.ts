import { describe, expect, it } from "vitest";
import {
  STUDENT_HELP_QUERY_KEY,
  type StudentHelpArticleListResponse,
  type StudentHelpCategoriesResponse,
} from "../apps/web/src/hooks/student/useStudentHelp";
import {
  STUDENT_LIBRARY_QUERY_KEY,
  type StudentLibraryBookListResponse,
  type StudentLibraryTransactionListResponse,
} from "../apps/web/src/hooks/student/useStudentLibrary";
import {
  studentHelpArticleQuerySchema,
  studentLibraryBooksQuerySchema,
} from "../backend/validations";
import {
  studentHelpArticleCategoryMaxLength,
  studentHelpArticleQueryMaxLength,
} from "../shared/student-help";
import {
  studentLibraryBookStatuses,
  studentLibraryTransactionStatuses,
} from "../shared/student-library";

describe("student resource contracts", () => {
  it("keeps student library statuses shared between validation and DTOs", () => {
    expect(Array.from(studentLibraryBookStatuses)).toEqual([
      "available",
      "low-stock",
      "unavailable",
    ]);
    expect(Array.from(studentLibraryTransactionStatuses)).toEqual([
      "issued",
      "returned",
      "overdue",
      "lost",
    ]);

    for (const status of studentLibraryBookStatuses) {
      expect(
        studentLibraryBooksQuerySchema.safeParse({
          query: { status },
        }).success,
      ).toBe(true);
    }

    expect(
      studentLibraryBooksQuerySchema.safeParse({
        query: { status: "reserved" },
      }).success,
    ).toBe(false);

    const bookListResponse = {
      status: "success",
      data: [],
    } satisfies StudentLibraryBookListResponse;
    const transactionListResponse = {
      status: "success",
      data: [],
    } satisfies StudentLibraryTransactionListResponse;

    expect(bookListResponse.data).toEqual([]);
    expect(transactionListResponse.data).toEqual([]);
  });

  it("keeps student help filters and envelopes shared across hooks and validation", () => {
    expect(STUDENT_HELP_QUERY_KEY).toEqual(["student-help"]);
    expect(STUDENT_LIBRARY_QUERY_KEY).toEqual(["student-library"]);

    expect(
      studentHelpArticleQuerySchema.safeParse({
        query: {
          q: "a".repeat(studentHelpArticleQueryMaxLength),
          category: "b".repeat(studentHelpArticleCategoryMaxLength),
        },
      }).success,
    ).toBe(true);

    expect(
      studentHelpArticleQuerySchema.safeParse({
        query: {
          q: "a".repeat(studentHelpArticleQueryMaxLength + 1),
        },
      }).success,
    ).toBe(false);

    expect(
      studentHelpArticleQuerySchema.safeParse({
        query: {
          category: "b".repeat(studentHelpArticleCategoryMaxLength + 1),
        },
      }).success,
    ).toBe(false);

    const articleListResponse = {
      status: "success",
      data: [],
    } satisfies StudentHelpArticleListResponse;
    const categoriesResponse = {
      status: "success",
      data: [],
    } satisfies StudentHelpCategoriesResponse;

    expect(articleListResponse.data).toEqual([]);
    expect(categoriesResponse.data).toEqual([]);
  });
});
