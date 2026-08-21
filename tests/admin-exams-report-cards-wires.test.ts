import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

function read(relativePath: string) {
  return fs.readFileSync(path.join(root, relativePath), "utf8");
}

describe("admin exams and report card wires", () => {
  it("uses shared contracts and typed hooks for exams and report cards", () => {
    const shared = read("shared/admin-exams.ts");
    const examsHook = read("apps/web/src/hooks/admin-school/useExams.ts");
    const reportCardsHook = read("apps/web/src/hooks/admin-school/useReportCards.ts");

    expect(shared).toContain("adminExamTypes");
    expect(shared).toContain("adminExamStatuses");
    expect(shared).toContain("adminExamResultPublishStatuses");
    expect(shared).toContain("adminReportCardStatuses");
    expect(shared).toContain("AdminExamListResponse");
    expect(shared).toContain("AdminReportCardListResponse");
    expect(shared).toContain("teacher_remarks");

    for (const hook of [examsHook, reportCardsHook]) {
      expect(hook).toContain("../../../shared/admin-exams");
      expect(hook).toContain("UseQueryResult");
      expect(hook).toContain("UseMutationResult");
      expect(hook).toContain("return data.data");
      expect(hook).not.toContain("URLSearchParams");
      expect(hook).not.toContain(`data.data ${"as"}`);
    }

    expect(examsHook).toContain("buildExamParams");
    expect(reportCardsHook).toContain("buildReportCardParams");
    expect(reportCardsHook).toContain("AdminReportCardGenerateResponse");
    expect(reportCardsHook).toContain("AdminReportCardPdfDownloadRequest");
    expect(reportCardsHook).toContain("useDownloadReportCardPdf");
    expect(reportCardsHook).toContain("downloadBlob(response.data, filename)");
    expect(reportCardsHook).toContain("getFilenameFromContentDisposition");
  });

  it("hardens shared manager routes with strict validation and exact envelopes", () => {
    const examsRoute = read("backend/routes/exams.ts");
    const reportCardsRoute = read("backend/routes/report-cards.ts");
    const validations = read("backend/validations/index.ts");

    expect(examsRoute).toContain('router.use(restrictTo("admin", "teacher"))');
    expect(examsRoute).toContain("validate(examListSchema)");
    expect(examsRoute).toContain("validate(examCreateSchema)");
    expect(examsRoute).toContain("validate(examUpdateSchema)");
    expect(examsRoute).toContain("validate(examAttendeesCreateSchema)");
    expect(examsRoute).toContain("validate(examResultCreateSchema)");
    expect(examsRoute).toContain("validate(examResultUpdateSchema)");
    expect(examsRoute).toContain("data: { id: existing.id }");
    expect(examsRoute).toContain("assertInvigilatorBelongsToSchool");
    expect(examsRoute).not.toContain("results:");
    expect(examsRoute).not.toContain('message: "Exam deleted"');

    expect(reportCardsRoute).toContain('router.use(restrictTo("admin", "teacher"))');
    expect(reportCardsRoute).toContain("validate(reportCardListSchema)");
    expect(reportCardsRoute).toContain("validate(reportCardCreateSchema)");
    expect(reportCardsRoute).toContain("validate(reportCardUpdateSchema)");
    expect(reportCardsRoute).toContain("validate(reportCardGenerateSchema)");
    expect(reportCardsRoute).toContain("assertStudentBelongsToSchool");
    expect(reportCardsRoute).toContain("teacher_remarks");
    expect(reportCardsRoute).toContain("data: { id: existing.id }");
    expect(reportCardsRoute).not.toContain("results:");
    expect(reportCardsRoute).not.toContain("gpa || null");
    expect(reportCardsRoute).not.toContain('message: "Report card deleted"');

    expect(validations).toContain("export const examListSchema");
    expect(validations).toContain("export const examUpdateSchema");
    expect(validations).toContain("export const examResultUpdateSchema");
    expect(validations).toContain("export const reportCardListSchema");
    expect(validations).toContain("export const reportCardUpdateSchema");
    expect(validations).toContain("At least one exam field is required");
    expect(validations).toContain("At least one report card field is required");
    expect(validations).toContain("adminExamTypes");
    expect(validations).toContain("adminReportCardStatuses");
  });

  it("wires admin exam pages to selectors and removes raw form parsing", () => {
    const schedulePage = read("apps/web/src/pages/admin-school/Exams/ExamSchedule.tsx");
    const resultsPage = read("apps/web/src/pages/admin-school/Exams/ExamResults.tsx");
    const reportCardsPage = read("apps/web/src/pages/admin-school/Exams/ReportCards.tsx");

    expect(schedulePage).toContain("useCourses");
    expect(schedulePage).toContain("buildExamPayload");
    expect(schedulePage).toContain("adminExamTypes");
    expect(schedulePage).toContain("adminExamStatuses");
    expect(schedulePage).toContain("ConfirmModal");
    expect(schedulePage).toContain("deleteTarget");
    expect(schedulePage).toContain("confirmDeleteExam");
    expect(schedulePage).toContain("closeDeleteModal");
    expect(schedulePage).toContain("onCancel={controller.closeDeleteModal}");
    expect(schedulePage).not.toContain("new FormData");
    expect(schedulePage).not.toContain("as CreateExamPayload");
    expect(schedulePage).not.toContain(["window", "confirm"].join("."));
    expect(schedulePage).not.toContain(["confirm", "("].join(""));
    expect(schedulePage).not.toContain("Ã¢â‚¬â€œ");
    expect(schedulePage).not.toContain("Ã‚Â·");

    expect(resultsPage).toContain("useExamAttendees");
    expect(resultsPage).toContain("Select an attendee");
    expect(resultsPage).toContain("editRemarks");
    expect(resultsPage).not.toContain("Student ID is required");
    expect(resultsPage).not.toContain("student_id.slice");
    expect(resultsPage).not.toContain("Ã¢â‚¬â€œ");
    expect(resultsPage).not.toContain("Ã‚Â·");

    expect(reportCardsPage).toContain("StudentSelector");
    expect(reportCardsPage).toContain("useStudents()");
    expect(reportCardsPage).toContain("useDownloadReportCardPdf");
    expect(reportCardsPage).toContain("downloadReportCardPdf.mutate(buildPdfRequest(card),");
    expect(reportCardsPage).toContain("teacher_remarks");
    expect(reportCardsPage).toContain("defaultAcademicYear");
    expect(reportCardsPage).toContain("ConfirmModal");
    expect(reportCardsPage).toContain("deleteTarget");
    expect(reportCardsPage).toContain("confirmDeleteReportCard");
    expect(reportCardsPage).toContain("closeDeleteModal");
    expect(reportCardsPage).toContain("onCancel={controller.closeDeleteModal}");
    expect(reportCardsPage).not.toContain("apiClient");
    expect(reportCardsPage).not.toContain("createObjectURL");
    expect(reportCardsPage).not.toContain("document.createElement");
    expect(reportCardsPage).not.toContain("fd.get");
    expect(reportCardsPage).not.toContain(["window", "confirm"].join("."));
    expect(reportCardsPage).not.toContain(["confirm", "("].join(""));
    expect(reportCardsPage).not.toContain("Student ID *");
    expect(reportCardsPage).not.toContain("pending_review");
    expect(reportCardsPage).not.toContain("2024-2025");
    expect(reportCardsPage).not.toContain("Ã¢â‚¬â€œ");
  });
});
