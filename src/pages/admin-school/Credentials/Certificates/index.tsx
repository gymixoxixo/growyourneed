import {
  Archive,
  Award,
  FileBadge,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { type FormEvent, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useCertificates,
  useCertificateTemplates,
  useCreateCertificateTemplate,
  useDeleteCertificate,
  useDeleteCertificateTemplate,
  useUpdateCertificateTemplate,
  type Certificate,
  type CertificateTemplate,
  type CreateCertificateTemplatePayload,
} from "../../../../hooks/admin-school/useCertificates";
import {
  adminCertificateTemplateTypes,
  type AdminCertificateTemplateType,
} from "../../../../../shared/admin-credentials";
import IssueCertificateModal from "./IssueCertificateModal";

type CertTab = "issued" | "templates" | "revoked";
const defaultTemplateType: AdminCertificateTemplateType = "completion";

interface TemplateForm {
  name: string;
  type: AdminCertificateTemplateType;
  description: string;
  content: string;
}

const initialTemplateForm: TemplateForm = {
  name: "",
  type: defaultTemplateType,
  description: "",
  content: "",
};

function titleCase(value: string): string {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function templateToForm(template: CertificateTemplate): TemplateForm {
  return {
    name: template.name,
    type: template.type,
    description: template.description ?? "",
    content: template.content ?? "",
  };
}

function templatePayloadFromForm(
  templateForm: TemplateForm,
): CreateCertificateTemplatePayload {
  return {
    name: templateForm.name.trim(),
    type: templateForm.type,
    description: templateForm.description.trim() || undefined,
    content: templateForm.content.trim() || undefined,
  };
}

export default function Certificates() {
  const { t } = useTranslation();
  const [showModal, setShowModal] = useState(false);
  const [activeTab, setActiveTab] = useState<CertTab>("issued");
  const { data: certificates, isLoading, isError } = useCertificates();
  const { data: templates, isLoading: templatesLoading } =
    useCertificateTemplates();
  const createTemplate = useCreateCertificateTemplate();
  const updateTemplate = useUpdateCertificateTemplate();
  const deleteCertificate = useDeleteCertificate();
  const deleteTemplate = useDeleteCertificateTemplate();
  const [showTemplateForm, setShowTemplateForm] = useState(false);
  const [templateForm, setTemplateForm] =
    useState<TemplateForm>(initialTemplateForm);
  const [editCertificate, setEditCertificate] = useState<Certificate | null>(
    null,
  );
  const [deleteCertificateId, setDeleteCertificateId] = useState<string | null>(
    null,
  );
  const [editTemplate, setEditTemplate] = useState<CertificateTemplate | null>(
    null,
  );
  const [deleteTemplateId, setDeleteTemplateId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const all = certificates ?? [];
    return {
      total: all.length,
      active: all.filter(
        (c) =>
          c.status?.toLowerCase() !== "revoked" &&
          c.status?.toLowerCase() !== "expired",
      ).length,
      revoked: all.filter(
        (c) =>
          c.status?.toLowerCase() === "revoked" ||
          c.status?.toLowerCase() === "expired",
      ).length,
      templateCount: templates?.length ?? 0,
    };
  }, [certificates, templates]);
  const summaryItems = [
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
  ] as const;

  const filtered = useMemo(() => {
    if (!certificates) return [];
    if (activeTab === "revoked")
      return certificates.filter(
        (c) =>
          c.status?.toLowerCase() === "revoked" ||
          c.status?.toLowerCase() === "expired",
      );
    return certificates.filter(
      (c) =>
        c.status?.toLowerCase() !== "revoked" &&
        c.status?.toLowerCase() !== "expired",
    );
  }, [certificates, activeTab]);

  const certificateModalOpen = showModal || editCertificate !== null;
  const templateFormTitle = editTemplate
    ? t("credentials.edit_template", "Edit Template")
    : `${t("common.create", "Create")} ${t("credentials.template", "Template")}`;

  const openCreateCertificate = () => {
    setEditCertificate(null);
    setShowModal(true);
  };

  const closeCertificateModal = () => {
    setShowModal(false);
    setEditCertificate(null);
  };

  const openCreateTemplate = () => {
    setEditTemplate(null);
    setTemplateForm(initialTemplateForm);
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
    setTemplateForm(initialTemplateForm);
  };

  const handleTemplateSubmit = (event: FormEvent) => {
    event.preventDefault();
    const payload = templatePayloadFromForm(templateForm);

    if (editTemplate) {
      updateTemplate.mutate(
        {
          id: editTemplate.id,
          ...payload,
        },
        {
          onSuccess: () => {
            closeTemplateForm();
            toast.success(t("credentials.template_updated", "Template updated"));
          },
          onError: () =>
            toast.error(
              t(
                "credentials.template_update_failed",
                "Failed to update template",
              ),
            ),
        },
      );
      return;
    }

    createTemplate.mutate(payload, {
      onSuccess: () => {
        closeTemplateForm();
        toast.success(t("credentials.template_created", "Template created"));
      },
      onError: () =>
        toast.error(
          t("credentials.template_create_failed", "Failed to create template"),
        ),
    });
  };

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <SummaryChipStrip items={summaryItems.map((item) => ({ ...item }))} />

      {/* Inline Pill Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {[
          {
            key: "issued" as const,
            icon: FileBadge,
            label: t("credentials.issued"),
          },
          {
            key: "templates" as const,
            icon: Award,
            label: t("credentials.templates"),
          },
          {
            key: "revoked" as const,
            icon: Archive,
            label: t("credentials.revoked"),
          },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${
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

      {/* Main Content Card */}
      <div className="flex-1 bg-white rounded-2xl p-4 md:p-6 xl:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0">
        <div className="flex items-center justify-between mb-6 shrink-0">
          <div>
            <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2">
              {t("credentials.certificates_title")}
            </h1>
            <p className="text-gray-500 text-sm md:text-base flex items-center gap-1">
              <Search className="w-4 h-4" /> {t("credentials.manage_issue")}
            </p>
          </div>
          <button
            onClick={openCreateCertificate}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors shadow-sm"
          >
            <Plus className="w-4 h-4" />
            {t("credentials.issue_new")}
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
            </div>
          ) : activeTab === "templates" ? (
            templatesLoading ? (
              <div className="flex items-center justify-center h-64">
                <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
              </div>
            ) : (
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 className="text-lg font-bold text-gray-900">
                    {t("credentials.templates") || "Certificate Templates"}
                  </h2>
                  <button
                    onClick={openCreateTemplate}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    {t("common.create")}
                  </button>
                </div>

                {showTemplateForm && (
                  <form
                    onSubmit={handleTemplateSubmit}
                    className="mb-6 p-5 border border-indigo-200 bg-indigo-50/30 rounded-2xl space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-gray-900">
                        {templateFormTitle}
                      </h3>
                      <button
                        type="button"
                        onClick={closeTemplateForm}
                        className="text-gray-400 hover:text-gray-600"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                          {t("credentials.name", "Name")} *
                        </label>
                        <input
                          required
                          value={templateForm.name}
                          onChange={(e) =>
                            setTemplateForm((current) => ({
                              ...current,
                              name: e.target.value,
                            }))
                          }
                          className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                          {t("credentials.type", "Type")}
                        </label>
                        <select
                          value={templateForm.type}
                          onChange={(e) => {
                            const selected =
                              adminCertificateTemplateTypes.find(
                                (option) => option === e.target.value,
                              ) ?? "completion";
                            setTemplateForm((current) => ({
                              ...current,
                              type: selected,
                            }));
                          }}
                          className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                        >
                          {adminCertificateTemplateTypes.map((option) => (
                            <option key={option} value={option}>
                              {t(
                                `credentials.template_type.${option}`,
                                titleCase(option),
                              )}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        {t("credentials.description", "Description")}
                      </label>
                      <textarea
                        value={templateForm.description}
                        onChange={(e) =>
                          setTemplateForm((current) => ({
                            ...current,
                            description: e.target.value,
                          }))
                        }
                        rows={2}
                        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        {t("credentials.content", "Content")}
                      </label>
                      <textarea
                        value={templateForm.content}
                        onChange={(e) =>
                          setTemplateForm((current) => ({
                            ...current,
                            content: e.target.value,
                          }))
                        }
                        rows={4}
                        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={
                        createTemplate.isPending ||
                        updateTemplate.isPending ||
                        !templateForm.name.trim()
                      }
                      className="px-5 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {createTemplate.isPending || updateTemplate.isPending
                        ? t("common.saving", "Saving...")
                        : editTemplate
                          ? t("common.save", "Save")
                          : t(
                              "credentials.create_template",
                              "Create Template",
                            )}
                    </button>
                  </form>
                )}

                {templates?.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                    <Award className="w-16 h-16 mb-4 opacity-10" />
                    <p className="font-semibold text-gray-600 mb-1">
                      {t(
                        "credentials.no_templates",
                        "No certificate templates yet",
                      )}
                    </p>
                    <p className="text-sm">
                      {t(
                        "credentials.no_templates_hint",
                        "Create reusable templates for different certificate types.",
                      )}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                    {templates?.map((tpl) => (
                      <div
                        key={tpl.id}
                        className="p-5 bg-white border border-gray-200 rounded-2xl hover:border-indigo-300 hover:shadow-md transition-all group"
                      >
                        <div className="flex justify-between items-start mb-3">
                          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                            <Award className="w-5 h-5" />
                          </div>
                          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-all">
                            <button
                              type="button"
                              onClick={() => openEditTemplate(tpl)}
                              aria-label={t(
                                "credentials.edit_template",
                                "Edit Template",
                              )}
                              title={t(
                                "credentials.edit_template",
                                "Edit Template",
                              )}
                              className="p-1.5 text-gray-300 hover:text-indigo-600 rounded-lg"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTemplateId(tpl.id)}
                              aria-label={t(
                                "credentials.delete_template",
                                "Delete Template",
                              )}
                              title={t(
                                "credentials.delete_template",
                                "Delete Template",
                              )}
                              className="p-1.5 text-gray-300 hover:text-rose-500 rounded-lg"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                        <h3 className="font-bold text-gray-900 mb-1">
                          {tpl.name}
                        </h3>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-gray-100 text-gray-600 mb-2">
                          {tpl.type}
                        </span>
                        {tpl.description && (
                          <p className="text-sm text-gray-500 mt-2 line-clamp-2">
                            {tpl.description}
                          </p>
                        )}
                        {tpl.content && (
                          <p className="text-xs text-gray-400 mt-2 line-clamp-3 whitespace-pre-line">
                            {tpl.content}
                          </p>
                        )}
                        <p className="text-xs text-gray-400 mt-3">
                          {new Date(tpl.created_at).toLocaleDateString()}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )
          ) : filtered?.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-gray-400 italic">
              <FileBadge className="w-16 h-16 mb-4 opacity-10" />
              <p>{t("credentials.no_certificates")}</p>
            </div>
          ) : (
            <table className="w-full text-start border-collapse">
              <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
                <tr>
                  <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                    {t("credentials.type")}
                  </th>
                  <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                    {t("credentials.student", "Student")}
                  </th>
                  <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                    {t("credentials.issue_date")}
                  </th>
                  <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                    {t("credentials.status")}
                  </th>
                  <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 text-end">
                    {t("common.actions", "Actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered?.map((cert) => (
                  <tr
                    key={cert.id}
                    className="hover:bg-gray-50/50 transition-colors group"
                  >
                    <td className="py-4 px-6 font-medium text-gray-900 uppercase tracking-wide text-xs">
                      {cert.type}
                    </td>
                    <td className="py-4 px-6 text-sm text-gray-500">
                      {cert.student_name || cert.student_id.slice(0, 8)}
                    </td>
                    <td className="py-4 px-6 text-sm text-gray-500">
                      {new Date(cert.issue_date).toLocaleDateString()}
                    </td>
                    <td className="py-4 px-6">
                      <span
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold uppercase border ${
                          cert.status?.toLowerCase() === "active"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                            : "bg-gray-100 text-gray-600 border-gray-200"
                        }`}
                      >
                        {cert.status}
                      </span>
                    </td>
                    <td className="py-4 px-6">
                      <div className="flex items-center justify-end gap-2 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => {
                            setShowModal(false);
                            setEditCertificate(cert);
                          }}
                          aria-label={t(
                            "credentials.edit_certificate",
                            "Edit Certificate",
                          )}
                          title={t(
                            "credentials.edit_certificate",
                            "Edit Certificate",
                          )}
                          className="p-2 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteCertificateId(cert.id)}
                          aria-label={t(
                            "credentials.delete_certificate",
                            "Delete Certificate",
                          )}
                          title={t(
                            "credentials.delete_certificate",
                            "Delete Certificate",
                          )}
                          className="p-2 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      <IssueCertificateModal
        isOpen={certificateModalOpen}
        certificate={editCertificate}
        onClose={closeCertificateModal}
      />
      <ConfirmModal
        isOpen={!!deleteCertificateId}
        title={t("credentials.delete_certificate", "Delete Certificate")}
        message={t(
          "credentials.delete_certificate_message",
          "Are you sure you want to delete this certificate? This cannot be undone.",
        )}
        confirmLabel={t("common.delete", "Delete")}
        variant="danger"
        onConfirm={() => {
          if (deleteCertificateId) {
            deleteCertificate.mutate(deleteCertificateId, {
              onSuccess: () => {
                toast.success(
                  t("credentials.certificate_deleted", "Certificate deleted"),
                );
                setDeleteCertificateId(null);
              },
              onError: () =>
                toast.error(
                  t(
                    "credentials.certificate_delete_failed",
                    "Failed to delete certificate",
                  ),
                ),
            });
          }
        }}
        onCancel={() => setDeleteCertificateId(null)}
        loading={deleteCertificate.isPending}
      />
      <ConfirmModal
        isOpen={!!deleteTemplateId}
        title={t("credentials.delete_template", "Delete Template")}
        message={t(
          "credentials.delete_template_message",
          "Are you sure you want to delete this template? This cannot be undone.",
        )}
        confirmLabel={t("common.delete", "Delete")}
        variant="danger"
        onConfirm={() => {
          if (deleteTemplateId) {
            deleteTemplate.mutate(deleteTemplateId, {
              onSuccess: () => {
                toast.success(
                  t("credentials.template_deleted", "Template deleted"),
                );
                setDeleteTemplateId(null);
              },
              onError: () =>
                toast.error(
                  t(
                    "credentials.template_delete_failed",
                    "Failed to delete template",
                  ),
                ),
            });
          }
        }}
        onCancel={() => setDeleteTemplateId(null)}
        loading={deleteTemplate.isPending}
      />
    </motion.div>
  );
}
