import {
  BarChart3,
  Calculator,
  CheckCircle2,
  ChevronRight,
  Code,
  Filter,
  Lightbulb,
  Loader2,
  Palette,
  Plus,
  Search,
  ShieldCheck,
  Star,
  TrendingUp,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminSkillCategory,
  type AdminSkillLevel,
  adminSkillCategories,
  adminSkillLevels,
} from "../../../../../shared/admin-student-growth";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useCreateSkill,
  useDeleteSkill,
  useSkills,
  useVerifySkill,
} from "../../../../hooks/admin-school/useSkills";
import { useStudentOptions } from "../../../../hooks/admin-school/useStudents";
import type { CreateSkillPayload, Skill, Student } from "../../../../types";
import { StudentSelector } from "../StudentSelector";

const categoryIcons: Record<AdminSkillCategory, React.ReactNode> = {
  academic: <Calculator className="w-5 h-5" />,
  technical: <Code className="w-5 h-5" />,
  "soft-skill": <Lightbulb className="w-5 h-5" />,
  creative: <Palette className="w-5 h-5" />,
  leadership: <Star className="w-5 h-5" />,
};

const categoryColors: Record<AdminSkillCategory, string> = {
  academic: "bg-blue-50 text-blue-600 border-blue-100",
  technical: "bg-purple-50 text-purple-600 border-purple-100",
  "soft-skill": "bg-amber-50 text-amber-600 border-amber-100",
  creative: "bg-pink-50 text-pink-600 border-pink-100",
  leadership: "bg-emerald-50 text-emerald-600 border-emerald-100",
};

const levelColors: Record<AdminSkillLevel, string> = {
  beginner: "bg-gray-100 text-gray-700",
  intermediate: "bg-blue-100 text-blue-700",
  advanced: "bg-indigo-100 text-indigo-700",
  expert: "bg-purple-100 text-purple-700",
};

type SkillTab = "all" | "verified" | "unverified" | "stats";

function isAdminSkillCategory(value: string): value is AdminSkillCategory {
  return adminSkillCategories.some((category) => category === value);
}

function isAdminSkillLevel(value: string): value is AdminSkillLevel {
  return adminSkillLevels.some((level) => level === value);
}

function optionalText(value: string | undefined): string | undefined {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : undefined;
}

export default function SkillsTracking() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<SkillTab>("all");
  const [showModal, setShowModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<AdminSkillCategory | "">("");
  const {
    data: skills,
    isLoading,
    isError,
    refetch,
  } = useSkills({
    category: categoryFilter || undefined,
    search: optionalText(searchQuery),
  });
  const {
    data: students,
    isLoading: isStudentsLoading,
    isError: isStudentsError,
    refetch: refetchStudents,
  } = useStudentOptions();
  const studentOptions = students ?? [];

  const filtered = (skills ?? []).filter((s: Skill) => {
    if (activeTab === "verified" && !s.verified) return false;
    if (activeTab === "unverified" && s.verified) return false;
    return true;
  });

  const stats = useMemo(
    () => ({
      total: skills?.length ?? 0,
      verified: skills?.filter((s: Skill) => s.verified).length ?? 0,
      byCategory: adminSkillCategories.map((cat) => ({
        category: cat,
        count: skills?.filter((s: Skill) => s.category === cat).length ?? 0,
      })),
      avgProgress: skills?.length
        ? Math.round(
            skills.reduce((sum: number, s: Skill) => sum + (s.progress ?? 0), 0) / skills.length,
          )
        : 0,
    }),
    [skills],
  );

  const getStudentName = (studentId: string) => {
    const student = studentOptions.find((s) => s.id === studentId);
    return student ? student.name : studentId.slice(0, 8);
  };

  const summaryItems = [
    {
      key: "total",
      label: t("skills.total", "Total Skills"),
      value: stats.total,
      icon: Lightbulb,
      surfaceClassName: "border-indigo-100/80",
      iconContainerClassName:
        "from-indigo-100 via-white to-indigo-50 shadow-[0_10px_24px_-18px_rgba(79,70,229,0.55)]",
      iconClassName: "text-indigo-600",
    },
    {
      key: "verified",
      label: t("skills.verified_count", "Verified"),
      value: stats.verified,
      icon: ShieldCheck,
      surfaceClassName: "border-emerald-100/80",
      iconContainerClassName:
        "from-emerald-100 via-white to-emerald-50 shadow-[0_10px_24px_-18px_rgba(16,185,129,0.55)]",
      iconClassName: "text-emerald-600",
    },
    {
      key: "pending",
      label: t("skills.pending", "Pending"),
      value: stats.total - stats.verified,
      icon: Star,
      surfaceClassName: "border-amber-100/80",
      iconContainerClassName:
        "from-amber-100 via-white to-amber-50 shadow-[0_10px_24px_-18px_rgba(245,158,11,0.55)]",
      iconClassName: "text-amber-600",
    },
    {
      key: "avgProgress",
      label: t("skills.avg_progress", "Avg Progress"),
      value: `${stats.avgProgress}%`,
      icon: TrendingUp,
      surfaceClassName: "border-purple-100/80",
      iconContainerClassName:
        "from-purple-100 via-white to-purple-50 shadow-[0_10px_24px_-18px_rgba(147,51,234,0.5)]",
      iconClassName: "text-purple-600",
    },
  ];

  const retrySkills = () => {
    refetch().catch(() => {
      toast.error(t("skills.reload_failed", "Unable to reload skills"));
    });
  };

  const retryStudents = () => {
    refetchStudents().catch(() => {
      toast.error(t("skills.students_reload_failed", "Unable to reload students"));
    });
  };

  if (isError) return <ErrorState onRetry={retrySkills} />;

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
            icon: Lightbulb,
            label: t("skills.all", "All Skills"),
          },
          {
            key: "verified" as const,
            icon: ShieldCheck,
            label: t("skills.verified", "Verified"),
          },
          {
            key: "unverified" as const,
            icon: Star,
            label: t("skills.pending", "Pending"),
          },
          {
            key: "stats" as const,
            icon: BarChart3,
            label: t("skills.stats", "Stats"),
          },
        ].map((tab) => (
          <button
            type="button"
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium whitespace-nowrap transition-all ${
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
      <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden flex-1">
        {/* Header */}
        <div className="flex items-center justify-between mb-6 shrink-0">
          <div>
            <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2">
              {t("skills.title", "Skills Tracking")}
            </h1>
            <p className="text-gray-500 text-sm md:text-base">
              {t("skills.subtitle", "Track, verify, and manage student competencies")}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowModal(true)}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5"
          >
            <Plus className="w-4 h-4" />
            {t("skills.add", "Add Skill")}
          </button>
        </div>

        {/* Stats View */}
        {activeTab === "stats" ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex-1 overflow-y-auto space-y-6"
          >
            {/* Summary Stats */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-linear-to-br from-indigo-500 to-purple-600 rounded-2xl p-5 text-white shadow-md">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 bg-white/20 rounded-xl">
                    <Lightbulb className="w-5 h-5" />
                  </div>
                  <span className="font-medium text-indigo-100">
                    {t("skills.total", "Total Skills")}
                  </span>
                </div>
                <div className="text-3xl font-bold">{stats.total}</div>
              </div>
              <div className="bg-linear-to-br from-emerald-500 to-teal-600 rounded-2xl p-5 text-white shadow-md">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 bg-white/20 rounded-xl">
                    <ShieldCheck className="w-5 h-5" />
                  </div>
                  <span className="font-medium text-emerald-100">
                    {t("skills.verified_count", "Verified")}
                  </span>
                </div>
                <div className="text-3xl font-bold">{stats.verified}</div>
              </div>
              <div className="bg-linear-to-br from-amber-500 to-orange-600 rounded-2xl p-5 text-white shadow-md">
                <div className="flex items-center gap-3 mb-3">
                  <div className="p-2 bg-white/20 rounded-xl">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <span className="font-medium text-amber-100">
                    {t("skills.avg_progress", "Avg Progress")}
                  </span>
                </div>
                <div className="text-3xl font-bold">{stats.avgProgress}%</div>
              </div>
            </div>
            {/* By Category */}
            <div className="bg-gray-50 rounded-2xl p-6">
              <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-4">
                {t("skills.by_category", "By Category")}
              </h3>
              <div className="space-y-3">
                {stats.byCategory.map((cat) => (
                  <div key={cat.category} className="flex items-center gap-4">
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center border ${categoryColors[cat.category]}`}
                    >
                      {categoryIcons[cat.category]}
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between mb-1">
                        <span className="text-sm font-medium text-gray-700 capitalize">
                          {cat.category}
                        </span>
                        <span className="text-sm font-bold text-gray-900">{cat.count}</span>
                      </div>
                      <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{
                            width: `${stats.total ? (cat.count / stats.total) * 100 : 0}%`,
                          }}
                          transition={{ duration: 0.8, ease: "easeOut" }}
                          className="h-full bg-indigo-500 rounded-full"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        ) : (
          <>
            {/* Filters */}
            <div className="flex flex-wrap items-center gap-3 mb-4 shrink-0">
              <div className="relative flex-1 min-w-50 max-w-sm">
                <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  placeholder={t("skills.search", "Search skills...")}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full ps-10 pe-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>
              <div className="relative">
                <Filter className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <select
                  value={categoryFilter}
                  onChange={(e) => {
                    const nextValue = e.target.value;
                    if (nextValue === "" || isAdminSkillCategory(nextValue)) {
                      setCategoryFilter(nextValue);
                    }
                  }}
                  className="ps-10 pe-8 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none"
                >
                  <option value="">{t("skills.all_categories", "All Categories")}</option>
                  {adminSkillCategories.map((category) => (
                    <option key={category} value={category}>
                      {t(`skills.category_${category}`, {
                        defaultValue: category.replace("-", " "),
                      })}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Skills Grid */}
            <div className="flex-1 min-h-0 overflow-y-auto">
              {isLoading ? (
                <div className="flex items-center justify-center h-40">
                  <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-40 text-gray-400">
                  <Lightbulb className="w-10 h-10 mb-2" />
                  <p className="text-sm">{t("skills.no_results", "No skills found")}</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pb-4">
                  {filtered.map((skill: Skill) => (
                    <SkillCard key={skill.id} skill={skill} getStudentName={getStudentName} />
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {showModal && (
        <AddSkillModal
          students={studentOptions}
          isStudentsLoading={isStudentsLoading}
          isStudentsError={isStudentsError}
          onRetryStudents={retryStudents}
          onClose={() => setShowModal(false)}
        />
      )}
    </motion.div>
  );
}

function SkillCard({
  skill,
  getStudentName,
}: {
  skill: Skill;
  getStudentName: (id: string) => string;
}) {
  const { t } = useTranslation();
  const verifySkill = useVerifySkill();
  const deleteSkill = useDeleteSkill();

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      className="p-5 border border-gray-200 rounded-2xl hover:border-indigo-300 hover:shadow-md transition-all bg-white group"
    >
      <div className="flex justify-between items-start mb-3">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center border ${categoryColors[skill.category]}`}
        >
          {categoryIcons[skill.category]}
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${levelColors[skill.level]}`}
          >
            {skill.level}
          </span>
          {skill.verified && (
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-100">
              <CheckCircle2 className="w-3 h-3" /> {t("skills.verified_tag", "Verified")}
            </span>
          )}
        </div>
      </div>
      <h3 className="text-lg font-bold text-gray-900 mb-1 flex items-center gap-1">
        {skill.name}{" "}
        <ChevronRight className="w-4 h-4 text-gray-300 opacity-0 group-hover:opacity-100 transition-opacity" />
      </h3>
      <p className="text-sm text-gray-500 mb-1">{getStudentName(skill.student_id)}</p>
      {skill.notes && <p className="text-xs text-gray-400 mb-3 line-clamp-2">{skill.notes}</p>}

      {/* Progress bar */}
      <div className="mb-4">
        <div className="flex justify-between text-xs mb-1">
          <span className="text-gray-500">{t("skills.progress", "Progress")}</span>
          <span className="font-bold text-gray-700">{skill.progress ?? 0}%</span>
        </div>
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${skill.progress ?? 0}%` }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className={`h-full rounded-full ${(skill.progress ?? 0) >= 80 ? "bg-emerald-500" : (skill.progress ?? 0) >= 50 ? "bg-indigo-500" : "bg-amber-500"}`}
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex gap-2">
        {!skill.verified && (
          <button
            type="button"
            onClick={() =>
              verifySkill.mutate(skill.id, {
                onSuccess: () => toast.success(t("skills.verified_success", "Skill verified")),
              })
            }
            disabled={verifySkill.isPending}
            className="flex-1 py-2 bg-emerald-50 text-emerald-600 rounded-xl text-sm font-medium hover:bg-emerald-100 transition-colors flex items-center justify-center gap-1.5"
          >
            {verifySkill.isPending ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <ShieldCheck className="w-3.5 h-3.5" />
            )}
            {t("skills.verify", "Verify")}
          </button>
        )}
        <button
          type="button"
          onClick={() =>
            deleteSkill.mutate(skill.id, {
              onSuccess: () => toast.success(t("skills.deleted", "Skill removed")),
            })
          }
          disabled={deleteSkill.isPending}
          aria-label={t("skills.delete", "Delete skill")}
          className="py-2 px-3 bg-red-50 text-red-500 rounded-xl text-sm font-medium hover:bg-red-100 transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </motion.div>
  );
}

type AddSkillModalProps = {
  students: Student[];
  isStudentsLoading: boolean;
  isStudentsError: boolean;
  onRetryStudents: () => void;
  onClose: () => void;
};

function AddSkillModal({
  students,
  isStudentsLoading,
  isStudentsError,
  onRetryStudents,
  onClose,
}: AddSkillModalProps) {
  const { t } = useTranslation();
  const createSkill = useCreateSkill();
  const nameRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<CreateSkillPayload>({
    student_id: "",
    name: "",
    category: "academic",
    level: "beginner",
    progress: 0,
    notes: "",
  });

  useEffect(() => {
    nameRef.current?.focus();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.student_id.trim()) {
      toast.error(t("skills.student_required", "Student is required"));
      return;
    }
    if (!form.name.trim()) {
      toast.error(t("skills.name_required", "Skill name is required"));
      return;
    }

    const payload: CreateSkillPayload = {
      student_id: form.student_id,
      name: form.name.trim(),
      category: form.category,
      level: form.level,
      progress: form.progress,
      notes: optionalText(form.notes),
    };

    createSkill.mutate(payload, {
      onSuccess: () => {
        toast.success(t("skills.created", "Skill added successfully"));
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
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-5 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Lightbulb className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-gray-900">
              {t("skills.add_skill", "Add Skill")}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-gray-400 hover:text-gray-600 hover:bg-gray-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form */}
        <form id="add-skill-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="px-6 py-5 space-y-5">
            <StudentSelector
              value={form.student_id}
              students={students}
              isLoading={isStudentsLoading}
              isError={isStudentsError}
              label={t("skills.student", "Student")}
              inputClassName={inputCls}
              required
              onChange={(studentId) => setForm((prev) => ({ ...prev, student_id: studentId }))}
              onRetry={onRetryStudents}
            />
            <div>
              <label
                htmlFor="skill-name"
                className="block text-xs font-semibold text-gray-600 mb-1.5"
              >
                {t("skills.name", "Skill Name")} *
              </label>
              <input
                id="skill-name"
                ref={nameRef}
                type="text"
                value={form.name}
                onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                className={inputCls}
                required
                placeholder="e.g. Python Programming"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="skill-category"
                  className="block text-xs font-semibold text-gray-600 mb-1.5"
                >
                  {t("skills.category", "Category")}
                </label>
                <select
                  id="skill-category"
                  value={form.category}
                  onChange={(e) => {
                    const nextCategory = e.target.value;
                    if (isAdminSkillCategory(nextCategory)) {
                      setForm((prev) => ({
                        ...prev,
                        category: nextCategory,
                      }));
                    }
                  }}
                  className={inputCls}
                >
                  {adminSkillCategories.map((category) => (
                    <option key={category} value={category}>
                      {t(`skills.category_${category}`, {
                        defaultValue: category.replace("-", " "),
                      })}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="skill-level"
                  className="block text-xs font-semibold text-gray-600 mb-1.5"
                >
                  {t("skills.level", "Level")}
                </label>
                <select
                  id="skill-level"
                  value={form.level}
                  onChange={(e) => {
                    const nextLevel = e.target.value;
                    if (isAdminSkillLevel(nextLevel)) {
                      setForm((prev) => ({
                        ...prev,
                        level: nextLevel,
                      }));
                    }
                  }}
                  className={inputCls}
                >
                  {adminSkillLevels.map((level) => (
                    <option key={level} value={level}>
                      {t(`skills.level_${level}`, {
                        defaultValue: level,
                      })}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label
                htmlFor="skill-progress"
                className="block text-xs font-semibold text-gray-600 mb-1.5"
              >
                {t("skills.progress", "Progress")} ({form.progress}%)
              </label>
              <input
                id="skill-progress"
                type="range"
                min="0"
                max="100"
                value={form.progress}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    progress: Number(e.target.value),
                  }))
                }
                className="w-full accent-indigo-600"
              />
            </div>
            <div>
              <label
                htmlFor="skill-notes"
                className="block text-xs font-semibold text-gray-600 mb-1.5"
              >
                {t("skills.notes", "Notes")}
              </label>
              <textarea
                id="skill-notes"
                value={form.notes ?? ""}
                onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                rows={3}
                className={inputCls}
                placeholder="Optional notes about this skill"
              />
            </div>
          </div>
        </form>

        {/* Footer */}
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
            form="add-skill-form"
            disabled={createSkill.isPending}
            className="px-5 py-2.5 rounded-xl text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all disabled:opacity-50 flex items-center gap-2"
          >
            {createSkill.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("skills.add", "Add Skill")}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
