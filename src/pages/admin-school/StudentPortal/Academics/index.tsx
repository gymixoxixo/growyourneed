import {
  Award,
  BookOpen,
  ChevronRight,
  Clock,
  FileText,
  Globe,
  GraduationCap,
  Library,
  Loader2,
  TrendingUp,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../../components/ErrorState";
import { useCourses } from "../../../../hooks/admin-school/useCourses";
import { useGrades } from "../../../../hooks/admin-school/useGrades";
import type { Course, Grade } from "../../../../types";

export default function Academics() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("Overview");
  const { data: courses, isLoading: coursesLoading, isError } = useCourses();
  const { data: grades, isLoading: gradesLoading } = useGrades();
  const [syllabusModal, setSyllabusModal] = useState<Course | null>(null);

  const renderContent = () => {
    switch (activeTab) {
      case "Programs":
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <h2 className="text-xl font-bold text-gray-900 mb-6 shrink-0">
              {t("academics.programs")}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 overflow-y-auto pb-4">
              {coursesLoading ? (
                <div className="col-span-full py-20 flex justify-center">
                  <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
                </div>
              ) : courses?.length === 0 ? (
                <div className="col-span-full py-12 text-center text-gray-500 border-2 border-dashed border-gray-100 rounded-3xl">
                  {t("academics.no_courses")}
                </div>
              ) : (
                courses?.map((course: Course, _i: number) => (
                  <div
                    key={course.id}
                    className="p-5 border border-gray-200 rounded-2xl hover:border-indigo-300 hover:shadow-md transition-all bg-white group"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                        <BookOpen className="w-5 h-5" />
                      </div>
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700 uppercase tracking-wider">
                        {course.status || "Active"}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 mb-1">
                      {course.name}
                    </h3>
                    <p className="text-sm text-gray-500 mb-4">{course.code}</p>
                    <div className="mt-4">
                      <div className="flex justify-between text-sm mb-1.5">
                        <span className="text-gray-500">Credits</span>
                        <span className="font-medium text-gray-900">
                          {course.credits} Units
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => setSyllabusModal(course)}
                      className="mt-5 w-full py-2 bg-indigo-50 text-indigo-600 rounded-xl text-sm font-medium hover:bg-indigo-100 transition-colors"
                    >
                      {t("academics.view_syllabus")}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      case "Resources":
        const resourceItems = [
          {
            title: t("academics.resource_library") || "Academic Library",
            desc:
              t("academics.resource_library_desc") ||
              "Access academic journals, books, and research databases.",
            icon: Library,
            color: "text-blue-600",
            bg: "bg-blue-50",
          },
          {
            title: t("academics.resource_materials") || "Course Materials",
            desc:
              t("academics.resource_materials_desc") ||
              "Download lecture notes, slides, and supplementary materials.",
            icon: FileText,
            color: "text-emerald-600",
            bg: "bg-emerald-50",
          },
          {
            title: t("academics.resource_online") || "Online Resources",
            desc:
              t("academics.resource_online_desc") ||
              "Access online learning platforms and digital tools.",
            icon: Globe,
            color: "text-purple-600",
            bg: "bg-purple-50",
          },
        ];
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <h2 className="text-xl font-bold text-gray-900 mb-6 shrink-0">
              {t("academics.resources")}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 overflow-y-auto pb-4">
              {resourceItems.map((resource, i) => (
                <div
                  key={i}
                  className="p-5 border border-gray-200 rounded-2xl hover:border-indigo-300 hover:shadow-md transition-all bg-white group flex flex-col"
                >
                  <div
                    className={`w-10 h-10 rounded-xl ${resource.bg} ${resource.color} flex items-center justify-center mb-4`}
                  >
                    <resource.icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-lg font-bold text-gray-900 mb-2">
                    {resource.title}
                  </h3>
                  <p className="text-sm text-gray-500 mb-4 flex-1">
                    {resource.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        );
      case "Overview":
      default:
        const avgGrade =
          (grades?.length ?? 0) > 0
            ? (
                grades!.reduce(
                  (acc: number, g: Grade) => acc + (parseFloat(g.grade) || 0),
                  0,
                ) / grades!.length
              ).toFixed(1)
            : "N/A";

        return (
          <div className="flex-1 flex flex-col min-h-0 overflow-y-auto pb-4">
            <h2 className="text-xl font-bold text-gray-900 mb-6 shrink-0">
              {t("academics.overview")}
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
              <div className="bg-linear-to-br from-indigo-500 to-purple-600 rounded-2xl p-5 text-white shadow-md">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 bg-white/20 rounded-xl">
                    <TrendingUp className="w-5 h-5 text-white" />
                  </div>
                  <span className="font-medium text-indigo-100">
                    {t("academics.grades_avg")}
                  </span>
                </div>
                <div className="text-3xl font-bold">{avgGrade}</div>
              </div>

              <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 bg-emerald-50 rounded-xl">
                    <Award className="w-5 h-5 text-emerald-600" />
                  </div>
                  <span className="font-medium text-gray-600">
                    {t("academics.credits_earned")}
                  </span>
                </div>
                <div className="text-3xl font-bold text-gray-900">
                  {courses?.reduce(
                    (acc: number, c: Course) => acc + (c.credits || 0),
                    0,
                  ) || 0}
                </div>
              </div>

              <div className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 bg-amber-50 rounded-xl">
                    <Clock className="w-5 h-5 text-amber-600" />
                  </div>
                  <span className="font-medium text-gray-600">
                    {t("academics.recent_records")}
                  </span>
                </div>
                <div className="text-3xl font-bold text-gray-900">
                  {grades?.length || 0}
                </div>
              </div>
            </div>

            <h3 className="text-lg font-bold text-gray-900 mb-4">
              {t("academics.recent_records")}
            </h3>
            <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden">
              <div className="divide-y divide-gray-100">
                {gradesLoading ? (
                  <div className="p-10 flex justify-center">
                    <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                  </div>
                ) : grades?.length === 0 ? (
                  <div className="p-10 text-center text-gray-500 italic">
                    {t("academics.no_records")}
                  </div>
                ) : (
                  grades?.map((grade: Grade) => (
                    <div
                      key={grade.id}
                      className="p-4 hover:bg-gray-50 transition-colors flex items-center justify-between group cursor-pointer"
                    >
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                          <Award className="w-5 h-5" />
                        </div>
                        <div>
                          <div className="font-medium text-gray-900">
                            Grade Posted: {grade.grade}
                          </div>
                          <div className="text-sm text-gray-500">
                            Course ID: {grade.course_id.slice(0, 8)}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="text-sm text-gray-400">
                          {new Date(grade.created_at).toLocaleDateString()}
                        </span>
                        <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-gray-500" />
                      </div>
                    </div>
                  ))
                )}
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
      {/* Inline Pill Tabs */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {[
          { key: "Overview", label: t("subnav.overview"), icon: GraduationCap },
          { key: "Programs", label: t("subnav.courses"), icon: BookOpen },
          { key: "Resources", label: t("academics.resources"), icon: Library },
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

      {/* Syllabus Modal */}
      {syllabusModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm"
          onClick={() => setSyllabusModal(null)}
        >
          <div
            className="bg-white rounded-2xl shadow-xl max-w-lg w-full mx-4 p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-gray-900">
                {t("academics.view_syllabus")}
              </h2>
              <button
                onClick={() => setSyllabusModal(null)}
                className="p-2 text-gray-400 hover:text-gray-600 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div className="p-4 bg-indigo-50 rounded-xl">
                <p className="text-xs font-semibold text-indigo-500 uppercase tracking-wider mb-1">
                  {t("common.name")}
                </p>
                <p className="text-lg font-bold text-gray-900">
                  {syllabusModal.name}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="p-4 bg-gray-50 rounded-xl">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                    Code
                  </p>
                  <p className="font-semibold text-gray-900">
                    {syllabusModal.code}
                  </p>
                </div>
                <div className="p-4 bg-gray-50 rounded-xl">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                    Credits
                  </p>
                  <p className="font-semibold text-gray-900">
                    {syllabusModal.credits} Units
                  </p>
                </div>
              </div>
              {syllabusModal.description && (
                <div className="p-4 bg-gray-50 rounded-xl">
                  <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                    {t("common.description")}
                  </p>
                  <p className="text-sm text-gray-700">
                    {syllabusModal.description}
                  </p>
                </div>
              )}
              <div className="p-4 bg-gray-50 rounded-xl">
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">
                  {t("common.status")}
                </p>
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-100">
                  {syllabusModal.status || "Active"}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}
    </motion.div>
  );
}
