import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

function expectSharedLibraryContracts(shared: string) {
  expect(shared).toContain("AdminLibraryBook");
  expect(shared).toContain("AdminLibraryTransaction");
  expect(shared).toContain("adminLibraryBookStatuses");
  expect(shared).toContain("adminLibraryBorrowerTypes");
}

function expectLibraryHookContracts(hook: string) {
  expect(hook).toContain("../../../shared/admin-library");
  expect(hook).toContain("AdminLibraryBookListResponse");
  expect(hook).toContain("AdminLibraryTransactionListResponse");
  expect(hook).toContain("AdminLibraryBookDeleteResponse");
  expect(hook).toContain("return data.data");
  expect(hook).not.toContain("as LibraryBook");
  expect(hook).not.toContain("as LibraryTransaction");
  expect(hook).not.toContain("results");
}

function expectBooksPageContracts(booksPage: string) {
  expect(booksPage).toContain("useLibraryBooks(bookFilters)");
  expect(booksPage).toContain("useLibraryBooks()");
  expect(booksPage).toContain("loading={deleteBook.isPending}");
  expect(booksPage).toContain("books_load_error");
  expect(booksPage).toContain("refetchCategories");
}

function expectLendingPageContracts(lendingPage: string) {
  expect(lendingPage).toContain("useLibraryBooks");
  expect(lendingPage).toContain("useStudents");
  expect(lendingPage).toContain("useUsers");
  expect(lendingPage).toContain("adminLibraryBorrowerTypes");
  expect(lendingPage).toContain("availableBooks.map");
  expect(lendingPage).toContain("borrowerOptions.map");
  expect(lendingPage).not.toContain("FormData");
  expect(lendingPage).not.toContain("Book ID *");
  expect(lendingPage).not.toContain("Borrower ID *");
  expect(lendingPage).not.toContain("Paste book ID");
  expect(lendingPage).not.toContain("Student or staff ID");
  expect(lendingPage).not.toContain("as ApiError");
  expect(lendingPage).not.toContain("unknown");
  expect(lendingPage).toContain("transactions_load_error");
  expect(lendingPage).toContain("refetchTransactions");
  expect(lendingPage).not.toContain("ÃƒÂ¢");
}

function expectOverviewPageContracts(overviewPage: string) {
  expect(overviewPage).toContain("stats_load_error");
  expect(overviewPage).toContain("onRetry={refetch}");
  expect(overviewPage).not.toContain("void refetch()");
  expect(overviewPage).not.toContain("ÃƒÂ¢");
}

function expectLibraryRouteContracts(route: string) {
  expect(route).toContain("School-scoped library access required");
  expect(route).toContain("ensureBorrower");
  expect(route).toContain("db.transaction");
  expect(route).toContain('restrictTo("admin", "teacher")');
  expect(route).toContain("validate(libraryBookListSchema)");
  expect(route).toContain("validate(libraryBookIdSchema)");
  expect(route).toContain("validate(libraryBookUpdateSchema)");
  expect(route).toContain("validate(libraryTransactionListSchema)");
  expect(route).toContain("validate(libraryTransactionReturnSchema)");
  expect(route).toContain("validate(libraryStatsSchema)");
  expect(route).not.toContain("results:");
  expect(route).not.toContain("SELECT *");
  expect(route).not.toContain("return next");
}

function expectLibraryValidationContracts(validations: string) {
  expect(validations).toContain("export const libraryBookListSchema");
  expect(validations).toContain("export const libraryBookIdSchema");
  expect(validations).toContain("export const libraryBookUpdateSchema");
  expect(validations).toContain("export const libraryTransactionListSchema");
  expect(validations).toContain("export const libraryTransactionReturnSchema");
  expect(validations).toContain("export const libraryStatsSchema");
  expect(validations).toContain("adminLibraryBookStatuses");
  expect(validations).toContain("adminLibraryBorrowerTypes");
  expect(validations).toContain("At least one library book field is required");
}

describe("admin library wires", () => {
  it("uses shared library contracts and typed hook envelopes", () => {
    expectSharedLibraryContracts(read("shared/admin-library.ts"));
    expectLibraryHookContracts(read("apps/web/src/hooks/admin-school/useLibrary.ts"));
    expectBooksPageContracts(read("apps/web/src/pages/admin-school/Library/Books.tsx"));
    expectLendingPageContracts(read("apps/web/src/pages/admin-school/Library/Lending.tsx"));
    expectOverviewPageContracts(read("apps/web/src/pages/admin-school/Library/Overview.tsx"));
  });

  it("hardens library routes with strict validation, school scoping, and borrower ownership", () => {
    expectLibraryRouteContracts(read("backend/routes/library.ts"));
    expectLibraryValidationContracts(read("backend/validations/index.ts"));
  });
});
