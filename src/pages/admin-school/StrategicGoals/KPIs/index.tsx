import { isAxiosError } from "axios";
import {
  Activity,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  BarChart2,
  CheckCircle,
  Edit2,
  Gauge,
  Loader2,
  Plus,
  Target,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useCreateKPI,
  useDeleteKPI,
  useKPIs,
  useUpdateKPI,
} from "../../../../hooks/admin-school/useKPIs";
import type {
  AdminKpi,
  AdminKpiCreatePayload,
} from "../../../../../shared/admin-strategic-goals";

type KpiTab = "metrics" | "targets" | "dashboards";

const CATEGORY_COLORS: Record<string, string> = {
  academic: "bg-indigo-50 text-indigo-700 border-indigo-200",
  financial: "bg-emerald-50 text-emerald-700 border-emerald-200",
  operational: "bg-blue-50 text-blue-700 border-blue-200",
  hr: "bg-purple-50 text-purple-700 border-purple-200",
  student: "bg-amber-50 text-amber-700 border-amber-200",
};

interface ApiErrorResponse {
  message?: string;
}

function getErrorMessage(error: Error, fallback: string) {
  if (isAxiosError<ApiErrorResponse>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return error.message || fallback;
}

export default function KPIs() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<KpiTab>("metrics");
  const [categoryFilter, setCategoryFilter] = useState("");
  const kpiFilters = useMemo(
    () => (categoryFilter ? { category: categoryFilter } : undefined),
    [categoryFilter],
  );
  const {
    data: kpis,
    isLoading: kpisLoading,
    isError: kpisError,
    refetch: refetchKpis,
  } = useKPIs(kpiFilters);
  const {
    data: allKpis,
    isLoading: statsLoading,
    isError: statsError,
    refetch: refetchAllKpis,
  } = useKPIs();
  const createKPI = useCreateKPI();
  const updateKPI = useUpdateKPI();
  const deleteKPI = useDeleteKPI();
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminKpi | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formValue, setFormValue] = useState("");
  const [formTarget, setFormTarget] = useState("");
  const [formUnit, setFormUnit] = useState("");
  const [formCategory, setFormCategory] = useState("");
  const overlayRef = useRef<HTMLDivElement>(null);
  const firstInputRef = useRef<HTMLInputElement>(null);
  const isPending = createKPI.isPending || updateKPI.isPending;

  const closeModal = (force = false) => {
    if (!force && isPending) return;
    setShowModal(false);
  };

  const openCreate = () => {
    setEditTarget(null);
    setFormName("");
    setFormValue("");
    setFormTarget("");
    setFormUnit("");
    setFormCategory("");
    setShowModal(true);
  };
  const openEdit = (k: AdminKpi) => {
    setEditTarget(k);
    setFormName(k.name);
    setFormValue(String(k.value ?? ""));
    setFormTarget(String(k.target ?? ""));
    setFormUnit(k.unit || "");
    setFormCategory(k.category || "");
    setShowModal(true);
  };
  useEffect(() => {
    if (showModal) {
      firstInputRef.current?.focus();
    }
  }, [showModal]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      toast.error(t("strategic.kpi_name_required", "Name is required"));
      return;
    }
    const payload: AdminKpiCreatePayload = {
      name: formName.trim(),
      value: formValue !== "" ? Number(formValue) : undefined,
      target: formTarget !== "" ? Number(formTarget) : undefined,
      unit: formUnit.trim() || undefined,
      category: formCategory.trim() || undefined,
    };
    if (editTarget) {
      updateKPI.mutate(
        { id: editTarget.id, ...payload },
        {
          onSuccess: () => {
            closeModal(true);
            toast.success(t("strategic.kpi_updated", "KPI updated"));
          },
          onError: (error: Error) =>
            toast.error(
              getErrorMessage(
                error,
                t("strategic.kpi_update_failed", "Failed to update KPI"),
              ),
            ),
        },
      );
    } else {
      createKPI.mutate(payload, {
        onSuccess: () => {
          closeModal(true);
          toast.success(t("strategic.kpi_created", "KPI created"));
        },
        onError: (error: Error) =>
          toast.error(
            getErrorMessage(
              error,
              t("strategic.kpi_create_failed", "Failed to create KPI"),
            ),
          ),
      });
    }
  };

  const grouped = useMemo(() => {
    const groups: Record<string, AdminKpi[]> = {};
    kpis?.forEach((kpi) => {
      const cat = (kpi.category || "general").toLowerCase();
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(kpi);
    });
    return groups;
  }, [kpis]);

  const categoryOptions = useMemo(() => {
    const categories = (allKpis ?? [])
      .map((kpi) => kpi.category?.trim())
      .filter((category): category is string => Boolean(category));
    return Array.from(new Set(categories)).sort((a, b) => a.localeCompare(b));
  }, [allKpis]);

  const summary = useMemo(() => {
    if (!allKpis || allKpis.length === 0)
      return { total: 0, onTrack: 0, atRisk: 0, avgProgress: 0 };
    let onTrack = 0,
      totalPct = 0;
    allKpis.forEach((k) => {
      const pct = k.target ? ((k.value || 0) / k.target) * 100 : 0;
      totalPct += pct;
      if (pct >= 75) onTrack++;
    });
    return {
      total: allKpis.length,
      onTrack,
      atRisk: allKpis.length - onTrack,
      avgProgress: Math.round(totalPct / allKpis.length),
    };
  }, [allKpis]);

  const isLoading = kpisLoading || statsLoading;
  const isError = kpisError || statsError;

  const renderContent = () => {
    if (isLoading)
      return (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
        </div>
      );

    switch (activeTab) {
      case "targets":
        return (
          <>
            <div className="flex items-center gap-3 mb-2 shrink-0">
              <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
                <Target className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-lg font-black text-gray-900">
                  {t("strategic.targets_vs_actuals", "Targets vs Actuals")}
                </h1>
                <p className="text-xs text-gray-400">
                  {t(
                    "strategic.compare_targets",
                    "Compare current performance against set targets",
                  )}
                </p>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
              <table className="w-full text-start">
                <thead className="bg-gray-50/50 sticky top-0">
                  <tr>
                    <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100">
                      {t("strategic.kpi", "KPI")}
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100">
                      {t("strategic.category", "Category")}
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100 text-end">
                      {t("strategic.actual", "Actual")}
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100 text-end">
                      {t("strategic.target", "Target")}
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100">
                      {t("strategic.progress", "Progress")}
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100 text-end">
                      {t("common.status", "Status")}
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {kpis?.map((kpi: AdminKpi) => {
                    const pct = kpi.target
                      ? Math.round(((kpi.value || 0) / kpi.target) * 100)
                      : 0;
                    const isGood = pct >= 75;
                    return (
                      <tr
                        key={kpi.id}
                        className="hover:bg-gray-50/50 transition-colors"
                      >
                        <td className="py-3 px-5 font-medium text-gray-900">
                          {kpi.name}
                        </td>
                        <td className="py-3 px-5">
                          <span
                            className={`text-xs px-2 py-0.5 rounded-lg font-medium border ${CATEGORY_COLORS[(kpi.category || "").toLowerCase()] || "bg-gray-50 text-gray-600 border-gray-200"}`}
                          >
                            {kpi.category || "General"}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-end font-bold text-gray-900">
                          {kpi.value ?? 0}{" "}
                          <span className="text-xs text-gray-400 font-normal">
                            {kpi.unit}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-end text-gray-500">
                            {kpi.target ?? "-"}{" "}
                          <span className="text-xs text-gray-400">
                            {kpi.unit}
                          </span>
                        </td>
                        <td className="py-3 px-5">
                          <div className="flex items-center gap-2">
                            <div className="flex-1 bg-gray-200 rounded-full h-2 max-w-30">
                              <div
                                className={`h-2 rounded-full ${isGood ? "bg-emerald-500" : "bg-amber-500"}`}
                                style={{ width: `${Math.min(pct, 100)}%` }}
                              />
                            </div>
                            <span className="text-xs font-medium text-gray-600 w-10 text-end">
                              {pct}%
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-5 text-end">
                          {isGood ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600">
                              <CheckCircle className="w-3.5 h-3.5" />
                              {t("strategic.on_track", "On Track")}
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              {t("strategic.at_risk", "At Risk")}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {(!kpis || kpis.length === 0) && (
                    <tr>
                      <td
                        colSpan={6}
                        className="py-12 text-center text-gray-400 italic"
                      >
                        {t(
                          "strategic.no_kpi_targets",
                          "No KPI targets defined.",
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        );
      case "dashboards":
        return (
          <>
            <h1 className="text-2xl font-black text-gray-900 mb-2 shrink-0">
              {t("strategic.kpi_dashboard", "KPI Dashboard")}
            </h1>
            <p className="text-gray-500 mb-6 text-sm shrink-0">
              {t(
                "strategic.kpi_dashboard_desc",
                "Visual overview of key performance indicators",
              )}
            </p>

            {/* Summary stats */}
            <div className="grid grid-cols-4 gap-3 mb-6 shrink-0">
              <div className="p-4 bg-indigo-50 rounded-2xl text-center">
                <p className="text-2xl font-bold text-indigo-900">
                  {summary.total}
                </p>
                <p className="text-xs text-indigo-600 font-medium">
                  {t("strategic.total_kpis", "Total KPIs")}
                </p>
              </div>
              <div className="p-4 bg-emerald-50 rounded-2xl text-center">
                <p className="text-2xl font-bold text-emerald-900">
                  {summary.onTrack}
                </p>
                <p className="text-xs text-emerald-600 font-medium">
                  {t("strategic.on_track", "On Track")}
                </p>
              </div>
              <div className="p-4 bg-amber-50 rounded-2xl text-center">
                <p className="text-2xl font-bold text-amber-900">
                  {summary.atRisk}
                </p>
                <p className="text-xs text-amber-600 font-medium">
                  {t("strategic.at_risk", "At Risk")}
                </p>
              </div>
              <div className="p-4 bg-purple-50 rounded-2xl text-center">
                <p className="text-2xl font-bold text-purple-900">
                  {summary.avgProgress}%
                </p>
                <p className="text-xs text-purple-600 font-medium">
                  {t("strategic.avg_progress", "Avg Progress")}
                </p>
              </div>
            </div>

            {/* Gauge cards by category */}
            <div className="flex-1 overflow-y-auto space-y-6">
              {Object.entries(grouped).map(([category, items]) => (
                <div key={category}>
                  <h3 className="text-sm font-bold text-gray-700 uppercase tracking-wider mb-3 flex items-center gap-2">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        Object.values(CATEGORY_COLORS)
                          .at(Object.keys(grouped).indexOf(category) % 5)
                          ?.split(" ")[0] || "bg-gray-400"
                      }`}
                    />
                    {category}
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {items.map((kpi: AdminKpi) => {
                      const pct = kpi.target
                        ? Math.min(
                            Math.round(((kpi.value || 0) / kpi.target) * 100),
                            100,
                          )
                        : 0;
                      const radius = 40;
                      const circumference = 2 * Math.PI * radius;
                      const offset =
                        circumference - (pct / 100) * circumference;
                      const color =
                        pct >= 75
                          ? "#10b981"
                          : pct >= 50
                            ? "#f59e0b"
                            : "#ef4444";
                      return (
                        <div
                          key={kpi.id}
                          className="border border-gray-100 rounded-2xl p-5 flex items-center gap-5 hover:shadow-md transition-shadow"
                        >
                          <div className="relative w-24 h-24 shrink-0">
                            <svg
                              className="w-24 h-24 -rotate-90"
                              viewBox="0 0 100 100"
                            >
                              <circle
                                cx="50"
                                cy="50"
                                r={radius}
                                fill="none"
                                stroke="#f3f4f6"
                                strokeWidth="8"
                              />
                              <circle
                                cx="50"
                                cy="50"
                                r={radius}
                                fill="none"
                                stroke={color}
                                strokeWidth="8"
                                strokeLinecap="round"
                                strokeDasharray={circumference}
                                strokeDashoffset={offset}
                                className="transition-all duration-500"
                              />
                            </svg>
                            <div className="absolute inset-0 flex items-center justify-center">
                              <span className="text-lg font-bold text-gray-900">
                                {pct}%
                              </span>
                            </div>
                          </div>
                          <div className="flex-1 min-w-0">
                            <h4 className="font-bold text-gray-900 mb-1">
                              {kpi.name}
                            </h4>
                            <p className="text-sm text-gray-500">
                              {kpi.value ?? 0} / {kpi.target ?? "-"} {kpi.unit}
                            </p>
                            <div className="flex items-center gap-1 mt-2">
                              {pct >= 75 ? (
                                <ArrowUpRight className="w-3.5 h-3.5 text-emerald-500" />
                              ) : (
                                <ArrowDownRight className="w-3.5 h-3.5 text-amber-500" />
                              )}
                              <span
                                className={`text-xs font-medium ${pct >= 75 ? "text-emerald-600" : "text-amber-600"}`}
                              >
                                {pct >= 75
                                  ? t("strategic.on_track", "On Track")
                                  : t(
                                      "strategic.needs_attention",
                                      "Needs Attention",
                                    )}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
              {(!kpis || kpis.length === 0) && (
                <div className="py-12 text-center text-gray-400 italic border-2 border-dashed border-gray-100 rounded-3xl">
                  <Gauge className="w-10 h-10 mx-auto mb-3 opacity-20" />
                  {t(
                    "strategic.no_kpi_dashboard_data",
                    "No KPI data available for dashboards.",
                  )}
                </div>
              )}
            </div>
          </>
        );
      case "metrics":
      default:
        return (
          <>
            <div className="flex items-center justify-between mb-2 shrink-0">
              <h1 className="text-2xl md:text-3xl font-black text-gray-900">
                {t("subnav.kpis")}
              </h1>
              <button
                type="button"
                onClick={openCreate}
                className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />{" "}
                {t("strategic.new_kpi", "New KPI")}
              </button>
            </div>
            <p className="text-gray-500 mb-6 md:mb-8 text-sm md:text-base xl:text-lg shrink-0">
              {t("strategic.monitor_kpis")}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {kpis?.map((kpi: AdminKpi) => (
                <div
                  key={kpi.id}
                  className="bg-gray-50 border border-gray-100 rounded-2xl p-6 hover:shadow-md transition-shadow group relative"
                >
                  <div className="absolute top-3 inset-e-3 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => openEdit(kpi)}
                      type="button"
                      aria-label={t("common.edit")}
                      className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(kpi.id)}
                      type="button"
                      aria-label={t("common.delete")}
                      className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex justify-between items-start mb-4">
                    <h3 className="font-bold text-gray-900">{kpi.name}</h3>
                    <ArrowUpRight className="w-4 h-4 text-emerald-500" />
                  </div>
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-bold text-indigo-600">
                      {kpi.value ?? 0}
                    </span>
                    <span className="text-sm text-gray-500">{kpi.unit}</span>
                  </div>
                  <div className="mt-4 w-full bg-gray-200 rounded-full h-1.5">
                    <div
                      className="bg-indigo-600 h-1.5 rounded-full"
                      style={{
                        width: `${Math.min(((kpi.value || 0) / (kpi.target || 1)) * 100, 100)}%`,
                      }}
                    />
                  </div>
                  <div className="flex justify-between mt-2 text-xs text-gray-500">
                    <span>
                      {t("strategic.target")}: {kpi.target ?? "-"} {kpi.unit}
                    </span>
                    <span>
                      {Math.round(((kpi.value || 0) / (kpi.target || 1)) * 100)}
                      %
                    </span>
                  </div>
                </div>
              ))}
              {(!kpis || kpis.length === 0) && (
                <div className="col-span-full py-12 text-center text-gray-500 italic border border-dashed rounded-2xl">
                  {t("strategic.no_kpis")}
                </div>
              )}
            </div>
          </>
        );
    }
  };

  if (isError) {
    return (
      <ErrorState
        message={t("strategic.kpis_load_failed", "Failed to load KPIs.")}
        onRetry={() => {
          void refetchKpis();
          void refetchAllKpis();
        }}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <SummaryChipStrip
        items={[
          {
            key: "total",
            label: t("strategic.total_kpis", "Total KPIs"),
            value: summary.total,
            icon: Gauge,
            iconClassName: "text-indigo-600",
            iconContainerClassName: "bg-indigo-50",
            surfaceClassName: "ring-indigo-100",
          },
          {
            key: "track",
            label: t("strategic.on_track", "On Track"),
            value: summary.onTrack,
            icon: CheckCircle,
            iconClassName: "text-emerald-600",
            iconContainerClassName: "bg-emerald-50",
            surfaceClassName: "ring-emerald-100",
          },
          {
            key: "risk",
            label: t("strategic.at_risk", "At Risk"),
            value: summary.atRisk,
            icon: AlertTriangle,
            iconClassName: "text-amber-600",
            iconContainerClassName: "bg-amber-50",
            surfaceClassName: "ring-amber-100",
          },
          {
            key: "progress",
            label: t("strategic.avg_progress", "Avg Progress"),
            value: `${summary.avgProgress}%`,
            icon: TrendingUp,
            iconClassName: "text-violet-600",
            iconContainerClassName: "bg-violet-50",
            surfaceClassName: "ring-violet-100",
          },
        ]}
        leading={(
          <>
            {(
              [
                {
                  key: "metrics",
                  label: t("subnav.metrics", "Metrics"),
                  icon: TrendingUp,
                },
                {
                  key: "targets",
                  label: t("strategic.targets", "Targets"),
                  icon: Activity,
                },
                {
                  key: "dashboards",
                  label: t("strategic.dashboards", "Dashboards"),
                  icon: BarChart2,
                },
              ] as const
            ).map((tab) => (
              <button
                key={tab.key}
                type="button"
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
            {categoryOptions.length > 0 ? (
              <>
                <label htmlFor="kpi-category-filter" className="sr-only">
                  {t("strategic.category", "Category")}
                </label>
                <select
                  id="kpi-category-filter"
                  value={categoryFilter}
                  onChange={(event) => setCategoryFilter(event.target.value)}
                  className="rounded-full border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 transition-all hover:bg-gray-100 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">
                    {t("strategic.all_categories", "All Categories")}
                  </option>
                  {categoryOptions.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </>
            ) : null}
          </>
        )}
      />

      {/* Content Card */}
      <div className="flex-1 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-y-auto">
        {renderContent()}
      </div>

      {showModal && (
        <div
          ref={overlayRef}
          onClick={(e) =>
            e.target === overlayRef.current && closeModal()
          }
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">
                {editTarget
                  ? t("strategic.edit_kpi", "Edit KPI")
                  : t("strategic.new_kpi", "New KPI")}
              </h2>
              <button
                type="button"
                onClick={() => closeModal()}
                disabled={isPending}
                aria-label={t("common.close", "Close")}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Name *
                </label>
                <input
                  ref={firstInputRef}
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    {t("strategic.current_value", "Current Value")}
                  </label>
                  <input
                    type="number"
                    value={formValue}
                    onChange={(e) => setFormValue(e.target.value)}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    {t("strategic.target", "Target")}
                  </label>
                  <input
                    type="number"
                    value={formTarget}
                    onChange={(e) => setFormTarget(e.target.value)}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    {t("strategic.unit", "Unit")}
                  </label>
                  <input
                    type="text"
                    value={formUnit}
                    onChange={(e) => setFormUnit(e.target.value)}
                    placeholder="e.g. %, students"
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    {t("strategic.category", "Category")}
                  </label>
                  <input
                    type="text"
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    placeholder="e.g. academic"
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => closeModal()}
                  disabled={isPending}
                  className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200"
                >
                  {t("common.cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all disabled:opacity-50"
                >
                  {isPending
                    ? t("common.saving", "Saving...")
                    : editTarget
                      ? t("common.update", "Update")
                      : t("common.create", "Create")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("strategic.delete_kpi", "Delete KPI")}
        message={t(
          "strategic.delete_kpi_confirm",
          "Are you sure you want to delete this KPI?",
        )}
        confirmLabel={t("common.delete")}
        variant="danger"
        loading={deleteKPI.isPending}
        onConfirm={() => {
          if (deleteTarget)
            deleteKPI.mutate(deleteTarget, {
              onSuccess: () => {
                setDeleteTarget(null);
                toast.success(t("strategic.kpi_deleted", "KPI deleted"));
              },
              onError: (error: Error) =>
                toast.error(
                  getErrorMessage(
                    error,
                    t("strategic.kpi_delete_failed", "Failed to delete KPI"),
                  ),
                ),
            });
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
