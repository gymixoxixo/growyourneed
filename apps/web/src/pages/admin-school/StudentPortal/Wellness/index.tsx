import {
  Activity,
  AlertTriangle,
  BarChart3,
  Brain,
  CheckCircle2,
  Clock,
  Filter,
  Heart,
  Loader2,
  Plus,
  Search,
  Shield,
  Smile,
  Users,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminWellnessCategory,
  type AdminWellnessSeverity,
  adminWellnessCategories,
  adminWellnessSeverities,
} from "../../../../../shared/admin-student-growth";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import { useStudentOptions } from "../../../../hooks/admin-school/useStudents";
import {
  useCreateWellnessRecord,
  useDeleteWellnessRecord,
  useResolveWellnessRecord,
  useWellnessRecords,
} from "../../../../hooks/admin-school/useWellness";
import type { CreateWellnessPayload, Student, WellnessRecord } from "../../../../types";
import { StudentSelector } from "../StudentSelector";

const categoryIcons: Record<AdminWellnessCategory, React.ReactNode> = {
  emotional: <Smile className="w-5 h-5" />,
  mental: <Brain className="w-5 h-5" />,
  social: <Users className="w-5 h-5" />,
  "academic-stress": <Activity className="w-5 h-5" />,
  physical: <Shield className="w-5 h-5" />,
};

const categoryColors: Record<AdminWellnessCategory, string> = {
  emotional: "bg-pink-50 text-pink-600 border-pink-100",
  mental: "bg-orange-50 text-orange-600 border-orange-100",
  social: "bg-blue-50 text-blue-600 border-blue-100",
  "academic-stress": "bg-purple-50 text-purple-600 border-purple-100",
  physical: "bg-green-50 text-green-600 border-green-100",
};

const severityColors: Record<AdminWellnessSeverity, string> = {
  low: "bg-green-100 text-green-700",
  moderate: "bg-yellow-100 text-yellow-700",
  high: "bg-orange-100 text-orange-700",
  critical: "bg-red-100 text-red-700",
};

const severityDotColors: Record<AdminWellnessSeverity, string> = {
  low: "bg-green-500",
  moderate: "bg-yellow-500",
  high: "bg-orange-500",
  critical: "bg-red-500",
};

type WellnessTab = "active" | "resolved" | "critical" | "stats";

function isAdminWellnessCategory(value: string): value is AdminWellnessCategory {
  return adminWellnessCategories.some((category) => category === value);
}

function isAdminWellnessSeverity(value: string): value is AdminWellnessSeverity {
  return adminWellnessSeverities.some((severity) => severity === value);
}

function optionalText(value: string | undefined): string | undefined {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : undefined;
}

export default function WellnessTracking() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<WellnessTab>("active");
  const [showModal, setShowModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<AdminWellnessCategory | "">("");
  const {
    data: records,
    isLoading,
    isError,
    refetch,
  } = useWellnessRecords({
    category: categoryFilter || undefined,
  });
  const {
    data: students,
    isLoading: isStudentsLoading,
    isError: isStudentsError,
    refetch: refetchStudents,
  } = useStudentOptions();
  const studentOptions = students ?? [];

  const filtered = (records ?? []).filter((r: WellnessRecord) => {
    if (activeTab === "active" && r.resolved) return false;
    if (activeTab === "resolved" && !r.resolved) return false;
    if (activeTab === "critical" && r.severity !== "critical" && r.severity !== "high")
      return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return r.title.toLowerCase().includes(q) || r.description?.toLowerCase().includes(q);
    }
    return true;
  });

  const stats = useMemo(
    () => ({
      total: records?.length ?? 0,
      active: records?.filter((r: WellnessRecord) => !r.resolved).length ?? 0,
      resolved: records?.filter((r: WellnessRecord) => r.resolved).length ?? 0,
      critical:
        records?.filter(
          (r: WellnessRecord) =>
            (r.severity === "critical" || r.severity === "high") && !r.resolved,
        ).length ?? 0,
      byCategory: [...adminWellnessCategories].map((cat) => ({
        category: cat,
        count: records?.filter((r: WellnessRecord) => r.category === cat).length ?? 0,
      })),
      bySeverity: adminWellnessSeverities.map((sev) => ({
        severity: sev,
        count: records?.filter((r: WellnessRecord) => r.severity === sev).length ?? 0,
      })),
    }),
    [records],
  );

  const getStudentName = (studentId: string) => {
    const student = studentOptions.find((s) => s.id === studentId);
    return student ? student.name : studentId.slice(0, 8);
  };

  const summaryItems = [
    {
      key: "total",
      label: t("wellness.total", "Total Records"),
      value: stats.total,
      icon: Heart,
      surfaceClassName: "border-indigo-100/80",
      iconContainerClassName:
        "from-indigo-100 via-white to-indigo-50 shadow-[0_10px_24px_-18px_rgba(79,70,229,0.55)]",
      iconClassName: "text-indigo-600",
    },
    {
      key: "active",
      label: t("wellness.active", "Active"),
      value: stats.active,
      icon: Activity,
      surfaceClassName: "border-emerald-100/80",
      iconContainerClassName:
        "from-emerald-100 via-white to-emerald-50 shadow-[0_10px_24px_-18px_rgba(16,185,129,0.55)]",
      iconClassName: "text-emerald-600",
    },
    {
      key: "critical",
      label: t("wellness.critical", "Critical"),
      value: stats.critical,
      icon: AlertTriangle,
      surfaceClassName: "border-rose-100/80",
      iconContainerClassName:
        "from-rose-100 via-white to-rose-50 shadow-[0_10px_24px_-18px_rgba(244,63,94,0.5)]",
      iconClassName: "text-rose-600",
    },
    {
      key: "resolved",
      label: t("wellness.resolved", "Resolved"),
      value: stats.resolved,
      icon: CheckCircle2,
      surfaceClassName: "border-purple-100/80",
      iconContainerClassName:
        "from-purple-100 via-white to-purple-50 shadow-[0_10px_24px_-18px_rgba(147,51,234,0.5)]",
      iconClassName: "text-purple-600",
    },
  ];

  const retryRecords = () => {
    refetch().catch(() => {
      toast.error(t("wellness.reload_failed", "Unable to reload wellness records"));
    });
  };

  const retryStudents = () => {
    refetchStudents().catch(() => {
      toast.error(t("wellness.students_reload_failed", "Unable to reload students"));
    });
  };

  if (isError) return <ErrorState onRetry={retryRecords} />;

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
            key: "active" as WellnessTab,
            label: t("wellness.active", "Active"),
            icon: Heart,
          },
          {
            key: "critical" as WellnessTab,
            label: t("wellness.critical", "Critical"),
            icon: AlertTriangle,
          },
          {
            key: "resolved" as WellnessTab,
            label: t("wellness.resolved", "Resolved"),
            icon: CheckCircle2,
          },
          {
            key: "stats" as WellnessTab,
            label: t("wellness.stats", "Stats"),
            icon: BarChart3,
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
              {t("wellness.title", "Student Wellness")}
            </h1>
            <p className="text-gray-500 text-sm md:text-base">
              {t("wellness.subtitle", "Monitor and support student well-being")}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {stats.critical > 0 && (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-red-50 text-red-700 rounded-xl text-sm font-medium border border-red-100">
                <AlertTriangle className="w-4 h-4" />
                {stats.critical} {t("wellness.needs_attention", "need attention")}
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors shadow-sm"
            >
              <Plus className="w-4 h-4" />
              {t("wellness.add", "New Record")}
            </button>
          </div>
        </div>

        {/* Stats View */}
        {activeTab === "stats" ? (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex-1 overflow-y-auto space-y-6"
          >
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                {
                  label: t("wellness.total", "Total"),
                  value: stats.total,
                  color: "from-gray-500 to-gray-600",
                },
                {
                  label: t("wellness.active", "Active"),
                  value: stats.active,
                  color: "from-blue-500 to-blue-600",
                },
                {
                  label: t("wellness.resolved", "Resolved"),
                  value: stats.resolved,
                  color: "from-emerald-500 to-emerald-600",
                },
                {
                  label: t("wellness.critical", "Critical"),
                  value: stats.critical,
                  color: "from-red-500 to-red-600",
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className={`bg-linear-to-br ${stat.color} rounded-2xl p-4 text-white shadow-md`}
                >
                  <span className="text-xs font-medium opacity-75">{stat.label}</span>
                  <div className="text-2xl font-bold mt-1">{stat.value}</div>
                </div>
              ))}
            </div>
            {/* Severity breakdown */}
            <div className="bg-gray-50 rounded-2xl p-6">
              <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-4">
                {t("wellness.by_severity", "By Severity")}
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {stats.bySeverity.map((sev) => (
                  <div
                    key={sev.severity}
                    className="flex items-center gap-3 p-3 bg-white rounded-xl border border-gray-100"
                  >
                    <div className={`w-3 h-3 rounded-full ${severityDotColors[sev.severity]}`} />
                    <div>
                      <div className="text-xs text-gray-500 capitalize">{sev.severity}</div>
                      <div className="text-lg font-bold text-gray-900">{sev.count}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            {/* Category breakdown */}
            <div className="bg-gray-50 rounded-2xl p-6">
              <h3 className="text-sm font-bold text-gray-500 uppercase tracking-wider mb-4">
                {t("wellness.by_category", "By Category")}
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
                          {cat.category.replace("-", " ")}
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
                  placeholder={t("wellness.search", "Search records...")}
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
                    if (nextValue === "" || isAdminWellnessCategory(nextValue)) {
                      setCategoryFilter(nextValue);
                    }
                  }}
                  className="ps-10 pe-8 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 appearance-none"
                >
                  <option value="">{t("wellness.all_categories", "All Categories")}</option>
                  {adminWellnessCategories.map((category) => (
                    <option key={category} value={category}>
                      {t(`wellness.category_${category}`, {
                        defaultValue: category.replace("-", " "),
                      })}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Records List */}
            <div className="flex-1 min-h-0 overflow-y-auto">
              {isLoading ? (
                <div className="flex items-center justify-center h-40">
                  <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-40 text-gray-400">
                  <Heart className="w-10 h-10 mb-2" />
                  <p className="text-sm">{t("wellness.no_results", "No records found")}</p>
                </div>
              ) : (
                <div className="space-y-3 pb-4">
                  {filtered.map((record: WellnessRecord) => (
                    <WellnessCard key={record.id} record={record} getStudentName={getStudentName} />
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {showModal && (
        <AddWellnessModal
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

function WellnessCard({
  record,
  getStudentName,
}: {
  record: WellnessRecord;
  getStudentName: (id: string) => string;
}) {
  const { t } = useTranslation();
  const resolveRecord = useResolveWellnessRecord();
  const deleteRecord = useDeleteWellnessRecord();

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      className={`p-5 border rounded-2xl transition-all bg-white hover:shadow-md group ${
        record.severity === "critical"
          ? "border-red-200 bg-red-50/30"
          : record.severity === "high"
            ? "border-orange-200"
            : "border-gray-200"
      }`}
    >
      <div className="flex items-start gap-4">
        <div
          className={`w-10 h-10 rounded-xl flex items-center justify-center border shrink-0 ${categoryColors[record.category]}`}
        >
          {categoryIcons[record.category]}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-3 mb-2">
            <div>
              <h3 className="text-base font-bold text-gray-900">{record.title}</h3>
              <p className="text-sm text-gray-500">{getStudentName(record.student_id)}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span
                className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium ${severityColors[record.severity]}`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full me-1.5 ${severityDotColors[record.severity]}`}
                />
                {record.severity}
              </span>
              {record.resolved && (
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-100">
                  <CheckCircle2 className="w-3 h-3" /> {t("wellness.resolved", "Resolved")}
                </span>
              )}
            </div>
          </div>
          {record.description && (
            <p className="text-sm text-gray-600 mb-3 line-clamp-2">{record.description}</p>
          )}
          {record.recommendations && (
            <div className="text-xs text-indigo-600 bg-indigo-50 rounded-lg px-3 py-2 mb-3">
              <span className="font-semibold">
                {t("wellness.recommendations", "Recommendations")}:
              </span>{" "}
              {record.recommendations}
            </div>
          )}
          <div className="flex items-center gap-3">
            <span className="text-xs text-gray-400 flex items-center gap-1">
              <Clock className="w-3 h-3" />
              {new Date(record.created_at).toLocaleDateString()}
            </span>
            <div className="flex-1" />
            {!record.resolved && (
              <button
                type="button"
                onClick={() =>
                  resolveRecord.mutate(record.id, {
                    onSuccess: () =>
                      toast.success(t("wellness.resolved_success", "Record resolved")),
                  })
                }
                disabled={resolveRecord.isPending}
                className="px-3 py-1.5 bg-emerald-50 text-emerald-600 rounded-lg text-xs font-medium hover:bg-emerald-100 transition-colors flex items-center gap-1.5"
              >
                {resolveRecord.isPending ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3 h-3" />
                )}
                {t("wellness.resolve", "Resolve")}
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                deleteRecord.mutate(record.id, {
                  onSuccess: () => toast.success(t("wellness.deleted", "Record removed")),
                })
              }
              disabled={deleteRecord.isPending}
              aria-label={t("wellness.delete_record", "Delete wellness record")}
              className="px-3 py-1.5 bg-red-50 text-red-500 rounded-lg text-xs font-medium hover:bg-red-100 transition-colors"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

type AddWellnessModalProps = {
  students: Student[];
  isStudentsLoading: boolean;
  isStudentsError: boolean;
  onRetryStudents: () => void;
  onClose: () => void;
};

function AddWellnessModal({
  students,
  isStudentsLoading,
  isStudentsError,
  onRetryStudents,
  onClose,
}: AddWellnessModalProps) {
  const { t } = useTranslation();
  const createRecord = useCreateWellnessRecord();
  const titleRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<CreateWellnessPayload>({
    student_id: "",
    category: "mental",
    severity: "moderate",
    title: "",
    description: "",
    recommendations: "",
  });

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.student_id.trim()) {
      toast.error(t("wellness.student_required", "Student is required"));
      return;
    }
    if (!form.title.trim()) {
      toast.error(t("wellness.title_required", "Title is required"));
      return;
    }

    const payload: CreateWellnessPayload = {
      student_id: form.student_id,
      category: form.category,
      severity: form.severity,
      title: form.title.trim(),
      description: optionalText(form.description),
      recommendations: optionalText(form.recommendations),
    };

    createRecord.mutate(payload, {
      onSuccess: () => {
        toast.success(t("wellness.created", "Record created successfully"));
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
            <div className="w-10 h-10 rounded-xl bg-pink-50 text-pink-600 flex items-center justify-center">
              <Heart className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-gray-900">
              {t("wellness.new_record", "New Wellness Record")}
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

        <form id="add-wellness-form" onSubmit={handleSubmit} className="flex-1 overflow-y-auto">
          <div className="px-6 py-5 space-y-5">
            <StudentSelector
              value={form.student_id}
              students={students}
              isLoading={isStudentsLoading}
              isError={isStudentsError}
              label={t("wellness.student", "Student")}
              inputClassName={inputCls}
              required
              onChange={(studentId) => setForm((prev) => ({ ...prev, student_id: studentId }))}
              onRetry={onRetryStudents}
            />
            <div>
              <label
                htmlFor="wellness-title"
                className="block text-xs font-semibold text-gray-600 mb-1.5"
              >
                Title *
              </label>
              <input
                id="wellness-title"
                ref={titleRef}
                type="text"
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                className={inputCls}
                required
                placeholder="Brief description of concern"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="wellness-category"
                  className="block text-xs font-semibold text-gray-600 mb-1.5"
                >
                  Category
                </label>
                <select
                  id="wellness-category"
                  value={form.category}
                  onChange={(e) => {
                    const nextCategory = e.target.value;
                    if (isAdminWellnessCategory(nextCategory)) {
                      setForm((prev) => ({
                        ...prev,
                        category: nextCategory,
                      }));
                    }
                  }}
                  className={inputCls}
                >
                  {adminWellnessCategories.map((category) => (
                    <option key={category} value={category}>
                      {t(`wellness.category_${category}`, {
                        defaultValue: category.replace("-", " "),
                      })}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="wellness-severity"
                  className="block text-xs font-semibold text-gray-600 mb-1.5"
                >
                  Severity
                </label>
                <select
                  id="wellness-severity"
                  value={form.severity}
                  onChange={(e) => {
                    const nextSeverity = e.target.value;
                    if (isAdminWellnessSeverity(nextSeverity)) {
                      setForm((prev) => ({
                        ...prev,
                        severity: nextSeverity,
                      }));
                    }
                  }}
                  className={inputCls}
                >
                  {adminWellnessSeverities.map((severity) => (
                    <option key={severity} value={severity}>
                      {t(`wellness.severity_${severity}`, {
                        defaultValue: severity,
                      })}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label
                htmlFor="wellness-description"
                className="block text-xs font-semibold text-gray-600 mb-1.5"
              >
                Description
              </label>
              <textarea
                id="wellness-description"
                value={form.description ?? ""}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                rows={3}
                className={inputCls}
                placeholder="Detailed description of the concern"
              />
            </div>
            <div>
              <label
                htmlFor="wellness-recommendations"
                className="block text-xs font-semibold text-gray-600 mb-1.5"
              >
                Recommendations
              </label>
              <textarea
                id="wellness-recommendations"
                value={form.recommendations ?? ""}
                onChange={(e) =>
                  setForm((prev) => ({
                    ...prev,
                    recommendations: e.target.value,
                  }))
                }
                rows={2}
                className={inputCls}
                placeholder="Suggested actions or support"
              />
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
            form="add-wellness-form"
            disabled={createRecord.isPending}
            className="px-5 py-2.5 rounded-xl text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all disabled:opacity-50 flex items-center gap-2"
          >
            {createRecord.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            {t("wellness.create_record", "Create Record")}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
