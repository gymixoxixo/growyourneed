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
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  useCreateKPI,
  useDeleteKPI,
  useKPIs,
  useUpdateKPI,
} from "../../../../hooks/admin-school/useKPIs";
import type { KPI } from "../../../../types";

type KpiTab = "metrics" | "targets" | "dashboards";

const CATEGORY_COLORS: Record<string, string> = {
  academic: "bg-indigo-50 text-indigo-700 border-indigo-200",
  financial: "bg-emerald-50 text-emerald-700 border-emerald-200",
  operational: "bg-blue-50 text-blue-700 border-blue-200",
  hr: "bg-purple-50 text-purple-700 border-purple-200",
  student: "bg-amber-50 text-amber-700 border-amber-200",
};

export default function KPIs() {
  const { t } = useTranslation();
  const { data: kpis, isLoading, isError } = useKPIs();
  const createKPI = useCreateKPI();
  const updateKPI = useUpdateKPI();
  const deleteKPI = useDeleteKPI();
  const [activeTab, setActiveTab] = useState<KpiTab>("metrics");
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<KPI | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formValue, setFormValue] = useState("");
  const [formTarget, setFormTarget] = useState("");
  const [formUnit, setFormUnit] = useState("");
  const [formCategory, setFormCategory] = useState("");
  const overlayRef = useRef<HTMLDivElement>(null);
  const firstInputRef = useRef<HTMLInputElement>(null);

  const openCreate = () => {
    setEditTarget(null);
    setFormName("");
    setFormValue("");
    setFormTarget("");
    setFormUnit("");
    setFormCategory("");
    setShowModal(true);
  };
  const openEdit = (k: KPI) => {
    setEditTarget(k);
    setFormName(k.name);
    setFormValue(String(k.value ?? ""));
    setFormTarget(String(k.target ?? ""));
    setFormUnit(k.unit || "");
    setFormCategory(k.category || "");
    setShowModal(true);
  };
  useEffect(() => {
    if (showModal) setTimeout(() => firstInputRef.current?.focus(), 100);
  }, [showModal]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      toast.error("Name is required");
      return;
    }
    const payload = {
      name: formName,
      value: formValue ? Number(formValue) : undefined,
      target: formTarget ? Number(formTarget) : undefined,
      unit: formUnit || undefined,
      category: formCategory || undefined,
    };
    if (editTarget) {
      updateKPI.mutate(
        { id: editTarget.id, ...payload },
        {
          onSuccess: () => {
            setShowModal(false);
            toast.success("KPI updated");
          },
          onError: () => toast.error("Failed to update"),
        },
      );
    } else {
      createKPI.mutate(payload, {
        onSuccess: () => {
          setShowModal(false);
          toast.success("KPI created");
        },
        onError: () => toast.error("Failed to create"),
      });
    }
  };

  const isPending = createKPI.isPending || updateKPI.isPending;

  const grouped = useMemo(() => {
    const groups: Record<string, KPI[]> = {};
    kpis?.forEach((kpi) => {
      const cat = (kpi.category || "general").toLowerCase();
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(kpi);
    });
    return groups;
  }, [kpis]);

  const summary = useMemo(() => {
    if (!kpis || kpis.length === 0)
      return { total: 0, onTrack: 0, atRisk: 0, avgProgress: 0 };
    let onTrack = 0,
      totalPct = 0;
    kpis.forEach((k) => {
      const pct = k.target ? ((k.value || 0) / k.target) * 100 : 0;
      totalPct += pct;
      if (pct >= 75) onTrack++;
    });
    return {
      total: kpis.length,
      onTrack,
      atRisk: kpis.length - onTrack,
      avgProgress: Math.round(totalPct / kpis.length),
    };
  }, [kpis]);

  const renderContent = () => {
    if (isLoading)
      return (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
        </div>
      );
    if (isError) return <ErrorState />;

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
                  Targets vs Actuals
                </h1>
                <p className="text-xs text-gray-400">
                  Compare current performance against set targets
                </p>
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
              <table className="w-full text-start">
                <thead className="bg-gray-50/50 sticky top-0">
                  <tr>
                    <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100">
                      KPI
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100">
                      Category
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100 text-end">
                      Actual
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100 text-end">
                      Target
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100">
                      Progress
                    </th>
                    <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100 text-end">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {kpis?.map((kpi: KPI) => {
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
                          {kpi.target ?? "—"}{" "}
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
                              On Track
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              At Risk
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
                        No KPI targets defined.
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
              KPI Dashboard
            </h1>
            <p className="text-gray-500 mb-6 text-sm shrink-0">
              Visual overview of key performance indicators
            </p>

            {/* Summary stats */}
            <div className="grid grid-cols-4 gap-3 mb-6 shrink-0">
              <div className="p-4 bg-indigo-50 rounded-2xl text-center">
                <p className="text-2xl font-bold text-indigo-900">
                  {summary.total}
                </p>
                <p className="text-xs text-indigo-600 font-medium">
                  Total KPIs
                </p>
              </div>
              <div className="p-4 bg-emerald-50 rounded-2xl text-center">
                <p className="text-2xl font-bold text-emerald-900">
                  {summary.onTrack}
                </p>
                <p className="text-xs text-emerald-600 font-medium">On Track</p>
              </div>
              <div className="p-4 bg-amber-50 rounded-2xl text-center">
                <p className="text-2xl font-bold text-amber-900">
                  {summary.atRisk}
                </p>
                <p className="text-xs text-amber-600 font-medium">At Risk</p>
              </div>
              <div className="p-4 bg-purple-50 rounded-2xl text-center">
                <p className="text-2xl font-bold text-purple-900">
                  {summary.avgProgress}%
                </p>
                <p className="text-xs text-purple-600 font-medium">
                  Avg Progress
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
                    {items.map((kpi: KPI) => {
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
                              {kpi.value ?? 0} / {kpi.target ?? "—"} {kpi.unit}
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
                                {pct >= 75 ? "On Track" : "Needs Attention"}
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
                  No KPI data available for dashboards.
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
                onClick={openCreate}
                className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all flex items-center gap-2"
              >
                <Plus className="w-4 h-4" /> New KPI
              </button>
            </div>
            <p className="text-gray-500 mb-6 md:mb-8 text-sm md:text-base xl:text-lg shrink-0">
              {t("strategic.monitor_kpis")}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {kpis?.map((kpi: KPI) => (
                <div
                  key={kpi.id}
                  className="bg-gray-50 border border-gray-100 rounded-2xl p-6 hover:shadow-md transition-shadow group relative"
                >
                  <div className="absolute top-3 inset-e-3 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => openEdit(kpi)}
                      className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(kpi.id)}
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
                      {t("strategic.target")}: {kpi.target ?? "—"} {kpi.unit}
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
            <p className="text-xs font-medium text-white/70 mb-1">Total KPIs</p>
            <p className="text-2xl font-bold">{summary.total}</p>
          </div>
          <Gauge className="absolute bottom-3 inset-e-3 w-8 h-8 text-white/20" />
        </div>
        <div className="bg-linear-to-br from-emerald-500 to-emerald-700 rounded-2xl p-5 text-white shadow-lg shadow-emerald-500/20 relative overflow-hidden">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <p className="text-xs font-medium text-white/70 mb-1">On Track</p>
            <p className="text-2xl font-bold">{summary.onTrack}</p>
          </div>
          <CheckCircle className="absolute bottom-3 inset-e-3 w-8 h-8 text-white/20" />
        </div>
        <div className="bg-linear-to-br from-amber-500 to-amber-700 rounded-2xl p-5 text-white shadow-lg shadow-amber-500/20 relative overflow-hidden">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <p className="text-xs font-medium text-white/70 mb-1">At Risk</p>
            <p className="text-2xl font-bold">{summary.atRisk}</p>
          </div>
          <AlertTriangle className="absolute bottom-3 inset-e-3 w-8 h-8 text-white/20" />
        </div>
        <div className="bg-linear-to-br from-purple-500 to-purple-700 rounded-2xl p-5 text-white shadow-lg shadow-purple-500/20 relative overflow-hidden">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <p className="text-xs font-medium text-white/70 mb-1">
              Avg Progress
            </p>
            <p className="text-2xl font-bold">{summary.avgProgress}%</p>
          </div>
          <TrendingUp className="absolute bottom-3 inset-e-3 w-8 h-8 text-white/20" />
        </div>
      </div>

      {/* Inline Pill Tabs */}
      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {(
          [
            { key: "metrics", label: "Metrics", icon: TrendingUp },
            { key: "targets", label: "Targets", icon: Activity },
            { key: "dashboards", label: "Dashboards", icon: BarChart2 },
          ] as const
        ).map((tab) => (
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
      <div className="flex-1 bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-y-auto">
        {renderContent()}
      </div>

      {showModal && (
        <div
          ref={overlayRef}
          onClick={(e) =>
            e.target === overlayRef.current && setShowModal(false)
          }
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900">
                {editTarget ? "Edit KPI" : "New KPI"}
              </h2>
              <button
                onClick={() => setShowModal(false)}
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
                    Current Value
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
                    Target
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
                    Unit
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
                    Category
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
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all disabled:opacity-50"
                >
                  {isPending ? "Saving..." : editTarget ? "Update" : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete KPI"
        message="Are you sure you want to delete this KPI?"
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => {
          if (deleteTarget)
            deleteKPI.mutate(deleteTarget, {
              onSuccess: () => {
                setDeleteTarget(null);
                toast.success("KPI deleted");
              },
            });
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
