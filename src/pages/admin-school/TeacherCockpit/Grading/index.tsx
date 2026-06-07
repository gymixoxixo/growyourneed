import {
  Award,
  BarChart,
  CheckCircle,
  ClipboardList,
  Download,
  FileText,
  Loader2,
  MoreVertical,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { useCourses } from "../../../../hooks/admin-school/useCourses";
import {
  useDeleteGrade,
  useFinalizeGrade,
  useGrades,
  useGradeSummary,
  usePublishGrade,
  useReopenGrade,
} from "../../../../hooks/admin-school/useGrades";
import { exportToCSV } from "../../../../lib/export-csv";
import type { Course, Grade, GradePublishStatus } from "../../../../types";
import GradeEditorModal from "./GradeEditorModal";

type GradingTab = "Pending" | "Completed" | "Reports";

const gradePoint: Record<string, number> = {
  "A+": 4.0,
  A: 4.0,
  "A-": 3.7,
  "B+": 3.3,
  B: 3.0,
  "B-": 2.7,
  "C+": 2.3,
  C: 2.0,
  "C-": 1.7,
  "D+": 1.3,
  D: 1.0,
  F: 0.0,
};

const gradeOrder = [
  "A+",
  "A",
  "A-",
  "B+",
  "B",
  "B-",
  "C+",
  "C",
  "C-",
  "D+",
  "D",
  "F",
];

const gradeColors: Record<string, string> = {
  "A+": "bg-emerald-500",
  A: "bg-emerald-400",
  "A-": "bg-emerald-300",
  "B+": "bg-blue-500",
  B: "bg-blue-400",
  "B-": "bg-blue-300",
  "C+": "bg-amber-500",
  C: "bg-amber-400",
  "C-": "bg-amber-300",
  "D+": "bg-orange-400",
  D: "bg-orange-300",
  F: "bg-red-500",
};

const tabs: Array<{
  key: GradingTab;
  icon: LucideIcon;
  labelKey: string;
  fallback: string;
}> = [
  {
    key: "Pending",
    icon: ClipboardList,
    labelKey: "teacher.pending_grading",
    fallback: "Pending",
  },
  {
    key: "Completed",
    icon: CheckCircle,
    labelKey: "teacher.completed_grading",
    fallback: "Completed",
  },
  {
    key: "Reports",
    icon: BarChart,
    labelKey: "teacher.grade_reports",
    fallback: "Reports",
  },
];

function normalizedGrade(grade: Grade) {
  return grade.grade.trim().toUpperCase();
}

function gradeStatusLabel(status: GradePublishStatus) {
  if (status === "finalized") return "Finalized";
  if (status === "published") return "Published";
  return "Draft";
}

function courseLabel(grade: Grade, courseMap: Record<string, Course>) {
  const course = courseMap[grade.course_id];
  if (course?.code && course?.name) return `${course.name} (${course.code})`;
  return course?.name || grade.course_name || grade.course_id.slice(0, 8);
}

function studentLabel(grade: Grade) {
  return grade.student_name || grade.student_id.slice(0, 8);
}

export default function Grading() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<GradingTab>("Pending");
  const [gradeSearch, setGradeSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editGrade, setEditGrade] = useState<Grade | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Grade | null>(null);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  const draftGrades = useGrades({ publish_status: "draft" });
  const publishedGrades = useGrades({ publish_status: "published" });
  const finalizedGrades = useGrades({ publish_status: "finalized" });
  const allGrades = useGrades();
  const gradeSummary = useGradeSummary();
  const { data: courses } = useCourses();
  const publishGrade = usePublishGrade();
  const finalizeGrade = useFinalizeGrade();
  const reopenGrade = useReopenGrade();
  const deleteGrade = useDeleteGrade();

  const courseMap = useMemo(() => {
    const map: Record<string, Course> = {};
    courses?.forEach((course) => {
      map[course.id] = course;
    });
    return map;
  }, [courses]);

  const completedGrades = useMemo(
    () => [...(publishedGrades.data ?? []), ...(finalizedGrades.data ?? [])],
    [finalizedGrades.data, publishedGrades.data],
  );

  const visibleGrades = activeTab === "Pending" ? draftGrades.data ?? [] : completedGrades;
  const filteredGrades = useMemo(() => {
    if (!gradeSearch.trim()) return visibleGrades;
    const query = gradeSearch.trim().toLowerCase();
    return visibleGrades.filter((grade) => {
      return (
        studentLabel(grade).toLowerCase().includes(query) ||
        grade.grade.toLowerCase().includes(query) ||
        courseLabel(grade, courseMap).toLowerCase().includes(query)
      );
    });
  }, [courseMap, gradeSearch, visibleGrades]);

  const courseStats = useMemo(() => {
    const rows = allGrades.data ?? [];
    if (rows.length === 0) return [];
    const grouped: Record<string, Grade[]> = {};
    rows.forEach((grade) => {
      grouped[grade.course_id] = [...(grouped[grade.course_id] ?? []), grade];
    });

    return Object.entries(grouped).map(([courseId, courseGrades]) => {
      const distribution: Record<string, number> = {};
      gradeOrder.forEach((grade) => {
        distribution[grade] = 0;
      });
      let totalPoints = 0;
      let countWithGpa = 0;
      courseGrades.forEach((grade) => {
        const normalized = normalizedGrade(grade);
        if (distribution[normalized] !== undefined) distribution[normalized]++;
        if (gradePoint[normalized] !== undefined) {
          totalPoints += gradePoint[normalized];
          countWithGpa++;
        }
      });

      return {
        courseId,
        courseName:
          courseMap[courseId]?.name ||
          courseGrades[0]?.course_name ||
          courseId.slice(0, 8),
        courseCode: courseMap[courseId]?.code || "N/A",
        total: courseGrades.length,
        avgGpa:
          countWithGpa > 0 ? (totalPoints / countWithGpa).toFixed(2) : "N/A",
        distribution,
        maxCount: Math.max(...Object.values(distribution), 1),
      };
    });
  }, [allGrades.data, courseMap]);

  const overallGpa = useMemo(() => {
    const rows = allGrades.data ?? [];
    if (rows.length === 0) return "N/A";
    let total = 0;
    let count = 0;
    rows.forEach((grade) => {
      const point = gradePoint[normalizedGrade(grade)];
      if (point !== undefined) {
        total += point;
        count++;
      }
    });
    return count > 0 ? (total / count).toFixed(2) : "N/A";
  }, [allGrades.data]);

  const isError =
    draftGrades.isError ||
    publishedGrades.isError ||
    finalizedGrades.isError ||
    allGrades.isError ||
    gradeSummary.isError;

  const activeQueryLoading =
    activeTab === "Pending"
      ? draftGrades.isLoading
      : publishedGrades.isLoading || finalizedGrades.isLoading;

  const openCreate = () => {
    setEditGrade(null);
    setShowModal(true);
  };

  const openEdit = (grade: Grade) => {
    setEditGrade(grade);
    setOpenDropdownId(null);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditGrade(null);
  };

  const runStatusAction = (
    action: "publish" | "finalize" | "reopen",
    grade: Grade,
  ) => {
    const mutation =
      action === "publish"
        ? publishGrade
        : action === "finalize"
          ? finalizeGrade
          : reopenGrade;
    mutation.mutate(grade.id, {
      onSuccess: () => {
        toast.success(t("teacher.grade_updated", "Grade updated"));
        setOpenDropdownId(null);
      },
      onError: () =>
        toast.error(t("teacher.grade_save_failed", "Failed to save grade")),
    });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    deleteGrade.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success(t("teacher.grade_deleted", "Grade deleted"));
        setDeleteTarget(null);
      },
      onError: () =>
        toast.error(t("teacher.grade_delete_failed", "Failed to delete grade")),
    });
  };

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <div className="flex items-center gap-2 shrink-0 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {t(tab.labelKey, tab.fallback)}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden flex-1">
        {activeTab === "Reports" ? (
          <div className="flex-1 flex flex-col min-h-0 overflow-y-auto pb-4">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-500" />
                {t("teacher.grade_reports", "Grade Reports")}
              </h2>
              <button
                onClick={() =>
                  exportToCSV(allGrades.data ?? [], "grade-reports.csv", [
                    { key: "student_id", label: t("teacher.id_number") },
                    { key: "course_id", label: t("common.course", "Course") },
                    { key: "grade", label: t("subnav.grades", "Grade") },
                    { key: "score", label: t("teacher.score", "Score") },
                    {
                      key: "publish_status",
                      label: t("teacher.publish_status", "Publish Status"),
                    },
                  ])
                }
                disabled={allGrades.isLoading || (allGrades.data ?? []).length === 0}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors disabled:opacity-50"
              >
                <Download className="w-4 h-4" />
                {t("subnav.export", "Export")}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6 shrink-0">
              <div className="p-4 bg-indigo-50 rounded-2xl">
                <div className="flex items-center gap-2 mb-1">
                  <BarChart className="w-4 h-4 text-indigo-600" />
                  <span className="text-xs font-medium text-indigo-600">
                    {t("teacher.overall_gpa", "Overall GPA")}
                  </span>
                </div>
                <p className="text-2xl font-bold text-indigo-900">
                  {overallGpa}
                </p>
              </div>
              <div className="p-4 bg-emerald-50 rounded-2xl">
                <div className="flex items-center gap-2 mb-1">
                  <Award className="w-4 h-4 text-emerald-600" />
                  <span className="text-xs font-medium text-emerald-600">
                    {t("teacher.total_grades", "Total Grades")}
                  </span>
                </div>
                <p className="text-2xl font-bold text-emerald-900">
                  {allGrades.data?.length ?? 0}
                </p>
              </div>
              <div className="p-4 bg-slate-50 rounded-2xl">
                <div className="flex items-center gap-2 mb-1">
                  <ShieldCheck className="w-4 h-4 text-slate-600" />
                  <span className="text-xs font-medium text-slate-600">
                    {t("teacher.finalized", "Finalized")}
                  </span>
                </div>
                <p className="text-2xl font-bold text-slate-900">
                  {finalizedGrades.data?.length ?? 0}
                </p>
              </div>
            </div>

            {allGrades.isLoading || gradeSummary.isLoading ? (
              <div className="py-20 flex justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
              </div>
            ) : courseStats.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 border border-dashed rounded-3xl text-gray-400">
                <BarChart className="w-12 h-12 mb-4 opacity-20" />
                <p>{t("teacher.no_grade_reports", "No grade data to report.")}</p>
              </div>
            ) : (
              <div className="space-y-6">
                {courseStats.map((course) => (
                  <div
                    key={course.courseId}
                    className="border border-gray-100 rounded-2xl p-5"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-lg">
                          {course.courseCode}
                        </span>
                        <h3 className="font-bold text-gray-900 mt-1">
                          {course.courseName}
                        </h3>
                      </div>
                      <div className="text-end">
                        <p className="text-xs text-gray-500">
                          {course.total} {t("subnav.grades", "Grades")}
                        </p>
                        <p className="text-lg font-bold text-indigo-700">
                          {t("teacher.gpa", "GPA")} {course.avgGpa}
                        </p>
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      {gradeOrder.map((grade) => {
                        const count = course.distribution[grade];
                        const pct =
                          course.maxCount > 0 ? (count / course.maxCount) * 100 : 0;
                        return (
                          <div key={grade} className="flex items-center gap-3">
                            <span className="text-xs font-medium text-gray-600 w-7 text-end">
                              {grade}
                            </span>
                            <div className="flex-1 bg-gray-100 rounded-full h-4 overflow-hidden">
                              {pct > 0 && (
                                <div
                                  className={`h-full rounded-full transition-all ${gradeColors[grade] || "bg-gray-400"}`}
                                  style={{ width: `${pct}%` }}
                                />
                              )}
                            </div>
                            <span className="text-xs text-gray-500 w-6 text-end">
                              {count}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}

                <div className="border border-gray-100 rounded-2xl p-5">
                  <h3 className="font-bold text-gray-900 mb-4">
                    {t("teacher.student_weighted_summaries", "Student Weighted Summaries")}
                  </h3>
                  {(gradeSummary.data ?? []).length === 0 ? (
                    <p className="text-sm text-gray-500">
                      {t("teacher.no_weighted_summaries", "No published grades are available for weighted summaries.")}
                    </p>
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      {(gradeSummary.data ?? []).map((summary) => (
                        <div
                          key={summary.student_id}
                          className="rounded-xl border border-gray-100 p-4"
                        >
                          <p className="font-semibold text-gray-900">
                            {summary.student_name || summary.student_id.slice(0, 8)}
                          </p>
                          <p className="mt-1 text-sm text-gray-500">
                            {t("teacher.percentage", "Percentage")}:{" "}
                            <span className="font-semibold text-gray-900">
                              {summary.percentage ?? "N/A"}
                            </span>{" "}
                            {t("teacher.gpa", "GPA")}:{" "}
                            <span className="font-semibold text-gray-900">
                              {summary.gpa ?? "N/A"}
                            </span>
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between gap-4 mb-6 shrink-0">
              <div>
                <h2 className="text-xl font-bold text-gray-900">
                  {activeTab === "Pending"
                    ? t("teacher.pending_grading", "Pending Grading")
                    : t("teacher.completed_grading", "Completed Grading")}
                </h2>
                <p className="mt-1 text-sm text-gray-500">
                  {activeTab === "Pending"
                    ? t("teacher.pending_grades_subtitle", "Draft grades waiting to be published.")
                    : t("teacher.completed_grades_subtitle", "Published and finalized grades.")}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="relative hidden sm:block">
                  <Search className="w-4 h-4 text-gray-400 absolute inset-s-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder={t("common.search", "Search")}
                    value={gradeSearch}
                    onChange={(event) => setGradeSearch(event.target.value)}
                    className="ps-9 pe-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 w-64"
                  />
                </div>
                <button
                  onClick={openCreate}
                  className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  {t("teacher.create_grade", "Create Grade")}
                </button>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
              <table className="w-full text-start border-collapse">
                <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
                  <tr>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      {t("teacher.student_name", "Student")}
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      {t("common.course", "Course")}
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      {t("subnav.grades", "Grade")}
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      {t("credentials.status", "Status")}
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 text-end">
                      {t("admissions.actions", "Actions")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {activeQueryLoading ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-500" />
                      </td>
                    </tr>
                  ) : filteredGrades.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-12 text-center text-gray-500 italic"
                      >
                        {activeTab === "Pending"
                          ? t("teacher.no_pending_grading", "No pending grading")
                          : t("academics.no_records", "No records")}
                      </td>
                    </tr>
                  ) : (
                    filteredGrades.map((grade) => (
                      <tr
                        key={grade.id}
                        className="hover:bg-gray-50/50 transition-colors group"
                      >
                        <td className="py-4 px-6 font-medium text-gray-900">
                          {studentLabel(grade)}
                        </td>
                        <td className="py-4 px-6 text-sm text-gray-500">
                          {courseLabel(grade, courseMap)}
                        </td>
                        <td className="py-4 px-6">
                          <div className="font-semibold text-emerald-700">
                            {grade.grade}
                          </div>
                          <div className="text-xs text-gray-500">
                            {t("teacher.score", "Score")}:{" "}
                            {grade.score ?? "N/A"}
                          </div>
                        </td>
                        <td className="py-4 px-6">
                          <span className="inline-flex rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">
                            {t(
                              `teacher.grade_status_${grade.publish_status}`,
                              gradeStatusLabel(grade.publish_status),
                            )}
                          </span>
                        </td>
                        <td className="py-4 px-6 text-end">
                          <div className="relative inline-flex">
                            <button
                              onClick={() =>
                                setOpenDropdownId(
                                  openDropdownId === grade.id ? null : grade.id,
                                )
                              }
                              className="p-1.5 text-gray-400 hover:text-indigo-600 rounded-lg transition-colors"
                              aria-label={t("common.actions", "Actions")}
                            >
                              <MoreVertical className="w-4 h-4" />
                            </button>
                            {openDropdownId === grade.id && (
                              <>
                                <div
                                  className="fixed inset-0 z-20"
                                  onClick={() => setOpenDropdownId(null)}
                                />
                                <div className="absolute inset-e-0 top-full mt-1 z-30 bg-white border border-gray-200 rounded-xl shadow-lg py-1 w-48">
                                  <button
                                    onClick={() => openEdit(grade)}
                                    className="w-full text-start px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                  >
                                    <Pencil className="w-4 h-4" />
                                    {t("common.edit", "Edit")}
                                  </button>
                                  {grade.publish_status === "draft" && (
                                    <button
                                      onClick={() => runStatusAction("publish", grade)}
                                      disabled={publishGrade.isPending}
                                      className="w-full text-start px-4 py-2 text-sm text-indigo-700 hover:bg-indigo-50 flex items-center gap-2 disabled:opacity-50"
                                    >
                                      <Send className="w-4 h-4" />
                                      {t("teacher.publish", "Publish")}
                                    </button>
                                  )}
                                  {grade.publish_status === "published" && (
                                    <button
                                      onClick={() => runStatusAction("finalize", grade)}
                                      disabled={finalizeGrade.isPending}
                                      className="w-full text-start px-4 py-2 text-sm text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 disabled:opacity-50"
                                    >
                                      <ShieldCheck className="w-4 h-4" />
                                      {t("teacher.finalize", "Finalize")}
                                    </button>
                                  )}
                                  {grade.publish_status === "finalized" && (
                                    <button
                                      onClick={() => runStatusAction("reopen", grade)}
                                      disabled={reopenGrade.isPending}
                                      className="w-full text-start px-4 py-2 text-sm text-amber-700 hover:bg-amber-50 flex items-center gap-2 disabled:opacity-50"
                                    >
                                      <RotateCcw className="w-4 h-4" />
                                      {t("teacher.reopen", "Reopen")}
                                    </button>
                                  )}
                                  <button
                                    onClick={() => {
                                      setDeleteTarget(grade);
                                      setOpenDropdownId(null);
                                    }}
                                    className="w-full text-start px-4 py-2 text-sm text-rose-700 hover:bg-rose-50 flex items-center gap-2 border-t border-gray-100"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                    {t("common.delete", "Delete")}
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <GradeEditorModal
        isOpen={showModal}
        onClose={closeModal}
        grade={editGrade}
      />
      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("teacher.delete_grade", "Delete Grade")}
        message={t(
          "teacher.delete_grade_message",
          "This will permanently remove this grade record.",
        )}
        confirmLabel={t("common.delete", "Delete")}
        loading={deleteGrade.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
