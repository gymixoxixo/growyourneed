import { zodResolver } from "@hookform/resolvers/zod";
import {
  Award,
  CheckCircle,
  Edit2,
  Loader2,
  Plus,
  Search,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import * as z from "zod";
import ErrorState from "../../../components/ErrorState";
import {
  useCreateExamResult,
  useExamAttendees,
  useExamResults,
  useExams,
  usePublishExamResult,
  useUpdateExamResult,
  useWithholdExamResult,
  type Exam,
  type ExamResult,
  type UpdateExamResultPayload,
} from "../../../hooks/admin-school/useExams";

const resultFormSchema = z.object({
  student_id: z.string().uuid("Select a student"),
  marks_obtained: z.coerce.number().min(0, "Marks must be >= 0"),
  grade: z.string().default(""),
  remarks: z.string().default(""),
});

type ResultFormValues = z.infer<typeof resultFormSchema>;

export default function ExamResults() {
  const { t } = useTranslation();
  const { data: exams, isLoading: loadingExams, isError } = useExams();
  const [selectedExamId, setSelectedExamId] = useState("");
  const { data: results, isLoading: loadingResults } =
    useExamResults(selectedExamId);
  const {
    data: attendees,
    isLoading: loadingAttendees,
    isError: attendeesError,
    refetch: refetchAttendees,
  } = useExamAttendees(selectedExamId);
  const createResult = useCreateExamResult(selectedExamId);
  const updateResult = useUpdateExamResult();
  const publishResult = usePublishExamResult();
  const withholdResult = useWithholdExamResult();
  const [showModal, setShowModal] = useState(false);
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editMarks, setEditMarks] = useState("");
  const [editGrade, setEditGrade] = useState("");
  const [editRemarks, setEditRemarks] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ResultFormValues>({
    resolver: zodResolver(resultFormSchema),
    defaultValues: {
      student_id: "",
      marks_obtained: 0,
      grade: "",
      remarks: "",
    },
  });

  const selectedExam: Exam | undefined = (exams ?? []).find(
    (exam) => exam.id === selectedExamId,
  );

  const attendeeNameByStudentId = useMemo(() => {
    return new Map(
      (attendees ?? []).map((attendee) => [
        attendee.student_id,
        attendee.student_name ?? attendee.student_id,
      ]),
    );
  }, [attendees]);

  const filtered = (results ?? []).filter((result: ExamResult) => {
    const query = search.trim().toLowerCase();
    if (!query) return true;
    return (
      (result.student_name ?? "").toLowerCase().includes(query) ||
      result.student_id.toLowerCase().includes(query) ||
      (result.grade ?? "").toLowerCase().includes(query)
    );
  });

  const onSubmit = async (formData: ResultFormValues) => {
    try {
      await createResult.mutateAsync({
        student_id: formData.student_id,
        marks_obtained: formData.marks_obtained,
        ...(formData.grade.trim()
          ? { grade: formData.grade.trim() }
          : {}),
        ...(formData.remarks.trim()
          ? { remarks: formData.remarks.trim() }
          : {}),
      });
      toast.success(t("exams.result_added", "Result added"));
      setShowModal(false);
      reset();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("exams.result_add_error", "Failed to add result"),
      );
    }
  };

  const saveInlineEdit = (result: ExamResult) => {
    const payload: UpdateExamResultPayload = { id: result.id };
    if (editMarks.trim()) {
      const marks = Number(editMarks);
      if (!Number.isFinite(marks) || marks < 0) {
        toast.error(t("exams.invalid_marks", "Enter valid marks"));
        return;
      }
      payload.marks_obtained = marks;
    }
    payload.grade = editGrade.trim();
    payload.remarks = editRemarks.trim();

    updateResult.mutate(payload, {
      onSuccess: () => {
        setEditingId(null);
        toast.success(t("exams.result_updated", "Result updated"));
      },
      onError: (error) =>
        toast.error(
          error instanceof Error
            ? error.message
            : t("exams.result_update_error", "Failed to update result"),
        ),
    });
  };

  if (loadingExams) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-6"
    >
      <div className="flex items-center justify-between mb-6 shrink-0">
        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <CheckCircle className="w-5 h-5 text-emerald-500" />{" "}
          {t("exams.exam_results", "Exam Results")}
        </h2>
        {selectedExamId && (
          <button
            onClick={() => {
              reset();
              setShowModal(true);
            }}
            disabled={loadingAttendees || attendeesError}
            className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <Plus className="w-4 h-4" /> {t("exams.add_result", "Add Result")}
          </button>
        )}
      </div>

      <div className="flex gap-3 mb-6 shrink-0">
        <select
          value={selectedExamId}
          onChange={(event) => setSelectedExamId(event.target.value)}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm flex-1 cursor-pointer"
        >
          <option value="">{t("exams.select_exam", "Select exam")}</option>
          {(exams ?? []).map((exam) => (
            <option key={exam.id} value={exam.id}>
              {exam.title} - {new Date(exam.date).toLocaleDateString()}
            </option>
          ))}
        </select>
        {selectedExamId && (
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
        )}
      </div>

      {!selectedExamId ? (
        <div className="flex-1 flex items-center justify-center text-gray-400">
          <div className="text-center">
            <Award className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>{t("exams.select_exam_prompt", "Select an exam to continue")}</p>
          </div>
        </div>
      ) : loadingResults ? (
        <div className="flex-1 flex items-center justify-center">
          <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-auto bg-white border border-gray-100 rounded-2xl shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
          {selectedExam && (
            <div className="bg-indigo-50 px-6 py-3 text-sm text-indigo-700 font-medium border-b border-indigo-100">
              {selectedExam.title} - {t("exams.max_marks_short", "Max")}:{" "}
              {selectedExam.max_marks} - {t("exams.pass_marks_short", "Pass")}:{" "}
              {selectedExam.passing_marks}
            </div>
          )}
          <table className="w-full text-start">
            <thead className="bg-gray-50/50 sticky top-0">
              <tr>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("common.student", "Student")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("exams.marks", "Marks")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("exams.grade", "Grade")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("credentials.status", "Status")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("exams.remarks", "Remarks")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b text-end">
                  {t("common.actions", "Actions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((result) => {
                const marksObtained = result.marks_obtained ?? 0;
                const passed =
                  selectedExam &&
                  result.marks_obtained !== null &&
                  marksObtained >= selectedExam.passing_marks;
                const isEditing = editingId === result.id;
                return (
                  <tr key={result.id} className="hover:bg-gray-50/50">
                    <td className="py-3 px-6 text-sm font-medium text-gray-900">
                      {result.student_name ??
                        attendeeNameByStudentId.get(result.student_id) ??
                        result.student_id}
                    </td>
                    <td className="py-3 px-6 text-sm font-semibold">
                      {isEditing ? (
                        <input
                          value={editMarks}
                          onChange={(event) => setEditMarks(event.target.value)}
                          className="w-24 px-2 py-1 border rounded-lg text-sm"
                          placeholder={t("exams.marks", "Marks")}
                        />
                      ) : (
                        <>
                          {result.marks_obtained ?? "-"}
                          {selectedExam && ` / ${selectedExam.max_marks}`}
                        </>
                      )}
                    </td>
                    <td className="py-3 px-6">
                      {isEditing ? (
                        <input
                          value={editGrade}
                          onChange={(event) => setEditGrade(event.target.value)}
                          className="w-20 px-2 py-1 border rounded-lg text-sm"
                          placeholder={t("exams.grade", "Grade")}
                        />
                      ) : (
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                            passed
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-red-50 text-red-700"
                          }`}
                        >
                          {result.grade ||
                            (passed
                              ? t("exams.pass", "Pass")
                              : t("exams.fail", "Fail"))}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-6 text-sm text-gray-500 capitalize">
                      <div>{result.status}</div>
                      <div className="text-[11px] font-semibold text-gray-400">
                        {result.publish_status}
                      </div>
                    </td>
                    <td className="py-3 px-6 text-sm text-gray-400">
                      {isEditing ? (
                        <input
                          value={editRemarks}
                          onChange={(event) =>
                            setEditRemarks(event.target.value)
                          }
                          className="w-40 px-2 py-1 border rounded-lg text-sm"
                          placeholder={t("exams.remarks", "Remarks")}
                        />
                      ) : (
                        result.remarks || "-"
                      )}
                    </td>
                    <td className="py-3 px-6 text-end">
                      {isEditing ? (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => saveInlineEdit(result)}
                            disabled={updateResult.isPending}
                            className="text-xs font-medium text-emerald-600 hover:text-emerald-800 disabled:opacity-50"
                          >
                            {t("common.save", "Save")}
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            disabled={updateResult.isPending}
                            className="text-xs font-medium text-gray-400 hover:text-gray-600 disabled:opacity-50"
                          >
                            {t("common.cancel", "Cancel")}
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => {
                              const mutation =
                                result.publish_status === "published"
                                  ? withholdResult
                                  : publishResult;
                              mutation.mutate(
                                { id: result.id, examId: selectedExamId },
                                {
                                  onSuccess: () =>
                                    toast.success(
                                      result.publish_status === "published"
                                        ? t(
                                            "exams.result_withheld",
                                            "Result withheld",
                                          )
                                        : t(
                                            "exams.result_published",
                                            "Result published",
                                          ),
                                    ),
                                  onError: (error) =>
                                    toast.error(
                                      error instanceof Error
                                        ? error.message
                                        : t(
                                            "exams.result_publish_error",
                                            "Failed to change publish status",
                                          ),
                                    ),
                                },
                              );
                            }}
                            disabled={
                              publishResult.isPending ||
                              withholdResult.isPending
                            }
                            className="text-xs font-medium text-indigo-600 hover:text-indigo-800 disabled:opacity-50"
                          >
                            {result.publish_status === "published"
                              ? t("exams.withhold_result", "Withhold")
                              : t("exams.publish_result", "Publish")}
                          </button>
                          <button
                            onClick={() => {
                              setEditingId(result.id);
                              setEditMarks(
                                result.marks_obtained?.toString() ?? "",
                              );
                              setEditGrade(result.grade ?? "");
                              setEditRemarks(result.remarks ?? "");
                            }}
                            className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                            aria-label={t("common.edit", "Edit")}
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    {t("exams.no_results", "No results")}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="bg-white rounded-2xl shadow-xl w-full max-w-md"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {t("exams.add_result", "Add Result")}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                disabled={createResult.isPending}
                className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer disabled:opacity-50"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("common.student", "Student")} *
                </label>
                {attendeesError ? (
                  <div className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700">
                    <div>
                      {t(
                        "exams.attendees_load_error",
                        "Failed to load exam attendees.",
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => void refetchAttendees()}
                      className="mt-2 font-medium underline underline-offset-2"
                    >
                      {t("common.retry", "Retry")}
                    </button>
                  </div>
                ) : (
                  <select
                    {...register("student_id")}
                    disabled={loadingAttendees || (attendees ?? []).length === 0}
                    className={`w-full px-3 py-2 border rounded-xl text-sm disabled:cursor-not-allowed disabled:text-gray-400 ${
                      errors.student_id ? "border-red-500" : "border-gray-200"
                    }`}
                  >
                    <option value="">
                      {loadingAttendees
                        ? t("common.loading", "Loading...")
                        : t("exams.select_attendee", "Select an attendee")}
                    </option>
                    {(attendees ?? []).map((attendee) => (
                      <option key={attendee.id} value={attendee.student_id}>
                        {attendee.student_name ?? attendee.student_id}
                      </option>
                    ))}
                  </select>
                )}
                {!loadingAttendees &&
                  !attendeesError &&
                  (attendees ?? []).length === 0 && (
                    <p className="text-xs text-amber-600 mt-1">
                      {t(
                        "exams.no_attendees",
                        "No attendees are available for this exam.",
                      )}
                    </p>
                  )}
                {errors.student_id && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.student_id.message}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("exams.marks", "Marks")} *
                  </label>
                  <input
                    {...register("marks_obtained")}
                    type="number"
                    min={0}
                    max={selectedExam?.max_marks}
                    className={`w-full px-3 py-2 border rounded-xl text-sm ${
                      errors.marks_obtained
                        ? "border-red-500"
                        : "border-gray-200"
                    }`}
                  />
                  {errors.marks_obtained && (
                    <p className="text-xs text-red-500 mt-1">
                      {errors.marks_obtained.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("exams.grade", "Grade")}
                  </label>
                  <input
                    {...register("grade")}
                    placeholder={t("exams.grade_placeholder", "A, B, C...")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("exams.remarks", "Remarks")}
                </label>
                <textarea
                  {...register("remarks")}
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                disabled={createResult.isPending}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={
                  createResult.isPending ||
                  loadingAttendees ||
                  attendeesError ||
                  (attendees ?? []).length === 0
                }
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {createResult.isPending && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                {t("common.save", "Save")}
              </button>
            </div>
          </form>
        </div>
      )}
    </motion.div>
  );
}
