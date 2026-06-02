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
import { useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import * as z from "zod";
import ErrorState from "../../../components/ErrorState";
import {
  useCreateExamResult,
  useExamResults,
  useExams,
  usePublishExamResult,
  useUpdateExamResult,
  useWithholdExamResult,
  type Exam,
  type ExamResult,
} from "../../../hooks/admin-school/useExams";

const resultFormSchema = z.object({
  student_id: z.string().min(1, "Student ID is required"),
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

  const filtered = (results ?? []).filter(
    (r: ExamResult) =>
      !search ||
      r.student_id.toLowerCase().includes(search.toLowerCase()) ||
      r.grade?.toLowerCase().includes(search.toLowerCase()),
  );

  const selectedExam: Exam | undefined = (exams ?? []).find(
    (e) => e.id === selectedExamId,
  );

  const onSubmit = async (formData: ResultFormValues) => {
    try {
      await createResult.mutateAsync({
        student_id: formData.student_id,
        marks_obtained: formData.marks_obtained,
        grade: formData.grade || undefined,
        remarks: formData.remarks || undefined,
      });
      toast.success(t("exams.result_added"));
      setShowModal(false);
      reset();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : t("exams.result_add_error"),
      );
    }
  };

  if (loadingExams)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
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
          {t("exams.exam_results")}
        </h2>
        {selectedExamId && (
          <button
            onClick={() => {
              reset();
              setShowModal(true);
            }}
            className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" /> {t("exams.add_result")}
          </button>
        )}
      </div>

      <div className="flex gap-3 mb-6 shrink-0">
        <select
          value={selectedExamId}
          onChange={(e) => setSelectedExamId(e.target.value)}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm flex-1 cursor-pointer"
        >
          <option value="">{t("exams.select_exam")}</option>
          {(exams ?? []).map((exam) => (
            <option key={exam.id} value={exam.id}>
              {exam.title} – {new Date(exam.date).toLocaleDateString()}
            </option>
          ))}
        </select>
        {selectedExamId && (
          <div className="relative flex-1">
            <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder={t("exams.search_results")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        )}
      </div>

      {!selectedExamId ? (
        <div className="flex-1 flex items-center justify-center text-gray-400">
          <div className="text-center">
            <Award className="w-12 h-12 mx-auto mb-3 opacity-50" />
            <p>{t("exams.select_exam_prompt")}</p>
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
              {selectedExam.title} · Max: {selectedExam.max_marks} · Pass:{" "}
              {selectedExam.passing_marks}
            </div>
          )}
          <table className="w-full text-start">
            <thead className="bg-gray-50/50 sticky top-0">
              <tr>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("exams.student_id")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("exams.marks")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("exams.grade")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("credentials.status")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                  {t("exams.remarks")}
                </th>
                <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b text-end">
                  {t("common.actions")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.map((r) => {
                const marksObtained = r.marks_obtained ?? 0;
                const passed =
                  selectedExam &&
                  r.marks_obtained !== null &&
                    marksObtained >= selectedExam.passing_marks;
                return (
                  <tr key={r.id} className="hover:bg-gray-50/50">
                    <td className="py-3 px-6 text-sm font-medium text-gray-900">
                      {r.student_id.slice(0, 8)}...
                    </td>
                    <td className="py-3 px-6 text-sm font-semibold">
                      {r.marks_obtained ?? "-"}
                      {selectedExam && ` / ${selectedExam.max_marks}`}
                    </td>
                    <td className="py-3 px-6">
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-medium ${passed ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700"}`}
                      >
                        {r.grade ||
                          (passed ? t("exams.pass") : t("exams.fail"))}
                      </span>
                    </td>
                    <td className="py-3 px-6 text-sm text-gray-500 capitalize">
                      <div>{r.status}</div>
                      <div className="text-[11px] font-semibold text-gray-400">
                        {r.publish_status}
                      </div>
                    </td>
                    <td className="py-3 px-6 text-sm text-gray-400">
                      {r.remarks || "–"}
                    </td>
                    <td className="py-3 px-6 text-end">
                      {editingId === r.id ? (
                        <div className="flex items-center justify-end gap-2">
                          <input
                            value={editMarks}
                            onChange={(e) => setEditMarks(e.target.value)}
                            className="w-16 px-2 py-1 border rounded-lg text-sm"
                            placeholder={t("exams.marks")}
                          />
                          <input
                            value={editGrade}
                            onChange={(e) => setEditGrade(e.target.value)}
                            className="w-16 px-2 py-1 border rounded-lg text-sm"
                            placeholder={t("exams.grade")}
                          />
                          <button
                            onClick={() => {
                              updateResult.mutate(
                                {
                                  id: r.id,
                                  marks_obtained: Number(editMarks),
                                  grade: editGrade || undefined,
                                  remarks: editRemarks || undefined,
                                },
                                {
                                  onSuccess: () => {
                                    setEditingId(null);
                                    toast.success(t("exams.result_updated"));
                                  },
                                  onError: () =>
                                    toast.error(t("exams.result_update_error")),
                                },
                              );
                            }}
                            className="text-xs font-medium text-emerald-600 hover:text-emerald-800"
                          >
                            {t("common.save")}
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="text-xs font-medium text-gray-400 hover:text-gray-600"
                          >
                            {t("common.cancel")}
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => {
                              if (r.publish_status === "published") {
                                withholdResult.mutate(
                                  { id: r.id, examId: selectedExamId },
                                  {
                                    onSuccess: () =>
                                      toast.success(
                                        t("exams.result_withheld", "Result withheld"),
                                      ),
                                    onError: () =>
                                      toast.error(
                                        t(
                                          "exams.result_withhold_error",
                                          "Failed to withhold result",
                                        ),
                                      ),
                                  },
                                );
                              } else {
                                publishResult.mutate(
                                  { id: r.id, examId: selectedExamId },
                                  {
                                    onSuccess: () =>
                                      toast.success(
                                        t("exams.result_published", "Result published"),
                                      ),
                                    onError: () =>
                                      toast.error(
                                        t(
                                          "exams.result_publish_error",
                                          "Failed to publish result",
                                        ),
                                      ),
                                  },
                                );
                              }
                            }}
                            disabled={
                              publishResult.isPending ||
                              withholdResult.isPending
                            }
                            className="text-xs font-medium text-indigo-600 hover:text-indigo-800 disabled:opacity-50"
                          >
                            {r.publish_status === "published"
                              ? t("exams.withhold_result", "Withhold")
                              : t("exams.publish_result", "Publish")}
                          </button>
                          <button
                            onClick={() => {
                              setEditingId(r.id);
                              setEditMarks(r.marks_obtained?.toString() ?? "");
                              setEditGrade(r.grade || "");
                              setEditRemarks(r.remarks || "");
                            }}
                            className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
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
                    {t("exams.no_results")}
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
              <h3 className="font-bold text-lg">{t("exams.add_result")}</h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("exams.student_id")} *
                </label>
                <input
                  {...register("student_id")}
                  className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.student_id ? "border-red-500" : "border-gray-200"}`}
                />
                {errors.student_id && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.student_id.message}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("exams.marks")} *
                  </label>
                  <input
                    {...register("marks_obtained")}
                    type="number"
                    className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.marks_obtained ? "border-red-500" : "border-gray-200"}`}
                  />
                  {errors.marks_obtained && (
                    <p className="text-xs text-red-500 mt-1">
                      {errors.marks_obtained.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("exams.grade")}
                  </label>
                  <input
                    {...register("grade")}
                    placeholder="A, B, C..."
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("exams.remarks")}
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
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer"
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={createResult.isPending}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {t("common.save")}
              </button>
            </div>
          </form>
        </div>
      )}
    </motion.div>
  );
}
