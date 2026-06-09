import { zodResolver } from "@hookform/resolvers/zod";
import type { TFunction } from "i18next";
import { Award, CheckCircle, Edit2, Loader2, Plus, Search, X } from "lucide-react";
import { motion } from "motion/react";
import { type BaseSyntheticEvent, useMemo, useState } from "react";
import { type FieldErrors, type UseFormRegister, useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import * as z from "zod";
import ErrorState from "../../../components/ErrorState";
import {
  type CreateExamResultPayload,
  type Exam,
  type ExamAttendee,
  type ExamResult,
  type UpdateExamResultPayload,
  useCreateExamResult,
  useExamAttendees,
  useExamResults,
  useExams,
  usePublishExamResult,
  useUpdateExamResult,
  useWithholdExamResult,
} from "../../../hooks/admin-school/useExams";

const resultFormSchema = z.object({
  student_id: z.string().uuid("Select a student"),
  marks_obtained: z.coerce.number().min(0, "Marks must be >= 0"),
  grade: z.string().default(""),
  remarks: z.string().default(""),
});

const FIELD_IDS = {
  student: "exam-result-student",
  marks: "exam-result-marks",
  grade: "exam-result-grade",
  remarks: "exam-result-remarks",
} as const;

type ResultFormValues = z.infer<typeof resultFormSchema>;
type ExamResultsController = ReturnType<typeof useExamResultsController>;

interface ResultFormController {
  showModal: boolean;
  openModal: () => void;
  closeModal: () => void;
  submitForm: (event?: BaseSyntheticEvent) => Promise<void>;
  register: UseFormRegister<ResultFormValues>;
  errors: FieldErrors<ResultFormValues>;
  isCreating: boolean;
}

interface InlineEditController {
  editingId: string | null;
  editMarks: string;
  editGrade: string;
  editRemarks: string;
  isSaving: boolean;
  setEditMarks: (value: string) => void;
  setEditGrade: (value: string) => void;
  setEditRemarks: (value: string) => void;
  startEdit: (result: ExamResult) => void;
  cancelEdit: () => void;
  saveEdit: (result: ExamResult) => void;
}

function retryQuery(refetch: () => unknown) {
  return () => {
    refetch();
  };
}

function filterResults(results: ExamResult[], search: string): ExamResult[] {
  const query = search.trim().toLowerCase();
  if (!query) return results;

  return results.filter(
    (result) =>
      (result.student_name ?? "").toLowerCase().includes(query) ||
      result.student_id.toLowerCase().includes(query) ||
      (result.grade ?? "").toLowerCase().includes(query),
  );
}

function buildAttendeeNameMap(attendees: ExamAttendee[] = []): Map<string, string> {
  return new Map(
    attendees.map((attendee) => [
      attendee.student_id,
      attendee.student_name ?? attendee.student_id,
    ]),
  );
}

function toResultPayload(formData: ResultFormValues): CreateExamResultPayload {
  return {
    student_id: formData.student_id,
    marks_obtained: formData.marks_obtained,
    ...(formData.grade.trim() ? { grade: formData.grade.trim() } : {}),
    ...(formData.remarks.trim() ? { remarks: formData.remarks.trim() } : {}),
  };
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function useResultFormController({
  selectedExamId,
  t,
}: {
  selectedExamId: string;
  t: TFunction;
}): ResultFormController {
  const createResult = useCreateExamResult(selectedExamId);
  const [showModal, setShowModal] = useState(false);
  const form = useForm<ResultFormValues>({
    resolver: zodResolver(resultFormSchema),
    defaultValues: { student_id: "", marks_obtained: 0, grade: "", remarks: "" },
  });

  const submitResult = async (formData: ResultFormValues) => {
    try {
      await createResult.mutateAsync(toResultPayload(formData));
      toast.success(t("exams.result_added", "Result added"));
      setShowModal(false);
      form.reset();
    } catch (error) {
      toast.error(getErrorMessage(error, t("exams.result_add_error", "Failed to add result")));
    }
  };

  return {
    showModal,
    openModal: () => {
      form.reset();
      setShowModal(true);
    },
    closeModal: () => setShowModal(false),
    submitForm: form.handleSubmit(submitResult),
    register: form.register,
    errors: form.formState.errors,
    isCreating: createResult.isPending,
  };
}

function useInlineResultEditing({
  updateResult,
  t,
}: {
  updateResult: ReturnType<typeof useUpdateExamResult>;
  t: TFunction;
}): InlineEditController {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editMarks, setEditMarks] = useState("");
  const [editGrade, setEditGrade] = useState("");
  const [editRemarks, setEditRemarks] = useState("");

  const saveEdit = (result: ExamResult) => {
    const payload = buildInlineEditPayload({
      id: result.id,
      marksValue: editMarks,
      gradeValue: editGrade,
      remarksValue: editRemarks,
      t,
    });
    if (!payload) return;

    updateResult.mutate(payload, {
      onSuccess: () => {
        setEditingId(null);
        toast.success(t("exams.result_updated", "Result updated"));
      },
      onError: (error) =>
        toast.error(
          getErrorMessage(error, t("exams.result_update_error", "Failed to update result")),
        ),
    });
  };

  return {
    editingId,
    editMarks,
    editGrade,
    editRemarks,
    isSaving: updateResult.isPending,
    setEditMarks,
    setEditGrade,
    setEditRemarks,
    startEdit: (result) => {
      setEditingId(result.id);
      setEditMarks(result.marks_obtained?.toString() ?? "");
      setEditGrade(result.grade ?? "");
      setEditRemarks(result.remarks ?? "");
    },
    cancelEdit: () => setEditingId(null),
    saveEdit,
  };
}

function buildInlineEditPayload({
  id,
  marksValue,
  gradeValue,
  remarksValue,
  t,
}: {
  id: string;
  marksValue: string;
  gradeValue: string;
  remarksValue: string;
  t: TFunction;
}): UpdateExamResultPayload | null {
  const payload: UpdateExamResultPayload = { id };

  if (marksValue.trim()) {
    const marks = Number(marksValue);
    if (!Number.isFinite(marks) || marks < 0) {
      toast.error(t("exams.invalid_marks", "Enter valid marks"));
      return null;
    }
    payload.marks_obtained = marks;
  }

  payload.grade = gradeValue.trim();
  payload.remarks = remarksValue.trim();
  return payload;
}

function useExamResultsController() {
  const { t } = useTranslation();
  const { data: exams, isLoading: loadingExams, isError } = useExams();
  const [selectedExamId, setSelectedExamId] = useState("");
  const [search, setSearch] = useState("");
  const { data: results, isLoading: loadingResults } = useExamResults(selectedExamId);
  const attendeeQuery = useExamAttendees(selectedExamId);
  const updateResult = useUpdateExamResult();
  const publishResult = usePublishExamResult();
  const withholdResult = useWithholdExamResult();
  const form = useResultFormController({ selectedExamId, t });
  const edit = useInlineResultEditing({ updateResult, t });

  const selectedExam = (exams ?? []).find((exam) => exam.id === selectedExamId);
  const attendeeNameByStudentId = useMemo(
    () => buildAttendeeNameMap(attendeeQuery.data),
    [attendeeQuery.data],
  );
  const filteredResults = useMemo(() => filterResults(results ?? [], search), [results, search]);

  return {
    t,
    exams: exams ?? [],
    selectedExamId,
    setSelectedExamId,
    selectedExam,
    search,
    setSearch,
    loadingExams,
    isError,
    loadingResults,
    attendees: attendeeQuery.data ?? [],
    loadingAttendees: attendeeQuery.isLoading,
    attendeesError: attendeeQuery.isError,
    retryAttendees: retryQuery(attendeeQuery.refetch),
    attendeeNameByStudentId,
    filteredResults,
    form,
    edit,
    isPublishing: publishResult.isPending || withholdResult.isPending,
    togglePublish: (result: ExamResult) => {
      togglePublishStatus({ result, selectedExamId, publishResult, withholdResult, t });
    },
  };
}

function togglePublishStatus({
  result,
  selectedExamId,
  publishResult,
  withholdResult,
  t,
}: {
  result: ExamResult;
  selectedExamId: string;
  publishResult: ReturnType<typeof usePublishExamResult>;
  withholdResult: ReturnType<typeof useWithholdExamResult>;
  t: TFunction;
}) {
  const isPublished = result.publish_status === "published";
  const mutation = isPublished ? withholdResult : publishResult;
  mutation.mutate(
    { id: result.id, examId: selectedExamId },
    {
      onSuccess: () =>
        toast.success(
          isPublished
            ? t("exams.result_withheld", "Result withheld")
            : t("exams.result_published", "Result published"),
        ),
      onError: (error) =>
        toast.error(
          getErrorMessage(
            error,
            t("exams.result_publish_error", "Failed to change publish status"),
          ),
        ),
    },
  );
}

export default function ExamResults() {
  const controller = useExamResultsController();

  if (controller.loadingExams) return <PageLoader />;
  if (controller.isError) return <ErrorState />;

  return <ExamResultsView controller={controller} />;
}

function PageLoader() {
  return (
    <div className="flex-1 flex items-center justify-center">
      <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
    </div>
  );
}

function ExamResultsView({ controller }: { controller: ExamResultsController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-6"
    >
      <ExamResultsHeader controller={controller} />
      <ExamResultsFilters controller={controller} />
      <ExamResultsContent controller={controller} />
      {controller.form.showModal ? <ResultModal controller={controller} /> : null}
    </motion.div>
  );
}

function ExamResultsHeader({ controller }: { controller: ExamResultsController }) {
  const { t, selectedExamId, loadingAttendees, attendeesError, form } = controller;

  return (
    <div className="flex items-center justify-between mb-6 shrink-0">
      <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
        <CheckCircle className="w-5 h-5 text-emerald-500" />{" "}
        {t("exams.exam_results", "Exam Results")}
      </h2>
      {selectedExamId ? (
        <button
          type="button"
          onClick={form.openModal}
          disabled={loadingAttendees || attendeesError}
          className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer disabled:opacity-50"
        >
          <Plus className="w-4 h-4" /> {t("exams.add_result", "Add Result")}
        </button>
      ) : null}
    </div>
  );
}

function ExamResultsFilters({ controller }: { controller: ExamResultsController }) {
  const { t, exams, selectedExamId, setSelectedExamId, search, setSearch } = controller;

  return (
    <div className="flex gap-3 mb-6 shrink-0">
      <select
        value={selectedExamId}
        onChange={(event) => setSelectedExamId(event.target.value)}
        className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm flex-1 cursor-pointer"
      >
        <option value="">{t("exams.select_exam", "Select exam")}</option>
        {exams.map((exam) => (
          <option key={exam.id} value={exam.id}>
            {exam.title} - {new Date(exam.date).toLocaleDateString()}
          </option>
        ))}
      </select>
      {selectedExamId ? (
        <div className="relative flex-1">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={t("exams.search_results", "Search results...")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      ) : null}
    </div>
  );
}

function ExamResultsContent({ controller }: { controller: ExamResultsController }) {
  if (!controller.selectedExamId) {
    return <SelectExamPrompt t={controller.t} />;
  }

  if (controller.loadingResults) {
    return <PageLoader />;
  }

  return <ResultsTable controller={controller} />;
}

function SelectExamPrompt({ t }: { t: TFunction }) {
  return (
    <div className="flex-1 flex items-center justify-center text-gray-400">
      <div className="text-center">
        <Award className="w-12 h-12 mx-auto mb-3 opacity-50" />
        <p>{t("exams.select_exam_prompt", "Select an exam to continue")}</p>
      </div>
    </div>
  );
}

function ResultsTable({ controller }: { controller: ExamResultsController }) {
  return (
    <div className="flex-1 min-h-0 overflow-auto bg-white border border-gray-100 rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
      {controller.selectedExam ? (
        <SelectedExamBanner exam={controller.selectedExam} t={controller.t} />
      ) : null}
      <table className="w-full text-start">
        <ResultsTableHead t={controller.t} />
        <tbody className="divide-y divide-gray-100">
          {controller.filteredResults.map((result) => (
            <ResultRow key={result.id} result={result} controller={controller} />
          ))}
          {controller.filteredResults.length === 0 ? <EmptyResultsRow t={controller.t} /> : null}
        </tbody>
      </table>
    </div>
  );
}

function SelectedExamBanner({ exam, t }: { exam: Exam; t: TFunction }) {
  return (
    <div className="bg-indigo-50 px-6 py-3 text-sm text-indigo-700 font-medium border-b border-indigo-100">
      {exam.title} - {t("exams.max_marks_short", "Max")}: {exam.max_marks} -{" "}
      {t("exams.pass_marks_short", "Pass")}: {exam.passing_marks}
    </div>
  );
}

function ResultsTableHead({ t }: { t: TFunction }) {
  const headers = [
    t("common.student", "Student"),
    t("exams.marks", "Marks"),
    t("exams.grade", "Grade"),
    t("credentials.status", "Status"),
    t("exams.remarks", "Remarks"),
    t("common.actions", "Actions"),
  ];

  return (
    <thead className="bg-gray-50/50 sticky top-0">
      <tr>
        {headers.map((header) => (
          <th
            key={header}
            className={`py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b ${
              header === headers.at(-1) ? "text-end" : ""
            }`}
          >
            {header}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function EmptyResultsRow({ t }: { t: TFunction }) {
  return (
    <tr>
      <td colSpan={6} className="py-12 text-center text-gray-400">
        {t("exams.no_results", "No results")}
      </td>
    </tr>
  );
}

function ResultRow({
  result,
  controller,
}: {
  result: ExamResult;
  controller: ExamResultsController;
}) {
  const isEditing = controller.edit.editingId === result.id;
  const passed = isResultPassed(result, controller.selectedExam);

  return (
    <tr className="hover:bg-gray-50/50">
      <td className="py-3 px-6 text-sm font-medium text-gray-900">
        {result.student_name ??
          controller.attendeeNameByStudentId.get(result.student_id) ??
          result.student_id}
      </td>
      <ResultMarksCell result={result} controller={controller} isEditing={isEditing} />
      <ResultGradeCell
        result={result}
        controller={controller}
        passed={passed}
        isEditing={isEditing}
      />
      <td className="py-3 px-6 text-sm text-gray-500 capitalize">
        <div>{result.status}</div>
        <div className="text-[11px] font-semibold text-gray-400">{result.publish_status}</div>
      </td>
      <ResultRemarksCell result={result} controller={controller} isEditing={isEditing} />
      <ResultActionsCell result={result} controller={controller} isEditing={isEditing} />
    </tr>
  );
}

function isResultPassed(result: ExamResult, selectedExam?: Exam): boolean {
  const marksObtained = result.marks_obtained ?? 0;
  return Boolean(
    selectedExam && result.marks_obtained !== null && marksObtained >= selectedExam.passing_marks,
  );
}

function ResultMarksCell({
  result,
  controller,
  isEditing,
}: {
  result: ExamResult;
  controller: ExamResultsController;
  isEditing: boolean;
}) {
  if (isEditing) {
    return (
      <td className="py-3 px-6 text-sm font-semibold">
        <input
          value={controller.edit.editMarks}
          onChange={(event) => controller.edit.setEditMarks(event.target.value)}
          className="w-24 px-2 py-1 border rounded-lg text-sm"
          placeholder={controller.t("exams.marks", "Marks")}
        />
      </td>
    );
  }

  return (
    <td className="py-3 px-6 text-sm font-semibold">
      {result.marks_obtained ?? "-"}
      {controller.selectedExam ? ` / ${controller.selectedExam.max_marks}` : null}
    </td>
  );
}

function ResultGradeCell({
  result,
  controller,
  passed,
  isEditing,
}: {
  result: ExamResult;
  controller: ExamResultsController;
  passed: boolean;
  isEditing: boolean;
}) {
  if (isEditing) {
    return (
      <td className="py-3 px-6">
        <input
          value={controller.edit.editGrade}
          onChange={(event) => controller.edit.setEditGrade(event.target.value)}
          className="w-20 px-2 py-1 border rounded-lg text-sm"
          placeholder={controller.t("exams.grade", "Grade")}
        />
      </td>
    );
  }

  return (
    <td className="py-3 px-6">
      <span
        className={`px-2 py-0.5 rounded-full text-xs font-medium ${getResultBadgeClass(passed)}`}
      >
        {result.grade ||
          (passed ? controller.t("exams.pass", "Pass") : controller.t("exams.fail", "Fail"))}
      </span>
    </td>
  );
}

function getResultBadgeClass(passed: boolean): string {
  return passed ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700";
}

function ResultRemarksCell({
  result,
  controller,
  isEditing,
}: {
  result: ExamResult;
  controller: ExamResultsController;
  isEditing: boolean;
}) {
  if (!isEditing) {
    return <td className="py-3 px-6 text-sm text-gray-400">{result.remarks || "-"}</td>;
  }

  return (
    <td className="py-3 px-6 text-sm text-gray-400">
      <input
        value={controller.edit.editRemarks}
        onChange={(event) => controller.edit.setEditRemarks(event.target.value)}
        className="w-40 px-2 py-1 border rounded-lg text-sm"
        placeholder={controller.t("exams.remarks", "Remarks")}
      />
    </td>
  );
}

function ResultActionsCell({
  result,
  controller,
  isEditing,
}: {
  result: ExamResult;
  controller: ExamResultsController;
  isEditing: boolean;
}) {
  return (
    <td className="py-3 px-6 text-end">
      {isEditing ? (
        <InlineEditActions result={result} controller={controller} />
      ) : (
        <PublishedResultActions result={result} controller={controller} />
      )}
    </td>
  );
}

function InlineEditActions({
  result,
  controller,
}: {
  result: ExamResult;
  controller: ExamResultsController;
}) {
  return (
    <div className="flex items-center justify-end gap-2">
      <button
        type="button"
        onClick={() => controller.edit.saveEdit(result)}
        disabled={controller.edit.isSaving}
        className="text-xs font-medium text-emerald-600 hover:text-emerald-800 disabled:opacity-50"
      >
        {controller.t("common.save", "Save")}
      </button>
      <button
        type="button"
        onClick={controller.edit.cancelEdit}
        disabled={controller.edit.isSaving}
        className="text-xs font-medium text-gray-400 hover:text-gray-600 disabled:opacity-50"
      >
        {controller.t("common.cancel", "Cancel")}
      </button>
    </div>
  );
}

function PublishedResultActions({
  result,
  controller,
}: {
  result: ExamResult;
  controller: ExamResultsController;
}) {
  return (
    <div className="flex items-center justify-end gap-2">
      <button
        type="button"
        onClick={() => controller.togglePublish(result)}
        disabled={controller.isPublishing}
        className="text-xs font-medium text-indigo-600 hover:text-indigo-800 disabled:opacity-50"
      >
        {result.publish_status === "published"
          ? controller.t("exams.withhold_result", "Withhold")
          : controller.t("exams.publish_result", "Publish")}
      </button>
      <button
        type="button"
        onClick={() => controller.edit.startEdit(result)}
        className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
        aria-label={controller.t("common.edit", "Edit")}
      >
        <Edit2 className="w-4 h-4" />
      </button>
    </div>
  );
}

function ResultModal({ controller }: { controller: ExamResultsController }) {
  const { t, form } = controller;

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <form onSubmit={form.submitForm} className="bg-white rounded-2xl shadow-xl w-full max-w-md">
        <div className="flex items-center justify-between p-5 border-b">
          <h3 className="font-bold text-lg">{t("exams.add_result", "Add Result")}</h3>
          <button
            type="button"
            onClick={form.closeModal}
            disabled={form.isCreating}
            className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer disabled:opacity-50"
            aria-label={t("common.close", "Close")}
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <ResultModalFields controller={controller} />
        <ResultModalActions controller={controller} />
      </form>
    </div>
  );
}

function ResultModalFields({ controller }: { controller: ExamResultsController }) {
  return (
    <div className="p-5 space-y-4">
      <StudentSelectField controller={controller} />
      <div className="grid grid-cols-2 gap-4">
        <MarksField controller={controller} />
        <GradeField controller={controller} />
      </div>
      <RemarksField controller={controller} />
    </div>
  );
}

function StudentSelectField({ controller }: { controller: ExamResultsController }) {
  const { t, attendees, loadingAttendees, attendeesError, retryAttendees, form } = controller;

  return (
    <div>
      <label htmlFor={FIELD_IDS.student} className="block text-xs font-medium text-gray-600 mb-1">
        {t("common.student", "Student")} *
      </label>
      {attendeesError ? (
        <AttendeeLoadError t={t} onRetry={retryAttendees} />
      ) : (
        <select
          id={FIELD_IDS.student}
          {...form.register("student_id")}
          disabled={loadingAttendees || attendees.length === 0}
          className={`w-full px-3 py-2 border rounded-xl text-sm disabled:cursor-not-allowed disabled:text-gray-400 ${
            form.errors.student_id ? "border-red-500" : "border-gray-200"
          }`}
        >
          <option value="">
            {loadingAttendees
              ? t("common.loading", "Loading...")
              : t("exams.select_attendee", "Select an attendee")}
          </option>
          {attendees.map((attendee) => (
            <option key={attendee.id} value={attendee.student_id}>
              {attendee.student_name ?? attendee.student_id}
            </option>
          ))}
        </select>
      )}
      {!(loadingAttendees || attendeesError) && attendees.length === 0 ? (
        <p className="text-xs text-amber-600 mt-1">
          {t("exams.no_attendees", "No attendees are available for this exam.")}
        </p>
      ) : null}
      {form.errors.student_id ? (
        <p className="text-xs text-red-500 mt-1">{form.errors.student_id.message}</p>
      ) : null}
    </div>
  );
}

function AttendeeLoadError({ t, onRetry }: { t: TFunction; onRetry: () => void }) {
  return (
    <div className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700">
      <div>{t("exams.attendees_load_error", "Failed to load exam attendees.")}</div>
      <button
        type="button"
        onClick={onRetry}
        className="mt-2 font-medium underline underline-offset-2"
      >
        {t("common.retry", "Retry")}
      </button>
    </div>
  );
}

function MarksField({ controller }: { controller: ExamResultsController }) {
  const { t, form, selectedExam } = controller;

  return (
    <div>
      <label htmlFor={FIELD_IDS.marks} className="block text-xs font-medium text-gray-600 mb-1">
        {t("exams.marks", "Marks")} *
      </label>
      <input
        id={FIELD_IDS.marks}
        {...form.register("marks_obtained")}
        type="number"
        min={0}
        max={selectedExam?.max_marks}
        className={`w-full px-3 py-2 border rounded-xl text-sm ${
          form.errors.marks_obtained ? "border-red-500" : "border-gray-200"
        }`}
      />
      {form.errors.marks_obtained ? (
        <p className="text-xs text-red-500 mt-1">{form.errors.marks_obtained.message}</p>
      ) : null}
    </div>
  );
}

function GradeField({ controller }: { controller: ExamResultsController }) {
  const { t, form } = controller;

  return (
    <div>
      <label htmlFor={FIELD_IDS.grade} className="block text-xs font-medium text-gray-600 mb-1">
        {t("exams.grade", "Grade")}
      </label>
      <input
        id={FIELD_IDS.grade}
        {...form.register("grade")}
        placeholder={t("exams.grade_placeholder", "A, B, C...")}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
      />
    </div>
  );
}

function RemarksField({ controller }: { controller: ExamResultsController }) {
  const { t, form } = controller;

  return (
    <div>
      <label htmlFor={FIELD_IDS.remarks} className="block text-xs font-medium text-gray-600 mb-1">
        {t("exams.remarks", "Remarks")}
      </label>
      <textarea
        id={FIELD_IDS.remarks}
        {...form.register("remarks")}
        rows={2}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none"
      />
    </div>
  );
}

function ResultModalActions({ controller }: { controller: ExamResultsController }) {
  const { t, form, loadingAttendees, attendeesError, attendees } = controller;
  const isDisabled =
    form.isCreating || loadingAttendees || attendeesError || attendees.length === 0;

  return (
    <div className="flex justify-end gap-3 p-5 border-t">
      <button
        type="button"
        onClick={form.closeModal}
        disabled={form.isCreating}
        className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer disabled:opacity-50"
      >
        {t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={isDisabled}
        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
      >
        {form.isCreating ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
        {t("common.save", "Save")}
      </button>
    </div>
  );
}
