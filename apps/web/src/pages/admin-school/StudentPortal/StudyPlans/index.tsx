import {
  BarChart3,
  BookOpen,
  Brain,
  Calendar,
  CheckCircle2,
  Clock,
  Filter,
  Loader2,
  Pause,
  Play,
  Plus,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type { AdminStudyPlanStatus } from "../../../../../shared/admin-student-growth";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import { useStudentOptions } from "../../../../hooks/admin-school/useStudents";
import {
  useCreateStudyPlan,
  useDeleteStudyPlan,
  useGenerateStudyPlan,
  useStudyPlans,
  useUpdateStudyPlanProgress,
} from "../../../../hooks/admin-school/useStudyPlans";
import type {
  CreateStudyPlanPayload,
  GenerateStudyPlanPayload,
  Student,
  StudyPlan,
} from "../../../../types";
import { StudentSelector } from "../StudentSelector";

const statusColors: Record<AdminStudyPlanStatus, string> = {
  active: "bg-blue-100 text-blue-700",
  completed: "bg-emerald-100 text-emerald-700",
  paused: "bg-amber-100 text-amber-700",
  archived: "bg-gray-100 text-gray-700",
};

const statusIcons: Record<AdminStudyPlanStatus, React.ReactNode> = {
  active: <Play className="w-3.5 h-3.5" />,
  completed: <CheckCircle2 className="w-3.5 h-3.5" />,
  paused: <Pause className="w-3.5 h-3.5" />,
  archived: <Clock className="w-3.5 h-3.5" />,
};

type PlanTab = "all" | "active" | "completed" | "generate";

function optionalText(value: string | undefined): string | undefined {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : undefined;
}

export default function StudyPlansPage() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<PlanTab>("all");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const { data: plans, isLoading, isError, refetch } = useStudyPlans();
  const {
    data: students,
    isLoading: isStudentsLoading,
    isError: isStudentsError,
    refetch: refetchStudents,
  } = useStudentOptions();
  const studentOptions = students ?? [];

  const filtered = (plans ?? []).filter((p: StudyPlan) => {
    if (activeTab === "active" && p.status !== "active") return false;
    if (activeTab === "completed" && p.status !== "completed") return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return p.title.toLowerCase().includes(q) || p.description?.toLowerCase().includes(q);
    }
    return true;
  });

  const stats = useMemo(
    () => ({
      total: plans?.length ?? 0,
      active: plans?.filter((p: StudyPlan) => p.status === "active").length ?? 0,
      completed: plans?.filter((p: StudyPlan) => p.status === "completed").length ?? 0,
      avgProgress: plans?.length
        ? Math.round(
            plans.reduce((sum: number, p: StudyPlan) => sum + (p.progress ?? 0), 0) / plans.length,
          )
        : 0,
    }),
    [plans],
  );

  const getStudentName = (studentId: string) => {
    const student = studentOptions.find((s) => s.id === studentId);
    return student ? student.name : studentId.slice(0, 8);
  };

  const summaryItems = [
    {
      key: "total",
      label: t("studyplans.total", "Total Plans"),
      value: stats.total,
      icon: BookOpen,
      surfaceClassName: "border-indigo-100/80",
      iconContainerClassName:
        "from-indigo-100 via-white to-indigo-50 shadow-[0_10px_24px_-18px_rgba(79,70,229,0.55)]",
      iconClassName: "text-indigo-600",
    },
    {
      key: "active",
      label: t("studyplans.active", "Active"),
      value: stats.active,
      icon: Play,
      surfaceClassName: "border-blue-100/80",
      iconContainerClassName:
        "from-blue-100 via-white to-blue-50 shadow-[0_10px_24px_-18px_rgba(59,130,246,0.5)]",
      iconClassName: "text-blue-600",
    },
    {
      key: "completed",
      label: t("studyplans.completed", "Done"),
      value: stats.completed,
      icon: CheckCircle2,
      surfaceClassName: "border-emerald-100/80",
      iconContainerClassName:
        "from-emerald-100 via-white to-emerald-50 shadow-[0_10px_24px_-18px_rgba(16,185,129,0.55)]",
      iconClassName: "text-emerald-600",
    },
    {
      key: "progress",
      label: t("studyplans.avg_progress", "Avg Progress"),
      value: `${stats.avgProgress}%`,
      icon: BarChart3,
      surfaceClassName: "border-purple-100/80",
      iconContainerClassName:
        "from-purple-100 via-white to-purple-50 shadow-[0_10px_24px_-18px_rgba(147,51,234,0.5)]",
      iconClassName: "text-purple-600",
    },
  ];

  const retryStudyPlans = () => {
    refetch().catch(() => {
      toast.error(t("studyplans.reload_failed", "Unable to reload study plans"));
    });
  };

  const retryStudents = () => {
    refetchStudents().catch(() => {
      toast.error(t("studyplans.students_reload_failed", "Unable to reload students"));
    });
  };

  if (isError) return <ErrorState onRetry={retryStudyPlans} />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <SummaryChipStrip
        items={summaryItems}
        leading={[
          {
            key: "all" as const,
            label: t("studyplans.all", "All Plans"),
            icon: BookOpen,
          },
          {
            key: "active" as const,
            label: t("studyplans.active", "Active"),
            icon: Play,
          },
          {
            key: "completed" as const,
            label: t("studyplans.completed", "Completed"),
            icon: CheckCircle2,
          },
          {
            key: "generate" as const,
            label: t("studyplans.ai_gen", "AI Generate"),
            icon: Sparkles,
          },
        ].map((tab) => (
          <button
            type="button"
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition-all ${
              activeTab === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      />

      {/* Content Card */}
      <div className="flex-1 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0">
        {/* Header */}
        <div className="flex items-center justify-between mb-6 shrink-0">
          <div>
            <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2">
              {t("studyplans.title", "AI Study Plans")}
            </h1>
            <p className="text-gray-500 text-sm md:text-base">
              {t("studyplans.subtitle", "Personalized learning paths powered by AI")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
          >
            <Plus className="w-4 h-4" />
            {t("studyplans.create", "Create Plan")}
          </button>
        </div>

        {/* AI Generate View */}
        {activeTab === "generate" ? (
          <AIGenerateView
            students={studentOptions}
            isStudentsLoading={isStudentsLoading}
            isStudentsError={isStudentsError}
            onRetryStudents={retryStudents}
          />
        ) : (
          <>
            {/* Search */}
            <div className="flex flex-wrap items-center gap-3 mb-4 shrink-0">
              <div className="relative flex-1 min-w-50 max-w-sm">
                <Filter className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder={t("studyplans.search", "Search plans...")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full ps-10 pe-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>
            </div>

            {/* Plans List */}
            <div className="flex-1 min-h-0 overflow-y-auto">
              {isLoading ? (
                <div className="flex items-center justify-center h-40">
                  <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-40 text-gray-400">
                  <BookOpen className="w-10 h-10 mb-2" />
                  <p className="text-sm">{t("studyplans.no_plans", "No study plans found")}</p>
                </div>
              ) : (
                <div className="space-y-4 pb-4">
                  {filtered.map((plan: StudyPlan) => (
                    <StudyPlanCard key={plan.id} plan={plan} getStudentName={getStudentName} />
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {showCreateModal && (
        <CreatePlanModal
          students={studentOptions}
          isStudentsLoading={isStudentsLoading}
          isStudentsError={isStudentsError}
          onRetryStudents={retryStudents}
          onClose={() => setShowCreateModal(false)}
        />
      )}
    </motion.div>
  );
}

function StudyPlanCard({
  plan,
  getStudentName,
}: {
  plan: StudyPlan;
  getStudentName: (id: string) => string;
}) {
  const { t } = useTranslation();
  const updateProgress = useUpdateStudyPlanProgress();
  const deletePlan = useDeleteStudyPlan();
  const [editProgress, setEditProgress] = useState(false);
  const [newProgress, setNewProgress] = useState(plan.progress ?? 0);

  const schedule = plan.schedule_json
    ? (() => {
        try {
          return JSON.parse(plan.schedule_json);
        } catch {
          return null;
        }
      })()
    : null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-6 border border-gray-200 rounded-2xl hover:border-indigo-300 hover:shadow-md transition-all bg-white"
    >
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-xl bg-linear-to-br from-indigo-500 to-purple-600 text-white flex items-center justify-center shadow-md shrink-0">
            <Brain className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-gray-900">{plan.title}</h3>
            <p className="text-sm text-gray-500">{getStudentName(plan.student_id)}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${statusColors[plan.status]}`}
          >
            {statusIcons[plan.status]}
            {plan.status}
          </span>
        </div>
      </div>

      {plan.description && (
        <p className="text-sm text-gray-600 mb-4 line-clamp-2">{plan.description}</p>
      )}

      {/* Progress */}
      <div className="mb-4">
        <div className="flex items-center justify-between text-sm mb-2">
          <span className="text-gray-500">{t("studyplans.progress", "Progress")}</span>
          <div className="flex items-center gap-2">
            <span className="font-bold text-gray-900">{plan.progress ?? 0}%</span>
            {!editProgress && plan.status !== "completed" && (
              <button
                type="button"
                onClick={() => setEditProgress(true)}
                className="text-indigo-500 hover:text-indigo-700 text-xs font-medium"
              >
                {t("common.edit", "Edit")}
              </button>
            )}
          </div>
        </div>
        <div className="h-3 bg-gray-100 rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${plan.progress ?? 0}%` }}
            transition={{ duration: 0.8, ease: "easeOut" }}
            className={`h-full rounded-full ${
              (plan.progress ?? 0) >= 80
                ? "bg-emerald-500"
                : (plan.progress ?? 0) >= 50
                  ? "bg-indigo-500"
                  : "bg-amber-500"
            }`}
          />
        </div>
        {editProgress && (
          <div className="flex items-center gap-2 mt-2">
            <input
              type="range"
              min="0"
              max="100"
              value={newProgress}
              onChange={(e) => setNewProgress(Number(e.target.value))}
              aria-label={t("studyplans.progress", "Progress")}
              className="flex-1 accent-indigo-600"
            />
            <span className="text-sm font-bold w-10 text-end">{newProgress}%</span>
            <button
              type="button"
              onClick={() => {
                updateProgress.mutate(
                  { id: plan.id, progress: newProgress },
                  {
                    onSuccess: () => {
                      toast.success(
                        t("studyplans.progress_updated", {
                          defaultValue: "Progress updated",
                        }),
                      );
                      setEditProgress(false);
                    },
                  },
                );
              }}
              disabled={updateProgress.isPending}
              className="px-3 py-1 bg-indigo-600 text-white rounded-lg text-xs font-medium hover:bg-indigo-700"
            >
              {updateProgress.isPending ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                t("common.save", "Save")
              )}
            </button>
            <button
              type="button"
              onClick={() => setEditProgress(false)}
              className="px-3 py-1 bg-gray-100 text-gray-600 rounded-lg text-xs font-medium hover:bg-gray-200"
            >
              {t("common.cancel", "Cancel")}
            </button>
          </div>
        )}
      </div>

      {/* AI Feedback */}
      {plan.ai_feedback && (
        <div className="bg-linear-to-r from-indigo-50 to-purple-50 rounded-xl p-4 mb-4 border border-indigo-100">
          <div className="flex items-center gap-2 mb-2">
            <Sparkles className="w-4 h-4 text-indigo-600" />
            <span className="text-xs font-bold text-indigo-700 uppercase tracking-wider">
              {t("studyplans.ai_feedback", "AI Feedback")}
            </span>
          </div>
          <p className="text-sm text-indigo-800">{plan.ai_feedback}</p>
        </div>
      )}

      {/* Schedule Preview */}
      {schedule && Array.isArray(schedule) && schedule.length > 0 && (
        <div className="bg-gray-50 rounded-xl p-4 mb-4">
          <div className="flex items-center gap-2 mb-3">
            <Calendar className="w-4 h-4 text-gray-500" />
            <span className="text-xs font-bold text-gray-500 uppercase tracking-wider">
              {t("studyplans.schedule", "Schedule")}
            </span>
          </div>
          <div className="space-y-2">
            {schedule.slice(0, 3).map((week: { week: number; focus: string; tasks: string[] }) => (
              <div key={`${week.week}-${week.focus}`} className="flex items-start gap-3">
                <div className="w-6 h-6 rounded-full bg-indigo-100 text-indigo-700 text-xs font-bold flex items-center justify-center shrink-0">
                  {week.week}
                </div>
                <div>
                  <div className="text-sm font-medium text-gray-900">{week.focus}</div>
                  {week.tasks && (
                    <div className="text-xs text-gray-500 mt-0.5">{week.tasks.join(", ")}</div>
                  )}
                </div>
              </div>
            ))}
            {schedule.length > 3 && (
              <div className="text-xs text-indigo-600 font-medium">
                +{schedule.length - 3} more weeks
              </div>
            )}
          </div>
        </div>
      )}

      {/* Date range + Actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4 text-xs text-gray-400">
          {plan.start_date && (
            <span className="flex items-center gap-1">
              <Calendar className="w-3 h-3" />
              {new Date(plan.start_date).toLocaleDateString()} -{" "}
              {plan.end_date
                ? new Date(plan.end_date).toLocaleDateString()
                : t("studyplans.ongoing", "Ongoing")}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() =>
            deletePlan.mutate(plan.id, {
              onSuccess: () => toast.success(t("studyplans.deleted", "Plan deleted")),
            })
          }
          disabled={deletePlan.isPending}
          aria-label={t("studyplans.delete_plan", "Delete study plan")}
          className="px-3 py-1.5 bg-red-50 text-red-500 rounded-lg text-xs font-medium hover:bg-red-100 transition-colors"
        >
          <X className="w-3 h-3" />
        </button>
      </div>
    </motion.div>
  );
}

type StudentBackedFormProps = {
  students: Student[];
  isStudentsLoading: boolean;
  isStudentsError: boolean;
  onRetryStudents: () => void;
};

function AIGenerateView({
  students,
  isStudentsLoading,
  isStudentsError,
  onRetryStudents,
}: StudentBackedFormProps) {
  const { t } = useTranslation();
  const generatePlan = useGenerateStudyPlan();
  const [form, setForm] = useState<GenerateStudyPlanPayload>({
    student_id: "",
    subject: "",
    goals: "",
    duration_weeks: 4,
  });

  const handleGenerate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.student_id.trim()) {
      toast.error(t("studyplans.student_required", "Student is required"));
      return;
    }
    if (!form.subject.trim()) {
      toast.error(t("studyplans.subject_required", "Subject is required"));
      return;
    }
    if (!form.goals.trim()) {
      toast.error(t("studyplans.goals_required", "Goals are required"));
      return;
    }

    const payload: GenerateStudyPlanPayload = {
      student_id: form.student_id,
      subject: form.subject.trim(),
      goals: form.goals.trim(),
      duration_weeks: form.duration_weeks,
    };

    generatePlan.mutate(payload, {
      onSuccess: () =>
        toast.success(t("studyplans.generated", "Study plan generated successfully!")),
    });
  };

  const inputCls =
    "w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all";

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 overflow-y-auto"
    >
      {/* AI Hero */}
      <div className="bg-linear-to-br from-indigo-500 via-purple-500 to-pink-500 rounded-2xl p-8 mb-8 text-white">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-xl bg-white/20 flex items-center justify-center backdrop-blur-sm">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-xl font-bold">
              {t("studyplans.ai_title", "AI-Powered Study Plan Generator")}
            </h2>
            <p className="text-sm text-white/80">
              {t(
                "studyplans.ai_description",
                "Our AI analyzes student grades and skills to create personalized learning paths",
              )}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4 mt-6">
          {[
            {
              icon: <Target className="w-5 h-5" />,
              label: t("studyplans.ai_feature1", "Personalized Goals"),
            },
            {
              icon: <Calendar className="w-5 h-5" />,
              label: t("studyplans.ai_feature2", "Weekly Schedule"),
            },
            {
              icon: <Brain className="w-5 h-5" />,
              label: t("studyplans.ai_feature3", "AI Feedback"),
            },
          ].map((feature) => (
            <div
              key={feature.label}
              className="flex items-center gap-2 bg-white/10 rounded-xl p-3 backdrop-blur-sm"
            >
              {feature.icon}
              <span className="text-sm font-medium">{feature.label}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Generate Form */}
      <form onSubmit={handleGenerate} className="max-w-xl mx-auto space-y-5">
        <StudentSelector
          value={form.student_id}
          students={students}
          isLoading={isStudentsLoading}
          isError={isStudentsError}
          label={t("studyplans.student", "Student")}
          inputClassName={inputCls}
          required
          onChange={(studentId) => setForm((prev) => ({ ...prev, student_id: studentId }))}
          onRetry={onRetryStudents}
        />
        <div>
          <label
            htmlFor="ai-study-plan-subject"
            className="block text-xs font-semibold text-gray-600 mb-1.5"
          >
            Subject *
          </label>
          <input
            id="ai-study-plan-subject"
            type="text"
            value={form.subject}
            onChange={(e) => setForm((prev) => ({ ...prev, subject: e.target.value }))}
            className={inputCls}
            required
            placeholder="e.g. Mathematics, Physics, English"
          />
        </div>
        <div>
          <label
            htmlFor="ai-study-plan-goals"
            className="block text-xs font-semibold text-gray-600 mb-1.5"
          >
            Goals
          </label>
          <textarea
            id="ai-study-plan-goals"
            value={form.goals}
            onChange={(e) => setForm((prev) => ({ ...prev, goals: e.target.value }))}
            rows={3}
            className={inputCls}
            placeholder="What should the student achieve?"
          />
        </div>
        <div>
          <label
            htmlFor="ai-study-plan-duration"
            className="block text-xs font-semibold text-gray-600 mb-1.5"
          >
            Duration: {form.duration_weeks} weeks
          </label>
          <input
            id="ai-study-plan-duration"
            type="range"
            min="1"
            max="16"
            value={form.duration_weeks}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                duration_weeks: Number(e.target.value),
              }))
            }
            className="w-full accent-indigo-600"
          />
          <div className="flex justify-between text-xs text-gray-400 mt-1">
            <span>1 week</span>
            <span>16 weeks</span>
          </div>
        </div>
        <button
          type="submit"
          disabled={generatePlan.isPending}
          className="w-full py-3 rounded-xl text-sm font-medium text-white bg-linear-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg"
        >
          {generatePlan.isPending ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              {t("studyplans.generating", "Generating...")}
            </>
          ) : (
            <>
              <Sparkles className="w-4 h-4" />
              {t("studyplans.generate", "Generate Study Plan")}
            </>
          )}
        </button>
      </form>
    </motion.div>
  );
}

function CreatePlanModal({
  students,
  isStudentsLoading,
  isStudentsError,
  onRetryStudents,
  onClose,
}: StudentBackedFormProps & { onClose: () => void }) {
  const { t } = useTranslation();
  const createPlan = useCreateStudyPlan();
  const titleRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<CreateStudyPlanPayload>({
    student_id: "",
    title: "",
    description: "",
    goals: "",
    start_date: "",
    end_date: "",
  });

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.student_id.trim()) {
      toast.error(t("studyplans.student_required", "Student is required"));
      return;
    }
    if (!form.title.trim()) {
      toast.error(t("studyplans.title_required", "Title is required"));
      return;
    }
    if (!form.goals.trim()) {
      toast.error(t("studyplans.goals_required", "Goals are required"));
      return;
    }
    if (!form.start_date.trim()) {
      toast.error(t("studyplans.start_date_required", "Start date is required"));
      return;
    }

    const payload: CreateStudyPlanPayload = {
      student_id: form.student_id,
      title: form.title.trim(),
      description: optionalText(form.description),
      goals: form.goals.trim(),
      start_date: form.start_date,
      end_date: optionalText(form.end_date),
    };

    createPlan.mutate(payload, {
      onSuccess: () => {
        toast.success(t("studyplans.created", "Study plan created"));
        onClose();
      },
    });
  };

  const inputCls =
    "w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent focus:bg-white transition-all";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <button
        type="button"
        aria-label={t("common.close", "Close")}
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default"
      />
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden"
      >
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <BookOpen className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-gray-900">
              {t("studyplans.create_plan", "Create Study Plan")}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close", "Close")}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form
          id="create-study-plan-form"
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto"
        >
          <div className="px-6 py-5 space-y-5">
            <StudentSelector
              value={form.student_id}
              students={students}
              isLoading={isStudentsLoading}
              isError={isStudentsError}
              label={t("studyplans.student", "Student")}
              inputClassName={inputCls}
              required
              onChange={(studentId) => setForm((prev) => ({ ...prev, student_id: studentId }))}
              onRetry={onRetryStudents}
            />
            <div>
              <label
                htmlFor="study-plan-title"
                className="block text-xs font-semibold text-gray-600 mb-1.5"
              >
                Title *
              </label>
              <input
                id="study-plan-title"
                ref={titleRef}
                type="text"
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                className={inputCls}
                required
                placeholder="e.g. Math Improvement Plan Q1"
              />
            </div>
            <div>
              <label
                htmlFor="study-plan-description"
                className="block text-xs font-semibold text-gray-600 mb-1.5"
              >
                Description
              </label>
              <textarea
                id="study-plan-description"
                value={form.description ?? ""}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                rows={3}
                className={inputCls}
                placeholder="Describe the plan objectives"
              />
            </div>
            <div>
              <label
                htmlFor="study-plan-goals"
                className="block text-xs font-semibold text-gray-600 mb-1.5"
              >
                Goals
              </label>
              <textarea
                id="study-plan-goals"
                value={form.goals ?? ""}
                onChange={(e) => setForm((prev) => ({ ...prev, goals: e.target.value }))}
                rows={2}
                className={inputCls}
                placeholder="Target outcomes for the student"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="study-plan-start-date"
                  className="block text-xs font-semibold text-gray-600 mb-1.5"
                >
                  Start Date
                </label>
                <input
                  id="study-plan-start-date"
                  type="date"
                  value={form.start_date ?? ""}
                  onChange={(e) => setForm((prev) => ({ ...prev, start_date: e.target.value }))}
                  className={inputCls}
                  required
                />
              </div>
              <div>
                <label
                  htmlFor="study-plan-end-date"
                  className="block text-xs font-semibold text-gray-600 mb-1.5"
                >
                  End Date
                </label>
                <input
                  id="study-plan-end-date"
                  type="date"
                  value={form.end_date ?? ""}
                  onChange={(e) => setForm((prev) => ({ ...prev, end_date: e.target.value }))}
                  className={inputCls}
                />
              </div>
            </div>
          </div>
        </form>

        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-gray-100 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-100 transition-colors"
          >
            {t("common.cancel", "Cancel")}
          </button>
          <button
            type="submit"
            form="create-study-plan-form"
            disabled={createPlan.isPending}
            className="px-5 py-2.5 rounded-xl text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2"
          >
            {createPlan.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("studyplans.create_plan", "Create Plan")}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
