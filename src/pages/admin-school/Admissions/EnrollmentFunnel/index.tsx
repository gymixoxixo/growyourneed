import {
  ChevronRight,
  Edit2,
  Filter,
  Plus,
  Trash2,
  TrendingUp,
  X,
} from "lucide-react";
import { isAxiosError } from "axios";
import { useState } from "react";
import { motion } from "motion/react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import type {
  AdminEnrollmentLeadSource,
  AdminEnrollmentLeadStage,
} from "../../../../../shared/admin-enrollment-funnel";
import {
  adminEnrollmentLeadSources,
  adminEnrollmentLeadStages,
} from "../../../../../shared/admin-enrollment-funnel";
import {
  type EnrollmentLead,
  useCreateEnrollmentLead,
  useDeleteEnrollmentLead,
  useEnrollmentFunnelStats,
  useEnrollmentLeads,
  useUpdateEnrollmentLead,
} from "../../../../hooks/admin-school/useAdminEnrollmentFunnel";

const STAGE_STYLE: Record<AdminEnrollmentLeadStage, string> = {
  inquiry: "bg-gray-100 text-gray-600",
  contacted: "bg-blue-50 text-blue-600",
  toured: "bg-purple-50 text-purple-600",
  applied: "bg-amber-50 text-amber-600",
  enrolled: "bg-green-50 text-green-700",
  lost: "bg-red-50 text-red-600",
};

function getErrorMessage(error: Error, fallback: string): string {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }
  return error.message || fallback;
}

export default function EnrollmentFunnel() {
  const { t } = useTranslation();
  const [stageFilter, setStageFilter] = useState<
    "" | AdminEnrollmentLeadStage
  >("");
  const [sourceFilter, setSourceFilter] = useState<
    "" | AdminEnrollmentLeadSource
  >("");
  const {
    data: leads = [],
    isLoading: leadsLoading,
    isError: leadsError,
    refetch: refetchLeads,
  } = useEnrollmentLeads({
    stage: stageFilter || undefined,
    source: sourceFilter || undefined,
  });
  const {
    data: stats,
    isLoading: statsLoading,
    isError: statsError,
    refetch: refetchStats,
  } = useEnrollmentFunnelStats();
  const createLead = useCreateEnrollmentLead();
  const updateLead = useUpdateEnrollmentLead();
  const deleteLead = useDeleteEnrollmentLead();

  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<EnrollmentLead | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [gradeLevel, setGradeLevel] = useState("");
  const [stage, setStage] = useState<AdminEnrollmentLeadStage>("inquiry");
  const [source, setSource] = useState<"" | AdminEnrollmentLeadSource>("");
  const [notes, setNotes] = useState("");
  const savingLead = createLead.isPending || updateLead.isPending;
  const isLoading = leadsLoading || statsLoading;
  const isError = leadsError || statsError;

  const closeModal = (force = false) => {
    if (!force && savingLead) return;
    setShowModal(false);
  };

  const openCreate = () => {
    setEditTarget(null);
    setName("");
    setEmail("");
    setPhone("");
    setGradeLevel("");
    setStage("inquiry");
    setSource("");
    setNotes("");
    setShowModal(true);
  };

  const openEdit = (lead: EnrollmentLead) => {
    setEditTarget(lead);
    setName(lead.name);
    setEmail(lead.email ?? "");
    setPhone(lead.phone ?? "");
    setGradeLevel(lead.grade_level ?? "");
    setStage(lead.stage);
    setSource(lead.source ?? "");
    setNotes(lead.notes ?? "");
    setShowModal(true);
  };

  const stageLabel = (nextStage: AdminEnrollmentLeadStage) =>
    t(`funnel.stage_${nextStage}`, nextStage.charAt(0).toUpperCase() + nextStage.slice(1));

  const sourceLabel = (nextSource: AdminEnrollmentLeadSource) =>
    t(`funnel.source_${nextSource}`, nextSource.charAt(0).toUpperCase() + nextSource.slice(1));

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error(t("funnel.fill_required", "Fill in all required fields"));
      return;
    }
    try {
      if (editTarget) {
        await updateLead.mutateAsync({
          id: editTarget.id,
          name: name.trim(),
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
          grade_level: gradeLevel.trim() || undefined,
          stage,
          source: source || undefined,
          notes: notes.trim() || undefined,
        });
        toast.success(t("funnel.updated", "Lead updated"));
      } else {
        await createLead.mutateAsync({
          name: name.trim(),
          email: email.trim() || undefined,
          phone: phone.trim() || undefined,
          grade_level: gradeLevel.trim() || undefined,
          stage,
          source: source || undefined,
          notes: notes.trim() || undefined,
        });
        toast.success(t("funnel.created", "Lead created"));
      }
      closeModal(true);
    } catch (error) {
      const fallback = t("funnel.save_error", "Could not save lead");
      toast.error(
        error instanceof Error ? getErrorMessage(error, fallback) : fallback,
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteLead.mutateAsync(deleteTarget);
      toast.success(t("funnel.deleted", "Lead deleted"));
      setDeleteTarget(null);
    } catch (error) {
      const fallback = t("funnel.delete_error", "Could not delete lead");
      toast.error(
        error instanceof Error ? getErrorMessage(error, fallback) : fallback,
      );
    }
  };

  if (isError) {
    return (
      <ErrorState
        message={t(
          "funnel.load_failed",
          "Failed to load enrollment funnel.",
        )}
        onRetry={() => {
          void refetchLeads();
          void refetchStats();
        }}
      />
    );
  }

  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, type: "spring", bounce: 0.18 }} className="flex-1 p-4 md:p-6">
      {/* Funnel Stats */}
      {stats && (
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-3">
            <TrendingUp className="w-4 h-4 text-indigo-600" />
            <p className="text-sm font-medium text-gray-700">
              {t("funnel.conversion_rate", "Conversion Rate")}:{" "}
              <span className="text-indigo-600 font-bold">
                {stats.conversion_rate}%
              </span>
              <span className="text-gray-400 mx-2">/</span>
              {t("funnel.total_leads", "Total Leads")}:{" "}
              <span className="font-bold text-gray-800">{stats.total}</span>
            </p>
          </div>
          <div className="flex items-center gap-1 flex-wrap">
            {adminEnrollmentLeadStages
              .filter((s) => s !== "lost")
              .map((s, i, arr) => (
              <div key={s} className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setStageFilter(stageFilter === s ? "" : s)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${stageFilter === s ? "ring-2 ring-indigo-500" : ""} ${STAGE_STYLE[s]}`}
                >
                  {stageLabel(s)}{" "}
                  <span className="font-bold">{stats.by_stage[s] ?? 0}</span>
                </button>
                {i < arr.length - 1 && (
                  <ChevronRight className="w-3 h-3 text-gray-400" />
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                setStageFilter(stageFilter === "lost" ? "" : "lost")
              }
              className={`px-3 py-1.5 rounded-xl text-xs font-medium ml-2 cursor-pointer ${stageFilter === "lost" ? "ring-2 ring-red-400" : ""} ${STAGE_STYLE.lost}`}
            >
              {stageLabel("lost")}{" "}
              <span className="font-bold">{stats.by_stage["lost"] ?? 0}</span>
            </button>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Filter className="w-5 h-5 text-indigo-600" />
          <h2 className="font-semibold text-gray-800">
            {t("funnel.title", "Enrollment Funnel")}
          </h2>
          <span className="text-xs text-gray-400">({leads.length})</span>
        </div>
        <div className="flex items-center gap-2">
          {(stageFilter || sourceFilter) && (
            <button
              type="button"
              onClick={() => {
                setStageFilter("");
                setSourceFilter("");
              }}
              className="text-xs text-gray-500 hover:text-gray-700 flex items-center gap-1 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              {t("common.clear_filter", "Clear Filter")}
            </button>
          )}
          <select
            value={sourceFilter}
            onChange={(event) => {
              const nextSource = adminEnrollmentLeadSources.find(
                (candidate) => candidate === event.target.value,
              );
              setSourceFilter(nextSource ?? "");
            }}
            className="px-3 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 bg-white focus:outline-none focus:border-indigo-500"
            aria-label={t("funnel.source_filter", "Source filter")}
          >
            <option value="">
              {t("funnel.all_sources", "All Sources")}
            </option>
            {adminEnrollmentLeadSources.map((leadSource) => (
              <option key={leadSource} value={leadSource}>
                {sourceLabel(leadSource)}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t("funnel.new_lead", "New Lead")}
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-24">
          <div className="w-8 h-8 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : leads.length === 0 ? (
        <div className="flex flex-col items-center py-20 text-gray-400 gap-2">
          <Filter className="w-10 h-10 text-gray-200" />
          <p className="text-sm">{t("funnel.no_leads", "No leads found")}</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-100 overflow-x-auto shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-100">
              <tr>
                {[
                  t("funnel.contact", "Contact"),
                  t("funnel.grade", "Grade"),
                  t("funnel.stage", "Stage"),
                  t("funnel.source", "Source"),
                  t("funnel.date", "Date"),
                  t("funnel.actions", "Actions"),
                ].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 text-start text-xs font-medium text-gray-500 uppercase"
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {leads.map((lead) => (
                <tr
                  key={lead.id}
                  className="hover:bg-gray-50 transition-colors"
                >
                  <td className="px-4 py-3 font-medium text-gray-800">
                    <p className="text-gray-700">{lead.name}</p>
                    {lead.email && (
                      <p className="text-xs text-gray-400">{lead.email}</p>
                    )}
                  </td>
                  <td className="px-4 py-3 text-gray-600">
                    {lead.grade_level || "-"}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${STAGE_STYLE[lead.stage] ?? ""}`}
                    >
                      {stageLabel(lead.stage)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-500">
                    {lead.source ? sourceLabel(lead.source) : "-"}
                  </td>
                  <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                    {new Date(lead.created_at).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(lead)}
                        aria-label={t("common.edit", "Edit")}
                        className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(lead.id)}
                        aria-label={t("common.delete", "Delete")}
                        className="p-1.5 rounded-lg hover:bg-red-50 text-red-400 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Save Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 sticky top-0 bg-white">
              <h3 className="font-semibold text-gray-800">
                {editTarget
                  ? t("funnel.edit_lead", "Edit Lead")
                  : t("funnel.new_lead", "New Lead")}
              </h3>
              <button
                type="button"
                onClick={() => closeModal()}
                disabled={savingLead}
                aria-label={t("common.close", "Close")}
                className="text-gray-400 hover:text-gray-600 cursor-pointer disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("funnel.name", "Contact Name")} *
                  </label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("funnel.grade_level", "Grade Level")}
                  </label>
                  <input
                    value={gradeLevel}
                    onChange={(e) => setGradeLevel(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("funnel.email", "Email")}
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("funnel.phone", "Phone")}
                  </label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("funnel.stage", "Stage")}
                  </label>
                  <select
                    value={stage}
                    onChange={(e) => {
                      const nextStage = adminEnrollmentLeadStages.find(
                        (candidate) => candidate === e.target.value,
                      );
                      if (nextStage) setStage(nextStage);
                    }}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  >
                    {adminEnrollmentLeadStages.map((s) => (
                      <option key={s} value={s}>
                        {stageLabel(s)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-medium text-gray-500 mb-1 block">
                    {t("funnel.source", "Source")}
                  </label>
                  <select
                    value={source}
                    onChange={(e) => {
                      const nextSource = adminEnrollmentLeadSources.find(
                        (candidate) => candidate === e.target.value,
                      );
                      setSource(nextSource ?? "");
                    }}
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500"
                  >
                    <option value="">
                      {t("funnel.select_source", "Select source")}
                    </option>
                    {adminEnrollmentLeadSources.map((leadSource) => (
                      <option key={leadSource} value={leadSource}>
                        {sourceLabel(leadSource)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="text-xs font-medium text-gray-500 mb-1 block">
                  {t("funnel.notes", "Notes")}
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-indigo-500 resize-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 px-6 pb-5">
              <button
                type="button"
                onClick={() => closeModal()}
                disabled={savingLead}
                className="px-4 py-2 rounded-xl border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 cursor-pointer disabled:opacity-50"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="button"
                onClick={handleSave}
                disabled={savingLead}
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 disabled:opacity-60 cursor-pointer"
              >
                {t("common.save", "Save")}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("funnel.confirm_delete_title", "Delete Lead?")}
        message={t(
          "funnel.delete_confirm",
          "Delete this enrollment lead? This cannot be undone.",
        )}
        loading={deleteLead.isPending}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
