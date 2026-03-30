import {
  ArrowRight,
  Award,
  Book,
  Calendar,
  CheckCircle,
  Clock,
  Download,
  ExternalLink,
  FileText,
  Loader2,
  Video,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../../components/ErrorState";
import { useAssignments } from "../../../../hooks/admin-school/useAssignments";
import { useCourses } from "../../../../hooks/admin-school/useCourses";
import { useDocuments } from "../../../../hooks/admin-school/useDocuments";
import { useGrades } from "../../../../hooks/admin-school/useGrades";
import type { Course, Grade } from "../../../../types";

export default function Courses() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("classes");
  const { data: courses, isLoading: coursesLoading, isError } = useCourses();
  const { data: grades } = useGrades();
  const { data: documents } = useDocuments();
  const { data: assignments } = useAssignments();
  const [selectedCourse, setSelectedCourse] = useState<Course | null>(null);

  const stats = useMemo(() => {
    const totalCourses = courses?.length ?? 0;
    const totalMaterials = documents?.length ?? 0;
    const totalAssignments = assignments?.length ?? 0;
    const gradeList = grades ?? [];
    const avgGrade =
      gradeList.length > 0
        ? (
            gradeList.reduce(
              (sum: number, g: Grade) => sum + (parseFloat(g.grade) || 0),
              0,
            ) / gradeList.length
          ).toFixed(1)
        : "N/A";
    return { totalCourses, totalMaterials, totalAssignments, avgGrade };
  }, [courses, documents, assignments, grades]);

  const renderContent = () => {
    switch (activeTab) {
      case "materials":
        return (
          <div className="flex-1 flex flex-col min-h-0 overflow-y-auto pb-4">
            <h2 className="text-xl font-bold text-gray-900 mb-2 shrink-0">
              Course Materials
            </h2>
            <p className="text-sm text-gray-500 mb-6 shrink-0">
              {documents?.length ?? 0} documents available
            </p>
            {documents && documents.length > 0 ? (
              <div className="space-y-3">
                {documents.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center gap-4 p-4 border border-gray-100 rounded-2xl hover:shadow-md transition-shadow"
                  >
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 text-sm truncate">
                        {doc.title}
                      </h3>
                      <div className="flex items-center gap-3 text-xs text-gray-400 mt-0.5">
                        <span className="capitalize">
                          {doc.type || "Document"}
                        </span>
                        {doc.created_at && (
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {new Date(doc.created_at).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-medium border ${doc.status === "verified" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-amber-50 text-amber-700 border-amber-200"}`}
                    >
                      {doc.status}
                    </span>
                    {doc.file_url && (
                      <a
                        href={doc.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="p-2 hover:bg-gray-100 rounded-lg"
                      >
                        <Download className="w-4 h-4 text-gray-400" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center py-16 text-center">
                <FileText className="w-16 h-16 text-gray-200 mb-4" />
                <p className="text-gray-500 text-sm">
                  No materials available yet. Check back once your instructors
                  upload resources.
                </p>
              </div>
            )}
          </div>
        );
      case "lectures":
        return (
          <div className="flex-1 flex flex-col min-h-0 overflow-y-auto pb-4">
            <h2 className="text-xl font-bold text-gray-900 mb-2 shrink-0">
              Assignments & Lectures
            </h2>
            <p className="text-sm text-gray-500 mb-6 shrink-0">
              {assignments?.length ?? 0} assignments
            </p>
            {assignments && assignments.length > 0 ? (
              <div className="space-y-3">
                {assignments.map((a) => (
                  <div
                    key={a.id}
                    className="flex items-center gap-4 p-4 border border-gray-100 rounded-2xl hover:shadow-md transition-shadow"
                  >
                    <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center shrink-0">
                      <Video className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-semibold text-gray-900 text-sm truncate">
                        {a.title}
                      </h3>
                      <div className="flex items-center gap-3 text-xs text-gray-400 mt-0.5">
                        {a.course_name && <span>{a.course_name}</span>}
                        {a.due_date && (
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            Due: {new Date(a.due_date).toLocaleDateString()}
                          </span>
                        )}
                      </div>
                      {a.description && (
                        <p className="text-xs text-gray-500 mt-1 line-clamp-1">
                          {a.description}
                        </p>
                      )}
                    </div>
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-medium border ${a.status === "closed" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-blue-50 text-blue-700 border-blue-200"}`}
                    >
                      {a.status || "active"}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center py-16 text-center">
                <Video className="w-16 h-16 text-gray-200 mb-4" />
                <p className="text-gray-500 text-sm">
                  No assignments or lectures published yet.
                </p>
              </div>
            )}
          </div>
        );
      case "classes":
      default:
        return (
          <div className="flex-1 flex flex-col min-h-0 overflow-y-auto pb-4">
            <h2 className="text-xl font-bold text-gray-900 mb-6 shrink-0">
              Current Classes
            </h2>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {coursesLoading ? (
                <div className="col-span-full py-20 flex justify-center">
                  <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
                </div>
              ) : courses?.length === 0 ? (
                <div className="col-span-full py-12 text-center text-gray-500 border-2 border-dashed border-gray-100 rounded-3xl">
                  No courses assigned to your program.
                </div>
              ) : (
                courses?.map((course: Course) => {
                  const courseGrade =
                    grades?.find((g: Grade) => g.course_id === course.id)
                      ?.grade || "N/A";
                  return (
                    <div
                      key={course.id}
                      className="border border-gray-200 rounded-2xl p-5 hover:border-indigo-300 hover:shadow-md transition-all bg-white group flex flex-col"
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <span className="inline-block px-2.5 py-1 bg-indigo-50 text-indigo-700 text-xs font-bold rounded-lg mb-2">
                            {course.code}
                          </span>
                          <h3 className="text-lg font-bold text-gray-900 leading-tight">
                            {course.name}
                          </h3>
                        </div>
                        <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-700 font-bold flex items-center justify-center shrink-0 border border-emerald-100">
                          {courseGrade}
                        </div>
                      </div>

                      <div className="text-sm text-gray-600 mb-4 flex-1">
                        <div className="flex items-center gap-2 mb-1.5">
                          <div className="w-5 flex justify-center">
                            <CheckCircle className="w-4 h-4 text-gray-400" />
                          </div>
                          Department: {course.department || "Academic"}
                        </div>
                        <div className="flex items-center gap-2 mb-1.5">
                          <div className="w-5 flex justify-center">
                            <Clock className="w-4 h-4 text-gray-400" />
                          </div>
                          Credits: {course.credits}
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-5 flex justify-center">
                            <ExternalLink className="w-4 h-4 text-gray-400" />
                          </div>
                          Course ID: {course.id.slice(0, 8)}
                        </div>
                      </div>

                      <div className="pt-4 border-t border-gray-100">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium text-indigo-600">
                            {t("student.view_details", "View Details")}
                          </span>
                          <button
                            onClick={() => setSelectedCourse(course)}
                            className="text-indigo-600 hover:text-indigo-800 p-1 rounded-full hover:bg-indigo-50 transition-colors"
                          >
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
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
      {/* Gradient Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4 shrink-0">
        <div className="bg-linear-to-br from-indigo-500 to-indigo-700 rounded-2xl p-5 text-white shadow-lg shadow-indigo-500/20 relative overflow-hidden">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <p className="text-xs font-medium text-white/70 mb-1">Courses</p>
            <p className="text-2xl font-bold">{stats.totalCourses}</p>
          </div>
          <Book className="absolute bottom-3 inset-e-3 w-8 h-8 text-white/20" />
        </div>
        <div className="bg-linear-to-br from-purple-500 to-purple-700 rounded-2xl p-5 text-white shadow-lg shadow-purple-500/20 relative overflow-hidden">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <p className="text-xs font-medium text-white/70 mb-1">Materials</p>
            <p className="text-2xl font-bold">{stats.totalMaterials}</p>
          </div>
          <FileText className="absolute bottom-3 inset-e-3 w-8 h-8 text-white/20" />
        </div>
        <div className="bg-linear-to-br from-amber-500 to-amber-700 rounded-2xl p-5 text-white shadow-lg shadow-amber-500/20 relative overflow-hidden">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <p className="text-xs font-medium text-white/70 mb-1">
              Assignments
            </p>
            <p className="text-2xl font-bold">{stats.totalAssignments}</p>
          </div>
          <Clock className="absolute bottom-3 inset-e-3 w-8 h-8 text-white/20" />
        </div>
        <div className="bg-linear-to-br from-emerald-500 to-emerald-700 rounded-2xl p-5 text-white shadow-lg shadow-emerald-500/20 relative overflow-hidden">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <p className="text-xs font-medium text-white/70 mb-1">Avg Grade</p>
            <p className="text-2xl font-bold">{stats.avgGrade}</p>
          </div>
          <Award className="absolute bottom-3 inset-e-3 w-8 h-8 text-white/20" />
        </div>
      </div>

      {/* Inline Pill Tabs */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {[
          {
            key: "classes",
            label: t("student.my_classes", "My Classes"),
            icon: Book,
          },
          {
            key: "materials",
            label: t("student.materials", "Materials"),
            icon: FileText,
          },
          {
            key: "lectures",
            label: t("student.lectures", "Lectures"),
            icon: Video,
          },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all ${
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
      <div className="flex-1 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
        {renderContent()}
      </div>

      {/* Course Detail Panel */}
      {selectedCourse && (
        <div
          className="fixed inset-0 bg-black/30 z-50 flex justify-end"
          onClick={() => setSelectedCourse(null)}
        >
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl p-6 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-gray-900">
                {t("student.course_details", "Course Details")}
              </h2>
              <button
                onClick={() => setSelectedCourse(null)}
                className="p-2 hover:bg-gray-100 rounded-xl transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <span className="inline-block px-2.5 py-1 bg-indigo-50 text-indigo-700 text-xs font-bold rounded-lg mb-2">
                  {selectedCourse.code}
                </span>
                <h3 className="text-lg font-bold text-gray-900">
                  {selectedCourse.name}
                </h3>
              </div>
              <div className="border-t border-gray-100 pt-4 space-y-3 text-sm">
                <div className="flex justify-between">
                  <span className="text-gray-500">
                    {t("student.department", "Department")}
                  </span>
                  <span className="font-medium">
                    {selectedCourse.department || "Academic"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">
                    {t("student.credits", "Credits")}
                  </span>
                  <span className="font-medium">{selectedCourse.credits}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-500">
                    {t("credentials.status", "Status")}
                  </span>
                  <span className="font-medium">
                    {selectedCourse.status || "Active"}
                  </span>
                </div>
                {(() => {
                  const g = grades?.find(
                    (g: Grade) => g.course_id === selectedCourse.id,
                  );
                  return g ? (
                    <div className="flex justify-between">
                      <span className="text-gray-500">
                        {t("student.grade", "Grade")}
                      </span>
                      <span className="font-bold text-emerald-600">
                        {g.grade}
                      </span>
                    </div>
                  ) : null;
                })()}
              </div>
              <div className="border-t border-gray-100 pt-4">
                <p className="text-gray-500 text-xs">
                  {t("student.course_id", "Course ID")}: {selectedCourse.id}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
