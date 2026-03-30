import {
  Award,
  BarChart,
  CheckCircle,
  ChevronRight,
  ClipboardList,
  Download,
  FileText,
  Filter,
  Loader2,
  Search,
  Trash2,
  TrendingUp,
  Users,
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
  useGrades,
  useUpdateGrade,
} from "../../../../hooks/admin-school/useGrades";
import { exportToCSV } from "../../../../lib/export-csv";
import type { Course, Grade } from "../../../../types";

const GRADE_POINT: Record<string, number> = {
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
const GRADE_ORDER = [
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
const GRADE_COLORS: Record<string, string> = {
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

export default function Grading() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("Pending");
  const [pendingFilter, setPendingFilter] = useState(false);
  const { data: grades, isLoading, isError } = useGrades();
  const { data: courses } = useCourses();
  const updateGrade = useUpdateGrade();
  const deleteGrade = useDeleteGrade();
  const [editingGradeId, setEditingGradeId] = useState<string | null>(null);
  const [editGradeValue, setEditGradeValue] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [gradeSearch, setGradeSearch] = useState("");

  const courseMap = useMemo(() => {
    const map: Record<string, Course> = {};
    courses?.forEach((c) => {
      map[c.id] = c;
    });
    return map;
  }, [courses]);

  const courseStats = useMemo(() => {
    if (!grades || grades.length === 0) return [];
    const grouped: Record<string, Grade[]> = {};
    grades.forEach((g) => {
      if (!grouped[g.course_id]) grouped[g.course_id] = [];
      grouped[g.course_id].push(g);
    });
    return Object.entries(grouped).map(([courseId, courseGrades]) => {
      const distribution: Record<string, number> = {};
      GRADE_ORDER.forEach((g) => {
        distribution[g] = 0;
      });
      let totalPoints = 0;
      let countWithGPA = 0;
      courseGrades.forEach((g) => {
        const normalized = g.grade.trim().toUpperCase();
        if (distribution[normalized] !== undefined) distribution[normalized]++;
        if (GRADE_POINT[normalized] !== undefined) {
          totalPoints += GRADE_POINT[normalized];
          countWithGPA++;
        }
      });
      const avgGPA =
        countWithGPA > 0 ? (totalPoints / countWithGPA).toFixed(2) : "N/A";
      const maxCount = Math.max(...Object.values(distribution), 1);
      return {
        courseId,
        courseName: courseMap[courseId]?.name || courseId.slice(0, 8),
        courseCode: courseMap[courseId]?.code || "—",
        total: courseGrades.length,
        avgGPA,
        distribution,
        maxCount,
      };
    });
  }, [grades, courseMap]);

  const overallGPA = useMemo(() => {
    if (!grades || grades.length === 0) return "N/A";
    let total = 0,
      count = 0;
    grades.forEach((g) => {
      const p = GRADE_POINT[g.grade.trim().toUpperCase()];
      if (p !== undefined) {
        total += p;
        count++;
      }
    });
    return count > 0 ? (total / count).toFixed(2) : "N/A";
  }, [grades]);

  const renderContent = () => {
    switch (activeTab) {
      case "Completed":
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h2 className="text-xl font-bold text-gray-900">
                {t("teacher.completed_grading")}
              </h2>
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute inset-s-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder={t("common.search")}
                  value={gradeSearch}
                  onChange={(e) => setGradeSearch(e.target.value)}
                  className="ps-9 pe-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 w-64"
                />
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
              <table className="w-full text-start border-collapse">
                <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
                  <tr>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      {t("teacher.id_number")}
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      Course
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      {t("subnav.grades")}
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 text-end">
                      {t("admissions.actions")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {isLoading ? (
                    <tr>
                      <td colSpan={4} className="py-12 text-center">
                        <Loader2 className="w-6 h-6 animate-spin mx-auto text-indigo-500" />
                      </td>
                    </tr>
                  ) : grades?.length === 0 ? (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-12 text-center text-gray-500 italic"
                      >
                        {t("academics.no_records")}
                      </td>
                    </tr>
                  ) : (
                    grades
                      ?.filter((g: Grade) => {
                        if (!gradeSearch.trim()) return true;
                        const q = gradeSearch.toLowerCase();
                        return (
                          g.student_id.toLowerCase().includes(q) ||
                          g.grade.toLowerCase().includes(q) ||
                          (courseMap[g.course_id]?.code || "")
                            .toLowerCase()
                            .includes(q)
                        );
                      })
                      .map((item: Grade) => (
                        <tr
                          key={item.id}
                          className="hover:bg-gray-50/50 transition-colors group"
                        >
                          <td className="py-4 px-6 font-medium text-gray-900">
                            {item.student_id.slice(0, 8)}
                          </td>
                          <td className="py-4 px-6 text-sm text-gray-500">
                            {courseMap[item.course_id]?.code ||
                              item.course_id.slice(0, 8)}
                          </td>
                          <td className="py-4 px-6 font-medium text-emerald-600">
                            {item.grade}
                          </td>
                          <td className="py-4 px-6 text-end">
                            {editingGradeId === item.id ? (
                              <div className="flex items-center justify-end gap-2">
                                <input
                                  type="text"
                                  value={editGradeValue}
                                  onChange={(e) =>
                                    setEditGradeValue(e.target.value)
                                  }
                                  onKeyDown={(e) => {
                                    if (
                                      e.key === "Enter" &&
                                      editGradeValue.trim()
                                    ) {
                                      updateGrade.mutate({
                                        id: item.id,
                                        grade: editGradeValue,
                                      });
                                      setEditingGradeId(null);
                                    }
                                    if (e.key === "Escape")
                                      setEditingGradeId(null);
                                  }}
                                  autoFocus
                                  className="w-20 px-2 py-1 border border-indigo-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                />
                                <button
                                  onClick={() => {
                                    if (editGradeValue.trim()) {
                                      updateGrade.mutate(
                                        { id: item.id, grade: editGradeValue },
                                        {
                                          onSuccess: () =>
                                            toast.success("Grade updated"),
                                          onError: () =>
                                            toast.error(
                                              "Failed to update grade",
                                            ),
                                        },
                                      );
                                    }
                                    setEditingGradeId(null);
                                  }}
                                  className="text-xs font-medium text-emerald-600 hover:text-emerald-800"
                                >
                                  {t("common.save")}
                                </button>
                                <button
                                  onClick={() => setEditingGradeId(null)}
                                  className="text-xs font-medium text-gray-400 hover:text-gray-600"
                                >
                                  {t("common.cancel")}
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => {
                                    setEditingGradeId(item.id);
                                    setEditGradeValue(item.grade);
                                  }}
                                  className="text-sm font-medium text-indigo-600 hover:text-indigo-800"
                                >
                                  {t("teacher.edit_grade")}
                                </button>
                                <button
                                  onClick={() => setDeleteTarget(item.id)}
                                  className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      case "Reports":
        return (
          <div className="flex-1 flex flex-col min-h-0 overflow-y-auto pb-4">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <FileText className="w-5 h-5 text-indigo-500" />{" "}
                {t("teacher.grade_reports")}
              </h2>
              <button
                onClick={() =>
                  exportToCSV(grades || [], "grade-reports.csv", [
                    { key: "student_id", label: "Student ID" },
                    { key: "course_id", label: "Course ID" },
                    { key: "grade", label: "Grade" },
                  ])
                }
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors"
              >
                <Download className="w-4 h-4" />
                {t("subnav.export")}
              </button>
            </div>

            {/* Summary stats */}
            <div className="grid grid-cols-3 gap-4 mb-6 shrink-0">
              <div className="p-4 bg-indigo-50 rounded-2xl">
                <div className="flex items-center gap-2 mb-1">
                  <TrendingUp className="w-4 h-4 text-indigo-600" />
                  <span className="text-xs font-medium text-indigo-600">
                    Overall GPA
                  </span>
                </div>
                <p className="text-2xl font-bold text-indigo-900">
                  {overallGPA}
                </p>
              </div>
              <div className="p-4 bg-emerald-50 rounded-2xl">
                <div className="flex items-center gap-2 mb-1">
                  <Users className="w-4 h-4 text-emerald-600" />
                  <span className="text-xs font-medium text-emerald-600">
                    Total Grades
                  </span>
                </div>
                <p className="text-2xl font-bold text-emerald-900">
                  {grades?.length || 0}
                </p>
              </div>
              <div className="p-4 bg-purple-50 rounded-2xl">
                <div className="flex items-center gap-2 mb-1">
                  <Award className="w-4 h-4 text-purple-600" />
                  <span className="text-xs font-medium text-purple-600">
                    Courses
                  </span>
                </div>
                <p className="text-2xl font-bold text-purple-900">
                  {courseStats.length}
                </p>
              </div>
            </div>

            {isLoading ? (
              <div className="py-20 flex justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
              </div>
            ) : courseStats.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-48 border border-dashed rounded-3xl text-gray-400">
                <BarChart className="w-12 h-12 mb-4 opacity-20" />
                <p>No grade data to generate reports.</p>
              </div>
            ) : (
              <div className="space-y-6">
                {courseStats.map((cs) => (
                  <div
                    key={cs.courseId}
                    className="border border-gray-100 rounded-2xl p-5"
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <span className="text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-lg">
                          {cs.courseCode}
                        </span>
                        <h3 className="font-bold text-gray-900 mt-1 flex items-center gap-1">
                          {cs.courseName}{" "}
                          <ChevronRight className="w-4 h-4 text-gray-300" />
                        </h3>
                      </div>
                      <div className="text-end">
                        <p className="text-xs text-gray-500">
                          {cs.total} students
                        </p>
                        <p className="text-lg font-bold text-indigo-700">
                          GPA {cs.avgGPA}
                        </p>
                      </div>
                    </div>
                    {/* Grade distribution bars */}
                    <div className="space-y-1.5">
                      {GRADE_ORDER.map((g) => {
                        const count = cs.distribution[g];
                        const pct =
                          cs.maxCount > 0 ? (count / cs.maxCount) * 100 : 0;
                        return (
                          <div key={g} className="flex items-center gap-3">
                            <span className="text-xs font-medium text-gray-600 w-7 text-end">
                              {g}
                            </span>
                            <div className="flex-1 bg-gray-100 rounded-full h-4 overflow-hidden">
                              {pct > 0 && (
                                <div
                                  className={`h-full rounded-full transition-all ${GRADE_COLORS[g] || "bg-gray-400"}`}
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
              </div>
            )}
          </div>
        );
      case "Pending":
      default:
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h2 className="text-xl font-bold text-gray-900">
                {t("teacher.pending_grading")}
              </h2>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setPendingFilter((prev) => !prev)}
                  className={`flex items-center gap-2 px-3 py-2 border rounded-xl text-sm font-medium transition-colors ${pendingFilter ? "border-indigo-300 bg-indigo-50 text-indigo-700" : "border-gray-200 text-gray-700 hover:bg-gray-50"}`}
                >
                  <Filter className="w-4 h-4" />
                  {pendingFilter
                    ? t("subnav.filter") + " ✓"
                    : t("subnav.filter")}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 overflow-y-auto pb-4">
              <div className="col-span-full py-20 text-center text-gray-500 italic bg-gray-50 rounded-3xl">
                {t("teacher.no_pending_grading")}
              </div>
            </div>
          </div>
        );
    }
  };

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      {/* Pill Tabs */}
      <div className="flex items-center gap-2 shrink-0 overflow-x-auto">
        {(
          [
            { key: "Pending", icon: ClipboardList, label: "Pending" },
            { key: "Completed", icon: CheckCircle, label: "Completed" },
            { key: "Reports", icon: BarChart, label: "Reports" },
          ] as const
        ).map((tab) => (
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
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Card */}
      <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden flex-1">
        {renderContent()}
      </div>

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Grade"
        message="Are you sure you want to delete this grade record? This action cannot be undone."
        onConfirm={() => {
          if (deleteTarget)
            deleteGrade.mutate(deleteTarget, {
              onSuccess: () => {
                setDeleteTarget(null);
                toast.success("Grade deleted");
              },
              onError: () => toast.error("Failed to delete"),
            });
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
