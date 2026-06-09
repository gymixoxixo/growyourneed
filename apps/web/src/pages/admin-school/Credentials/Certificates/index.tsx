import { Archive, Award, FileBadge, Loader2, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { type FormEvent, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminCertificateTemplateType,
  adminCertificateTemplateTypes,
} from "../../../../../shared/admin-credentials";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  type Certificate,
  type CertificateTemplate,
  type CreateCertificateTemplatePayload,
  useCertificates,
  useCertificateTemplates,
  useCreateCertificateTemplate,
  useDeleteCertificate,
  useDeleteCertificateTemplate,
  useUpdateCertificateTemplate,
} from "../../../../hooks/admin-school/useCertificates";
import IssueCertificateModal from "./IssueCertificateModal";

type CertTab = "issued" | "templates" | "revoked";

interface TemplateForm {
  name: string;
  type: AdminCertificateTemplateType;
  description: string;
  content: string;
}

interface CertificateStats {
  total: number;
  active: number;
  revoked: number;
  templateCount: number;
}

const DEFAULT_TEMPLATE_TYPE: AdminCertificateTemplateType = "completion";
const INITIAL_TEMPLATE_FORM: TemplateForm = {
  name: "",
  type: DEFAULT_TEMPLATE_TYPE,
  description: "",
  content: "",
};
const TAB_OPTIONS: ReadonlyArray<{
  key: CertTab;
  icon: typeof FileBadge;
  labelKey: string;
  fallbackLabel: string;
}> = [
  { key: "issued", icon: FileBadge, labelKey: "credentials.issued", fallbackLabel: "Issued" },
  { key: "templates", icon: Award, labelKey: "credentials.templates", fallbackLabel: "Templates" },
  { key: "revoked", icon: Archive, labelKey: "credentials.revoked", fallbackLabel: "Revoked" },
];

function titleCase(value: string): string {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function isRevokedCertificate(certificate: Certificate) {
  const status = certificate.status.toLowerCase();
  return status === "revoked" || status === "expired";
}

function templateToForm(template: CertificateTemplate): TemplateForm {
  return {
    name: template.name,
    type: template.type,
    description: template.description ?? "",
    content: template.content ?? "",
  };
}

function templatePayloadFromForm(templateForm: TemplateForm): CreateCertificateTemplatePayload {
  return {
    name: templateForm.name.trim(),
    type: templateForm.type,
    description: templateForm.description.trim() || undefined,
    content: templateForm.content.trim() || undefined,
  };
}

function resolveTemplateType(value: string): AdminCertificateTemplateType {
  return adminCertificateTemplateTypes.find((option) => option === value) ?? DEFAULT_TEMPLATE_TYPE;
}

function buildStats(
  certificates: Certificate[],
  templates: CertificateTemplate[],
): CertificateStats {
  const revoked = certificates.filter(isRevokedCertificate).length;
  return {
    total: certificates.length,
    active: certificates.length - revoked,
    revoked,
    templateCount: templates.length,
  };
}

function buildSummaryItems(t: ReturnType<typeof useTranslation>["t"], stats: CertificateStats) {
  return [
    {
      key: "issued",
      label: t("credentials.total_issued", "Total Issued"),
      value: stats.total,
      icon: FileBadge,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "active",
      label: t("credentials.active", "Active"),
      value: stats.active,
      icon: Award,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "revoked",
      label: t("credentials.revoked", "Revoked"),
      value: stats.revoked,
      icon: Archive,
      iconClassName: "text-rose-600",
      iconContainerClassName: "bg-rose-50",
      surfaceClassName: "ring-rose-100",
    },
    {
      key: "templates",
      label: t("credentials.templates", "Templates"),
      value: stats.templateCount,
      icon: Award,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
  ];
}

function filterCertificates(certificates: Certificate[], activeTab: CertTab) {
  if (activeTab === "revoked") return certificates.filter(isRevokedCertificate);
  return certificates.filter((certificate) => !isRevokedCertificate(certificate));
}

function useCertificateModalState() {
  const [showModal, setShowModal] = useState(false);
  const [editCertificate, setEditCertificate] = useState<Certificate | null>(null);
  const [deleteCertificateId, setDeleteCertificateId] = useState<string | null>(null);
  const certificateModalOpen = showModal || editCertificate !== null;
  const openCreateCertificate = () => {
    setEditCertificate(null);
    setShowModal(true);
  };
  const openEditCertificate = (certificate: Certificate) => {
    setShowModal(false);
    setEditCertificate(certificate);
  };
  const closeCertificateModal = () => {
    setShowModal(false);
    setEditCertificate(null);
  };

  return {
    certificateModalOpen,
    closeCertificateModal,
    deleteCertificateId,
    editCertificate,
    openCreateCertificate,
    openEditCertificate,
    setDeleteCertificateId,
  };
}

function useTemplateEditorState() {
  const [showTemplateForm, setShowTemplateForm] = useState(false);
  const [templateForm, setTemplateForm] = useState<TemplateForm>(INITIAL_TEMPLATE_FORM);
  const [editTemplate, setEditTemplate] = useState<CertificateTemplate | null>(null);
  const [deleteTemplateId, setDeleteTemplateId] = useState<string | null>(null);
  const updateTemplateField = <Field extends keyof TemplateForm>(
    field: Field,
    value: TemplateForm[Field],
  ) => setTemplateForm((current) => ({ ...current, [field]: value }));
  const openCreateTemplate = () => {
    setEditTemplate(null);
    setTemplateForm(INITIAL_TEMPLATE_FORM);
    setShowTemplateForm(true);
  };
  const openEditTemplate = (template: CertificateTemplate) => {
    setEditTemplate(template);
    setTemplateForm(templateToForm(template));
    setShowTemplateForm(true);
  };
  const closeTemplateForm = () => {
    setShowTemplateForm(false);
    setEditTemplate(null);
    setTemplateForm(INITIAL_TEMPLATE_FORM);
  };

  return {
    closeTemplateForm,
    deleteTemplateId,
    editTemplate,
    openCreateTemplate,
    openEditTemplate,
    setDeleteTemplateId,
    showTemplateForm,
    templateForm,
    updateTemplateField,
  };
}

function useCertificatePageState() {
  const [activeTab, setActiveTab] = useState<CertTab>("issued");
  const certificateModal = useCertificateModalState();
  const templateEditor = useTemplateEditorState();

  return {
    ...certificateModal,
    ...templateEditor,
    activeTab,
    setActiveTab,
  };
}

function useCertificatesPageModel() {
  const { t } = useTranslation();
  const pageState = useCertificatePageState();
  const { data: certificates = [], isLoading, isError } = useCertificates();
  const { data: templates = [], isLoading: templatesLoading } = useCertificateTemplates();
  const createTemplate = useCreateCertificateTemplate();
  const updateTemplate = useUpdateCertificateTemplate();
  const deleteCertificate = useDeleteCertificate();
  const deleteTemplate = useDeleteCertificateTemplate();
  const filtered = useMemo(
    () => filterCertificates(certificates, pageState.activeTab),
    [certificates, pageState.activeTab],
  );
  const stats = useMemo(() => buildStats(certificates, templates), [certificates, templates]);
  const summaryItems = useMemo(() => buildSummaryItems(t, stats), [stats, t]);

  return {
    ...pageState,
    certificates,
    createTemplate,
    deleteCertificate,
    deleteTemplate,
    filtered,
    isError,
    isLoading,
    summaryItems,
    t,
    templates,
    templatesLoading,
    updateTemplate,
  };
}

type CertificatesPageModel = ReturnType<typeof useCertificatesPageModel>;

export default function Certificates() {
  const model = useCertificatesPageModel();
  if (model.isError) return <ErrorState />;
  return <CertificatesLayout model={model} />;
}

function CertificatesLayout({ model }: { model: CertificatesPageModel }) {
  return (
    <motion.div
      animate={{ opacity: 1, y: 0 }}
      className="flex min-h-0 flex-1 flex-col gap-4 px-1 sm:px-2 md:gap-6 md:px-4"
      initial={{ opacity: 0, y: 24 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
    >
      <SummaryChipStrip items={model.summaryItems} />
      <CertificateTabs model={model} />
      <CertificateContent model={model} />
      <IssueCertificateModal
        certificate={model.editCertificate}
        isOpen={model.certificateModalOpen}
        onClose={model.closeCertificateModal}
      />
      <DeleteCertificateConfirm model={model} />
      <DeleteTemplateConfirm model={model} />
    </motion.div>
  );
}

function CertificateTabs({ model }: { model: CertificatesPageModel }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {TAB_OPTIONS.map((tab) => (
        <button
          type="button"
          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 font-medium text-sm transition-all ${
            model.activeTab === tab.key
              ? "bg-indigo-600 text-white shadow-indigo-500/25 shadow-md"
              : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
          }`}
          key={tab.key}
          onClick={() => model.setActiveTab(tab.key)}
        >
          <tab.icon className="h-4 w-4" />
          {model.t(tab.labelKey, tab.fallbackLabel)}
        </button>
      ))}
    </div>
  );
}

function CertificateContent({ model }: { model: CertificatesPageModel }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col rounded-2xl border border-gray-100 bg-white p-4 shadow-sm md:p-6 xl:p-8">
      <CertificateHeader model={model} />
      <div className="min-h-0 flex-1 overflow-auto rounded-2xl border border-gray-100">
        <CertificateBody model={model} />
      </div>
    </div>
  );
}

function CertificateHeader({ model }: { model: CertificatesPageModel }) {
  return (
    <div className="mb-6 flex shrink-0 items-center justify-between">
      <div>
        <h1 className="mb-2 font-black text-2xl text-gray-900 md:text-3xl">
          {model.t("credentials.certificates_title")}
        </h1>
        <p className="flex items-center gap-1 text-gray-500 text-sm md:text-base">
          <Search className="h-4 w-4" /> {model.t("credentials.manage_issue")}
        </p>
      </div>
      <button
        type="button"
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 font-medium text-sm text-white shadow-sm transition-colors hover:bg-indigo-700"
        onClick={model.openCreateCertificate}
      >
        <Plus className="h-4 w-4" />
        {model.t("credentials.issue_new")}
      </button>
    </div>
  );
}

function CertificateBody({ model }: { model: CertificatesPageModel }) {
  if (model.isLoading) return <CenteredSpinner />;
  if (model.activeTab === "templates") return <TemplatesPanel model={model} />;
  if (model.filtered.length === 0) return <EmptyCertificates model={model} />;
  return <CertificateTable model={model} />;
}

function CenteredSpinner() {
  return (
    <div className="flex h-64 items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
    </div>
  );
}

function TemplatesPanel({ model }: { model: CertificatesPageModel }) {
  if (model.templatesLoading) return <CenteredSpinner />;

  return (
    <div className="p-6">
      <TemplatePanelHeader model={model} />
      {model.showTemplateForm && <TemplateFormPanel model={model} />}
      {model.templates.length === 0 ? (
        <EmptyTemplates model={model} />
      ) : (
        <TemplateCards model={model} />
      )}
    </div>
  );
}

function TemplatePanelHeader({ model }: { model: CertificatesPageModel }) {
  return (
    <div className="mb-6 flex items-center justify-between">
      <h2 className="font-bold text-gray-900 text-lg">
        {model.t("credentials.templates", "Certificate Templates")}
      </h2>
      <button
        type="button"
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 font-medium text-sm text-white transition-colors hover:bg-indigo-700"
        onClick={model.openCreateTemplate}
      >
        <Plus className="h-4 w-4" />
        {model.t("common.create")}
      </button>
    </div>
  );
}

function TemplateFormPanel({ model }: { model: CertificatesPageModel }) {
  return (
    <form
      className="mb-6 space-y-3 rounded-2xl border border-indigo-200 bg-indigo-50/30 p-5"
      onSubmit={(event) => submitTemplateForm(event, model)}
    >
      <TemplateFormHeader model={model} />
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
        <TemplateNameField model={model} />
        <TemplateTypeField model={model} />
      </div>
      <TemplateTextArea
        id="certificate-template-description"
        label={model.t("credentials.description", "Description")}
        onChange={(value) => model.updateTemplateField("description", value)}
        rows={2}
        value={model.templateForm.description}
      />
      <TemplateTextArea
        id="certificate-template-content"
        label={model.t("credentials.content", "Content")}
        onChange={(value) => model.updateTemplateField("content", value)}
        rows={4}
        value={model.templateForm.content}
      />
      <TemplateSubmitButton model={model} />
    </form>
  );
}

function TemplateFormHeader({ model }: { model: CertificatesPageModel }) {
  return (
    <div className="flex items-center justify-between">
      <h3 className="font-semibold text-gray-900">{templateFormTitle(model)}</h3>
      <button
        type="button"
        aria-label={model.t("common.close", "Close")}
        className="text-gray-400 hover:text-gray-600"
        onClick={model.closeTemplateForm}
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function templateFormTitle(model: CertificatesPageModel) {
  if (model.editTemplate) return model.t("credentials.edit_template", "Edit Template");
  return `${model.t("common.create", "Create")} ${model.t("credentials.template", "Template")}`;
}

function TemplateNameField({ model }: { model: CertificatesPageModel }) {
  return (
    <div>
      <label
        className="mb-1 block font-medium text-gray-600 text-xs"
        htmlFor="certificate-template-name"
      >
        {model.t("credentials.name", "Name")} *
      </label>
      <input
        required
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
        id="certificate-template-name"
        onChange={(event) => model.updateTemplateField("name", event.target.value)}
        value={model.templateForm.name}
      />
    </div>
  );
}

function TemplateTypeField({ model }: { model: CertificatesPageModel }) {
  return (
    <div>
      <label
        className="mb-1 block font-medium text-gray-600 text-xs"
        htmlFor="certificate-template-type"
      >
        {model.t("credentials.type", "Type")}
      </label>
      <select
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
        id="certificate-template-type"
        onChange={(event) =>
          model.updateTemplateField("type", resolveTemplateType(event.target.value))
        }
        value={model.templateForm.type}
      >
        {adminCertificateTemplateTypes.map((option) => (
          <option key={option} value={option}>
            {model.t(`credentials.template_type.${option}`, titleCase(option))}
          </option>
        ))}
      </select>
    </div>
  );
}

function TemplateTextArea({
  id,
  label,
  onChange,
  rows,
  value,
}: {
  id: string;
  label: string;
  onChange: (value: string) => void;
  rows: number;
  value: string;
}) {
  return (
    <div>
      <label className="mb-1 block font-medium text-gray-600 text-xs" htmlFor={id}>
        {label}
      </label>
      <textarea
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
        id={id}
        onChange={(event) => onChange(event.target.value)}
        rows={rows}
        value={value}
      />
    </div>
  );
}

function TemplateSubmitButton({ model }: { model: CertificatesPageModel }) {
  const saving = model.createTemplate.isPending || model.updateTemplate.isPending;
  return (
    <button
      type="submit"
      className="rounded-xl bg-indigo-600 px-5 py-2 font-medium text-sm text-white hover:bg-indigo-700 disabled:opacity-50"
      disabled={saving || !model.templateForm.name.trim()}
    >
      {saving
        ? model.t("common.saving", "Saving...")
        : model.editTemplate
          ? model.t("common.save", "Save")
          : model.t("credentials.create_template", "Create Template")}
    </button>
  );
}

function submitTemplateForm(event: FormEvent<HTMLFormElement>, model: CertificatesPageModel) {
  event.preventDefault();
  const payload = templatePayloadFromForm(model.templateForm);

  if (model.editTemplate) {
    model.updateTemplate.mutate(
      {
        id: model.editTemplate.id,
        ...payload,
      },
      {
        onSuccess: () => {
          model.closeTemplateForm();
          toast.success(model.t("credentials.template_updated", "Template updated"));
        },
        onError: () =>
          toast.error(model.t("credentials.template_update_failed", "Failed to update template")),
      },
    );
    return;
  }

  model.createTemplate.mutate(payload, {
    onSuccess: () => {
      model.closeTemplateForm();
      toast.success(model.t("credentials.template_created", "Template created"));
    },
    onError: () =>
      toast.error(model.t("credentials.template_create_failed", "Failed to create template")),
  });
}

function EmptyTemplates({ model }: { model: CertificatesPageModel }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-gray-400">
      <Award className="mb-4 h-16 w-16 opacity-10" />
      <p className="mb-1 font-semibold text-gray-600">
        {model.t("credentials.no_templates", "No certificate templates yet")}
      </p>
      <p className="text-sm">
        {model.t(
          "credentials.no_templates_hint",
          "Create reusable templates for different certificate types.",
        )}
      </p>
    </div>
  );
}

function TemplateCards({ model }: { model: CertificatesPageModel }) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
      {model.templates.map((template) => (
        <TemplateCard key={template.id} model={model} template={template} />
      ))}
    </div>
  );
}

function TemplateCard({
  model,
  template,
}: {
  model: CertificatesPageModel;
  template: CertificateTemplate;
}) {
  return (
    <div className="group rounded-2xl border border-gray-200 bg-white p-5 transition-all hover:border-indigo-300 hover:shadow-md">
      <div className="mb-3 flex items-start justify-between">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <Award className="h-5 w-5" />
        </div>
        <TemplateCardActions model={model} template={template} />
      </div>
      <h3 className="mb-1 font-bold text-gray-900">{template.name}</h3>
      <span className="mb-2 inline-flex items-center rounded-full bg-gray-100 px-2 py-0.5 font-bold text-[10px] text-gray-600 uppercase">
        {template.type}
      </span>
      {template.description && (
        <p className="mt-2 line-clamp-2 text-gray-500 text-sm">{template.description}</p>
      )}
      {template.content && (
        <p className="mt-2 line-clamp-3 whitespace-pre-line text-gray-400 text-xs">
          {template.content}
        </p>
      )}
      <p className="mt-3 text-gray-400 text-xs">
        {new Date(template.created_at).toLocaleDateString()}
      </p>
    </div>
  );
}

function TemplateCardActions({
  model,
  template,
}: {
  model: CertificatesPageModel;
  template: CertificateTemplate;
}) {
  return (
    <div className="flex items-center gap-1 opacity-0 transition-all group-hover:opacity-100 group-focus-within:opacity-100">
      <button
        type="button"
        aria-label={model.t("credentials.edit_template", "Edit Template")}
        className="rounded-lg p-1.5 text-gray-300 hover:text-indigo-600"
        onClick={() => model.openEditTemplate(template)}
        title={model.t("credentials.edit_template", "Edit Template")}
      >
        <Pencil className="h-4 w-4" />
      </button>
      <button
        type="button"
        aria-label={model.t("credentials.delete_template", "Delete Template")}
        className="rounded-lg p-1.5 text-gray-300 hover:text-rose-500"
        onClick={() => model.setDeleteTemplateId(template.id)}
        title={model.t("credentials.delete_template", "Delete Template")}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

function EmptyCertificates({ model }: { model: CertificatesPageModel }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-gray-400 italic">
      <FileBadge className="mb-4 h-16 w-16 opacity-10" />
      <p>{model.t("credentials.no_certificates")}</p>
    </div>
  );
}

function CertificateTable({ model }: { model: CertificatesPageModel }) {
  return (
    <table className="w-full border-collapse text-start">
      <CertificateTableHead model={model} />
      <tbody className="divide-y divide-gray-100">
        {model.filtered.map((certificate) => (
          <CertificateRow certificate={certificate} key={certificate.id} model={model} />
        ))}
      </tbody>
    </table>
  );
}

function CertificateTableHead({ model }: { model: CertificatesPageModel }) {
  const columns = [
    model.t("credentials.type"),
    model.t("credentials.student", "Student"),
    model.t("credentials.issue_date"),
    model.t("credentials.status"),
  ];
  return (
    <thead className="sticky top-0 z-10 bg-gray-50/50 backdrop-blur-sm">
      <tr>
        {columns.map((column) => (
          <th
            className="border-gray-100 border-b px-6 py-4 font-semibold text-gray-500 text-xs uppercase tracking-wider"
            key={column}
          >
            {column}
          </th>
        ))}
        <th className="border-gray-100 border-b px-6 py-4 text-end font-semibold text-gray-500 text-xs uppercase tracking-wider">
          {model.t("common.actions", "Actions")}
        </th>
      </tr>
    </thead>
  );
}

function CertificateRow({
  certificate,
  model,
}: {
  certificate: Certificate;
  model: CertificatesPageModel;
}) {
  return (
    <tr className="group transition-colors hover:bg-gray-50/50">
      <td className="px-6 py-4 font-medium text-gray-900 text-xs uppercase tracking-wide">
        {certificate.type}
      </td>
      <td className="px-6 py-4 text-gray-500 text-sm">
        {certificate.student_name || certificate.student_id.slice(0, 8)}
      </td>
      <td className="px-6 py-4 text-gray-500 text-sm">
        {new Date(certificate.issue_date).toLocaleDateString()}
      </td>
      <td className="px-6 py-4">
        <CertificateStatusBadge certificate={certificate} />
      </td>
      <td className="px-6 py-4">
        <CertificateRowActions certificate={certificate} model={model} />
      </td>
    </tr>
  );
}

function CertificateStatusBadge({ certificate }: { certificate: Certificate }) {
  const active = certificate.status.toLowerCase() === "active";
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-1 font-bold text-[10px] uppercase ${
        active
          ? "border-emerald-100 bg-emerald-50 text-emerald-700"
          : "border-gray-200 bg-gray-100 text-gray-600"
      }`}
    >
      {certificate.status}
    </span>
  );
}

function CertificateRowActions({
  certificate,
  model,
}: {
  certificate: Certificate;
  model: CertificatesPageModel;
}) {
  return (
    <div className="flex items-center justify-end gap-2 opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100">
      <button
        type="button"
        aria-label={model.t("credentials.edit_certificate", "Edit Certificate")}
        className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-indigo-50 hover:text-indigo-600"
        onClick={() => model.openEditCertificate(certificate)}
        title={model.t("credentials.edit_certificate", "Edit Certificate")}
      >
        <Pencil className="h-4 w-4" />
      </button>
      <button
        type="button"
        aria-label={model.t("credentials.delete_certificate", "Delete Certificate")}
        className="rounded-lg p-2 text-gray-400 transition-colors hover:bg-rose-50 hover:text-rose-600"
        onClick={() => model.setDeleteCertificateId(certificate.id)}
        title={model.t("credentials.delete_certificate", "Delete Certificate")}
      >
        <Trash2 className="h-4 w-4" />
      </button>
    </div>
  );
}

function DeleteCertificateConfirm({ model }: { model: CertificatesPageModel }) {
  return (
    <ConfirmModal
      confirmLabel={model.t("common.delete", "Delete")}
      isOpen={Boolean(model.deleteCertificateId)}
      loading={model.deleteCertificate.isPending}
      message={model.t(
        "credentials.delete_certificate_message",
        "Are you sure you want to delete this certificate? This cannot be undone.",
      )}
      title={model.t("credentials.delete_certificate", "Delete Certificate")}
      variant="danger"
      onCancel={() => model.setDeleteCertificateId(null)}
      onConfirm={() => confirmDeleteCertificate(model)}
    />
  );
}

function confirmDeleteCertificate(model: CertificatesPageModel) {
  if (!model.deleteCertificateId) return;
  model.deleteCertificate.mutate(model.deleteCertificateId, {
    onSuccess: () => {
      toast.success(model.t("credentials.certificate_deleted", "Certificate deleted"));
      model.setDeleteCertificateId(null);
    },
    onError: () =>
      toast.error(model.t("credentials.certificate_delete_failed", "Failed to delete certificate")),
  });
}

function DeleteTemplateConfirm({ model }: { model: CertificatesPageModel }) {
  return (
    <ConfirmModal
      confirmLabel={model.t("common.delete", "Delete")}
      isOpen={Boolean(model.deleteTemplateId)}
      loading={model.deleteTemplate.isPending}
      message={model.t(
        "credentials.delete_template_message",
        "Are you sure you want to delete this template? This cannot be undone.",
      )}
      title={model.t("credentials.delete_template", "Delete Template")}
      variant="danger"
      onCancel={() => model.setDeleteTemplateId(null)}
      onConfirm={() => confirmDeleteTemplate(model)}
    />
  );
}

function confirmDeleteTemplate(model: CertificatesPageModel) {
  if (!model.deleteTemplateId) return;
  model.deleteTemplate.mutate(model.deleteTemplateId, {
    onSuccess: () => {
      toast.success(model.t("credentials.template_deleted", "Template deleted"));
      model.setDeleteTemplateId(null);
    },
    onError: () =>
      toast.error(model.t("credentials.template_delete_failed", "Failed to delete template")),
  });
}
