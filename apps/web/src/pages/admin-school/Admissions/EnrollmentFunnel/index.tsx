import { isAxiosError } from "axios";
import type { TFunction } from "i18next";
import { ChevronRight, Edit2, Filter, Plus, Trash2, TrendingUp, X } from "lucide-react";
import { motion } from "motion/react";
import { type FormEvent, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import type {
  AdminEnrollmentLeadCreatePayload,
  AdminEnrollmentLeadSource,
  AdminEnrollmentLeadStage,
} from "../../../../../shared/admin-enrollment-funnel";
import {
  adminEnrollmentLeadSources,
  adminEnrollmentLeadStages,
} from "../../../../../shared/admin-enrollment-funnel";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  type EnrollmentLead,
  useCreateEnrollmentLead,
  useDeleteEnrollmentLead,
  useEnrollmentFunnelStats,
  useEnrollmentLeads,
  useUpdateEnrollmentLead,
} from "../../../../hooks/admin-school/useAdminEnrollmentFunnel";

type LeadStageFilter = "" | AdminEnrollmentLeadStage;
type LeadSourceFilter = "" | AdminEnrollmentLeadSource;
type SaveOutcome = "created" | "updated";

type LeadFormState = {
  name: string;
  email: string;
  phone: string;
  gradeLevel: string;
  stage: AdminEnrollmentLeadStage;
  source: LeadSourceFilter;
  notes: string;
};

type LeadFormField = keyof LeadFormState;

const STAGE_STYLE: Record<AdminEnrollmentLeadStage, string> = {
  inquiry: "bg-gray-100 text-gray-600",
  contacted: "bg-blue-50 text-blue-600",
  toured: "bg-purple-50 text-purple-600",
  applied: "bg-amber-50 text-amber-600",
  enrolled: "bg-green-50 text-green-700",
  lost: "bg-red-50 text-red-600",
};

const emptyForm: LeadFormState = {
  name: "",
  email: "",
  phone: "",
  gradeLevel: "",
  stage: "inquiry",
  source: "",
  notes: "",
};

function getErrorMessage(error: Error, fallback: string): string {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }
  return error.message || fallback;
}

function createEmptyForm(): LeadFormState {
  return { ...emptyForm };
}

function leadToForm(lead: EnrollmentLead): LeadFormState {
  return {
    name: lead.name,
    email: lead.email ?? "",
    phone: lead.phone ?? "",
    gradeLevel: lead.grade_level ?? "",
    stage: lead.stage,
    source: lead.source ?? "",
    notes: lead.notes ?? "",
  };
}

function buildLeadPayload(form: LeadFormState): AdminEnrollmentLeadCreatePayload {
  return {
    name: form.name.trim(),
    email: form.email.trim() || undefined,
    phone: form.phone.trim() || undefined,
    grade_level: form.gradeLevel.trim() || undefined,
    stage: form.stage,
    source: form.source || undefined,
    notes: form.notes.trim() || undefined,
  };
}

function toLeadStage(value: string): AdminEnrollmentLeadStage {
  return adminEnrollmentLeadStages.find((stage) => stage === value) ?? "inquiry";
}

function toLeadSource(value: string): LeadSourceFilter {
  return adminEnrollmentLeadSources.find((source) => source === value) ?? "";
}

export default function EnrollmentFunnel() {
  const controller = useEnrollmentFunnelController();

  if (controller.isError) {
    return (
      <ErrorState
        message={controller.t("funnel.load_failed", "Failed to load enrollment funnel.")}
        onRetry={controller.retryFunnel}
      />
    );
  }

  return <EnrollmentFunnelWorkspace controller={controller} />;
}

function useEnrollmentFunnelController() {
  const { t } = useTranslation();
  const [stageFilter, setStageFilter] = useState<LeadStageFilter>("");
  const [sourceFilter, setSourceFilter] = useState<LeadSourceFilter>("");
  const labels = useLeadLabels(t);
  const queryState = useEnrollmentFunnelQueries(stageFilter, sourceFilter);
  const modalState = useLeadModalState();
  const saveState = useLeadSaveAction(t, modalState);
  const deleteState = useLeadDeleteAction(t, modalState.deleteTarget, modalState.setDeleteTarget);
  const clearFilters = () => {
    setStageFilter("");
    setSourceFilter("");
  };

  return {
    t,
    stageFilter,
    setStageFilter,
    sourceFilter,
    setSourceFilter,
    clearFilters,
    ...labels,
    ...queryState,
    ...modalState,
    ...saveState,
    ...deleteState,
  };
}

function useEnrollmentFunnelQueries(stageFilter: LeadStageFilter, sourceFilter: LeadSourceFilter) {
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
  const retryFunnel = async () => {
    await Promise.all([refetchLeads(), refetchStats()]);
  };

  return {
    leads,
    stats,
    isLoading: leadsLoading || statsLoading,
    isError: leadsError || statsError,
    retryFunnel,
  };
}

function useLeadLabels(t: TFunction) {
  const stageLabel = (nextStage: AdminEnrollmentLeadStage) =>
    t(`funnel.stage_${nextStage}`, nextStage.charAt(0).toUpperCase() + nextStage.slice(1));
  const sourceLabel = (nextSource: AdminEnrollmentLeadSource) =>
    t(`funnel.source_${nextSource}`, nextSource.charAt(0).toUpperCase() + nextSource.slice(1));

  return { stageLabel, sourceLabel };
}

function useLeadModalState() {
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<EnrollmentLead | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [form, setForm] = useState<LeadFormState>(createEmptyForm);
  const closeModal = () => {
    setShowModal(false);
  };
  const openCreate = () => {
    setEditTarget(null);
    setForm(createEmptyForm());
    setShowModal(true);
  };
  const openEdit = (lead: EnrollmentLead) => {
    setEditTarget(lead);
    setForm(leadToForm(lead));
    setShowModal(true);
  };
  const updateFormField = (field: LeadFormField, value: string) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  return {
    showModal,
    editTarget,
    deleteTarget,
    form,
    closeModal,
    openCreate,
    openEdit,
    updateFormField,
    setDeleteTarget,
  };
}

function useLeadSaveAction(t: TFunction, modalState: ReturnType<typeof useLeadModalState>) {
  const createLead = useCreateEnrollmentLead();
  const updateLead = useUpdateEnrollmentLead();
  const savingLead = createLead.isPending || updateLead.isPending;
  const saveLead = async (payload: AdminEnrollmentLeadCreatePayload): Promise<SaveOutcome> => {
    if (modalState.editTarget) {
      await updateLead.mutateAsync({ id: modalState.editTarget.id, ...payload });
      return "updated";
    }
    await createLead.mutateAsync(payload);
    return "created";
  };
  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payload = buildLeadPayload(modalState.form);
    if (!payload.name) {
      toast.error(t("funnel.fill_required", "Fill in all required fields"));
      return;
    }
    try {
      const outcome = await saveLead(payload);
      toast.success(getSaveSuccessMessage(t, outcome));
      modalState.closeModal();
    } catch (error) {
      const fallback = t("funnel.save_error", "Could not save lead");
      toast.error(error instanceof Error ? getErrorMessage(error, fallback) : fallback);
    }
  };

  return { handleSave, savingLead };
}

function useLeadDeleteAction(
  t: TFunction,
  deleteTarget: string | null,
  setDeleteTarget: (target: string | null) => void,
) {
  const deleteLead = useDeleteEnrollmentLead();
  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteLead.mutateAsync(deleteTarget);
      toast.success(t("funnel.deleted", "Lead deleted"));
      setDeleteTarget(null);
    } catch (error) {
      const fallback = t("funnel.delete_error", "Could not delete lead");
      toast.error(error instanceof Error ? getErrorMessage(error, fallback) : fallback);
    }
  };

  return { deleteLead, handleDelete };
}

function getSaveSuccessMessage(t: TFunction, outcome: SaveOutcome) {
  return outcome === "updated"
    ? t("funnel.updated", "Lead updated")
    : t("funnel.created", "Lead created");
}

type EnrollmentFunnelController = ReturnType<typeof useEnrollmentFunnelController>;

function EnrollmentFunnelWorkspace({ controller }: { controller: EnrollmentFunnelController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 p-4 md:p-6"
    >
      <FunnelStats controller={controller} />
      <FunnelHeader controller={controller} />
      <LeadsContent controller={controller} />
      <LeadEditorModal controller={controller} />
      <LeadDeleteConfirm controller={controller} />
    </motion.div>
  );
}

function FunnelStats({ controller }: { controller: EnrollmentFunnelController }) {
  if (!controller.stats) {
    return null;
  }

  return (
    <div className="mb-6">
      <div className="mb-3 flex items-center gap-2">
        <TrendingUp className="h-4 w-4 text-indigo-600" />
        <p className="text-sm font-medium text-gray-700">
          {controller.t("funnel.conversion_rate", "Conversion Rate")}:{" "}
          <span className="font-bold text-indigo-600">{controller.stats.conversion_rate}%</span>
          <span className="mx-2 text-gray-400">/</span>
          {controller.t("funnel.total_leads", "Total Leads")}:{" "}
          <span className="font-bold text-gray-800">{controller.stats.total}</span>
        </p>
      </div>
      <FunnelStageFilters controller={controller} />
    </div>
  );
}

function FunnelStageFilters({ controller }: { controller: EnrollmentFunnelController }) {
  const flowStages = adminEnrollmentLeadStages.filter((stage) => stage !== "lost");
  return (
    <div className="flex flex-wrap items-center gap-1">
      {flowStages.map((stage, index) => (
        <FunnelStageFilter
          key={stage}
          stage={stage}
          showArrow={index < flowStages.length - 1}
          controller={controller}
        />
      ))}
      <LostStageFilter controller={controller} />
    </div>
  );
}

function FunnelStageFilter({
  stage,
  showArrow,
  controller,
}: {
  stage: AdminEnrollmentLeadStage;
  showArrow: boolean;
  controller: EnrollmentFunnelController;
}) {
  return (
    <div className="flex items-center gap-1">
      <StageFilterButton stage={stage} controller={controller} />
      {showArrow ? <ChevronRight className="h-3 w-3 text-gray-400" /> : null}
    </div>
  );
}

function LostStageFilter({ controller }: { controller: EnrollmentFunnelController }) {
  const isActive = controller.stageFilter === "lost";
  return (
    <button
      type="button"
      onClick={() => controller.setStageFilter(isActive ? "" : "lost")}
      className={`ml-2 cursor-pointer rounded-xl px-3 py-1.5 text-xs font-medium ${isActive ? "ring-2 ring-red-400" : ""} ${STAGE_STYLE.lost}`}
    >
      {controller.stageLabel("lost")}{" "}
      <span className="font-bold">{controller.stats?.by_stage.lost ?? 0}</span>
    </button>
  );
}

function StageFilterButton({
  stage,
  controller,
}: {
  stage: AdminEnrollmentLeadStage;
  controller: EnrollmentFunnelController;
}) {
  const isActive = controller.stageFilter === stage;
  return (
    <button
      type="button"
      onClick={() => controller.setStageFilter(isActive ? "" : stage)}
      className={`cursor-pointer rounded-xl px-3 py-1.5 text-xs font-medium transition-all ${isActive ? "ring-2 ring-indigo-500" : ""} ${STAGE_STYLE[stage]}`}
    >
      {controller.stageLabel(stage)}{" "}
      <span className="font-bold">{controller.stats?.by_stage[stage] ?? 0}</span>
    </button>
  );
}

function FunnelHeader({ controller }: { controller: EnrollmentFunnelController }) {
  return (
    <div className="mb-4 flex items-center justify-between">
      <div className="flex items-center gap-2">
        <Filter className="h-5 w-5 text-indigo-600" />
        <h2 className="font-semibold text-gray-800">
          {controller.t("funnel.title", "Enrollment Funnel")}
        </h2>
        <span className="text-xs text-gray-400">({controller.leads.length})</span>
      </div>
      <FunnelToolbar controller={controller} />
    </div>
  );
}

function FunnelToolbar({ controller }: { controller: EnrollmentFunnelController }) {
  const hasFilters = Boolean(controller.stageFilter || controller.sourceFilter);
  return (
    <div className="flex items-center gap-2">
      {hasFilters ? <ClearFiltersButton controller={controller} /> : null}
      <SourceFilterSelect controller={controller} />
      <button
        type="button"
        onClick={controller.openCreate}
        className="flex cursor-pointer items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
      >
        <Plus className="h-4 w-4" />
        {controller.t("funnel.new_lead", "New Lead")}
      </button>
    </div>
  );
}

function ClearFiltersButton({ controller }: { controller: EnrollmentFunnelController }) {
  return (
    <button
      type="button"
      onClick={controller.clearFilters}
      className="flex cursor-pointer items-center gap-1 text-xs text-gray-500 hover:text-gray-700"
    >
      <X className="h-3.5 w-3.5" />
      {controller.t("common.clear_filter", "Clear Filter")}
    </button>
  );
}

function SourceFilterSelect({ controller }: { controller: EnrollmentFunnelController }) {
  return (
    <select
      value={controller.sourceFilter}
      onChange={(event) => controller.setSourceFilter(toLeadSource(event.target.value))}
      className="rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-600 focus:border-indigo-500 focus:outline-none"
      aria-label={controller.t("funnel.source_filter", "Source filter")}
    >
      <option value="">{controller.t("funnel.all_sources", "All Sources")}</option>
      {adminEnrollmentLeadSources.map((leadSource) => (
        <option key={leadSource} value={leadSource}>
          {controller.sourceLabel(leadSource)}
        </option>
      ))}
    </select>
  );
}

function LeadsContent({ controller }: { controller: EnrollmentFunnelController }) {
  if (controller.isLoading) {
    return <LeadsLoadingState />;
  }

  if (controller.leads.length === 0) {
    return <LeadsEmptyState t={controller.t} />;
  }

  return <LeadsTable leads={controller.leads} controller={controller} />;
}

function LeadsLoadingState() {
  return (
    <div className="flex justify-center py-24">
      <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
    </div>
  );
}

function LeadsEmptyState({ t }: { t: TFunction }) {
  return (
    <div className="flex flex-col items-center gap-2 py-20 text-gray-400">
      <Filter className="h-10 w-10 text-gray-200" />
      <p className="text-sm">{t("funnel.no_leads", "No leads found")}</p>
    </div>
  );
}

function LeadsTable({
  leads,
  controller,
}: {
  leads: EnrollmentLead[];
  controller: EnrollmentFunnelController;
}) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-gray-100 bg-white shadow-sm">
      <table className="w-full text-sm">
        <LeadsTableHead t={controller.t} />
        <tbody className="divide-y divide-gray-50">
          {leads.map((lead) => (
            <LeadRow key={lead.id} lead={lead} controller={controller} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LeadsTableHead({ t }: { t: TFunction }) {
  const headers = [
    t("funnel.contact", "Contact"),
    t("funnel.grade", "Grade"),
    t("funnel.stage", "Stage"),
    t("funnel.source", "Source"),
    t("funnel.date", "Date"),
    t("funnel.actions", "Actions"),
  ];
  return (
    <thead className="border-b border-gray-100 bg-gray-50">
      <tr>
        {headers.map((header) => (
          <th
            key={header}
            className="px-4 py-3 text-start text-xs font-medium uppercase text-gray-500"
          >
            {header}
          </th>
        ))}
      </tr>
    </thead>
  );
}

function LeadRow({
  lead,
  controller,
}: {
  lead: EnrollmentLead;
  controller: EnrollmentFunnelController;
}) {
  const { sourceLabel } = controller;
  return (
    <tr className="transition-colors hover:bg-gray-50">
      <td className="px-4 py-3 font-medium text-gray-800">
        <p className="text-gray-700">{lead.name}</p>
        {lead.email ? <p className="text-xs text-gray-400">{lead.email}</p> : null}
      </td>
      <td className="px-4 py-3 text-gray-600">{lead.grade_level || "-"}</td>
      <td className="px-4 py-3">
        <LeadStageBadge lead={lead} stageLabel={controller.stageLabel} />
      </td>
      <td className="px-4 py-3 text-gray-500">{lead.source ? sourceLabel(lead.source) : "-"}</td>
      <td className="whitespace-nowrap px-4 py-3 text-gray-500">
        {new Date(lead.created_at).toLocaleDateString()}
      </td>
      <td className="px-4 py-3">
        <LeadRowActions lead={lead} controller={controller} />
      </td>
    </tr>
  );
}

function LeadStageBadge({
  lead,
  stageLabel,
}: {
  lead: EnrollmentLead;
  stageLabel: (stage: AdminEnrollmentLeadStage) => string;
}) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${STAGE_STYLE[lead.stage]}`}>
      {stageLabel(lead.stage)}
    </span>
  );
}

function LeadRowActions({
  lead,
  controller,
}: {
  lead: EnrollmentLead;
  controller: EnrollmentFunnelController;
}) {
  return (
    <div className="flex gap-1">
      <button
        type="button"
        onClick={() => controller.openEdit(lead)}
        aria-label={controller.t("common.edit", "Edit")}
        className="cursor-pointer rounded-lg p-1.5 text-gray-500 hover:bg-gray-100"
      >
        <Edit2 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={() => controller.setDeleteTarget(lead.id)}
        aria-label={controller.t("common.delete", "Delete")}
        className="cursor-pointer rounded-lg p-1.5 text-red-400 hover:bg-red-50"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function LeadEditorModal({ controller }: { controller: EnrollmentFunnelController }) {
  if (!controller.showModal) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={controller.handleSave}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white shadow-xl"
      >
        <LeadEditorHeader controller={controller} />
        <LeadEditorFields controller={controller} />
        <LeadEditorActions controller={controller} />
      </form>
    </div>
  );
}

function LeadEditorHeader({ controller }: { controller: EnrollmentFunnelController }) {
  return (
    <div className="sticky top-0 flex items-center justify-between border-b border-gray-100 bg-white px-6 py-4">
      <h3 className="font-semibold text-gray-800">
        {controller.editTarget
          ? controller.t("funnel.edit_lead", "Edit Lead")
          : controller.t("funnel.new_lead", "New Lead")}
      </h3>
      <button
        type="button"
        onClick={controller.closeModal}
        disabled={controller.savingLead}
        aria-label={controller.t("common.close", "Close")}
        className="cursor-pointer text-gray-400 hover:text-gray-600 disabled:opacity-50"
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function LeadEditorFields({ controller }: { controller: EnrollmentFunnelController }) {
  return (
    <div className="flex flex-col gap-4 p-6">
      <div className="grid grid-cols-2 gap-3">
        <LeadTextField
          id="lead-name"
          label={`${controller.t("funnel.name", "Contact Name")} *`}
          value={controller.form.name}
          onChange={(value) => controller.updateFormField("name", value)}
        />
        <LeadTextField
          id="lead-grade-level"
          label={controller.t("funnel.grade_level", "Grade Level")}
          value={controller.form.gradeLevel}
          onChange={(value) => controller.updateFormField("gradeLevel", value)}
        />
      </div>
      <LeadContactFields controller={controller} />
      <LeadStageSourceFields controller={controller} />
      <LeadNotesField controller={controller} />
    </div>
  );
}

function LeadContactFields({ controller }: { controller: EnrollmentFunnelController }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <LeadTextField
        id="lead-email"
        label={controller.t("funnel.email", "Email")}
        type="email"
        value={controller.form.email}
        onChange={(value) => controller.updateFormField("email", value)}
      />
      <LeadTextField
        id="lead-phone"
        label={controller.t("funnel.phone", "Phone")}
        value={controller.form.phone}
        onChange={(value) => controller.updateFormField("phone", value)}
      />
    </div>
  );
}

function LeadTextField({
  id,
  label,
  value,
  onChange,
  type = "text",
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "email" | "text";
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-gray-500">
        {label}
      </label>
      <input
        id={id}
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
      />
    </div>
  );
}

function LeadStageSourceFields({ controller }: { controller: EnrollmentFunnelController }) {
  return (
    <div className="grid grid-cols-2 gap-3">
      <LeadStageSelect controller={controller} />
      <LeadSourceSelect controller={controller} />
    </div>
  );
}

function LeadStageSelect({ controller }: { controller: EnrollmentFunnelController }) {
  return (
    <div>
      <label htmlFor="lead-stage" className="mb-1 block text-xs font-medium text-gray-500">
        {controller.t("funnel.stage", "Stage")}
      </label>
      <select
        id="lead-stage"
        value={controller.form.stage}
        onChange={(event) => controller.updateFormField("stage", toLeadStage(event.target.value))}
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
      >
        {adminEnrollmentLeadStages.map((stage) => (
          <option key={stage} value={stage}>
            {controller.stageLabel(stage)}
          </option>
        ))}
      </select>
    </div>
  );
}

function LeadSourceSelect({ controller }: { controller: EnrollmentFunnelController }) {
  return (
    <div>
      <label htmlFor="lead-source" className="mb-1 block text-xs font-medium text-gray-500">
        {controller.t("funnel.source", "Source")}
      </label>
      <select
        id="lead-source"
        value={controller.form.source}
        onChange={(event) => controller.updateFormField("source", toLeadSource(event.target.value))}
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
      >
        <option value="">{controller.t("funnel.select_source", "Select source")}</option>
        {adminEnrollmentLeadSources.map((leadSource) => (
          <option key={leadSource} value={leadSource}>
            {controller.sourceLabel(leadSource)}
          </option>
        ))}
      </select>
    </div>
  );
}

function LeadNotesField({ controller }: { controller: EnrollmentFunnelController }) {
  return (
    <div>
      <label htmlFor="lead-notes" className="mb-1 block text-xs font-medium text-gray-500">
        {controller.t("funnel.notes", "Notes")}
      </label>
      <textarea
        id="lead-notes"
        value={controller.form.notes}
        onChange={(event) => controller.updateFormField("notes", event.target.value)}
        rows={2}
        className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
      />
    </div>
  );
}

function LeadEditorActions({ controller }: { controller: EnrollmentFunnelController }) {
  return (
    <div className="flex justify-end gap-2 px-6 pb-5">
      <button
        type="button"
        onClick={controller.closeModal}
        disabled={controller.savingLead}
        className="cursor-pointer rounded-xl border border-gray-200 px-4 py-2 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-50"
      >
        {controller.t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={controller.savingLead}
        className="cursor-pointer rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
      >
        {controller.t("common.save", "Save")}
      </button>
    </div>
  );
}

function LeadDeleteConfirm({ controller }: { controller: EnrollmentFunnelController }) {
  const { t, deleteLead, deleteTarget, handleDelete, setDeleteTarget } = controller;
  return (
    <ConfirmModal
      isOpen={Boolean(deleteTarget)}
      title={t("funnel.confirm_delete_title", "Delete Lead?")}
      message={t("funnel.delete_confirm", "Delete this enrollment lead? This cannot be undone.")}
      loading={deleteLead.isPending}
      onConfirm={handleDelete}
      onCancel={() => setDeleteTarget(null)}
    />
  );
}
