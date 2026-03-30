import {
  Archive,
  Award,
  FileBadge,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  useCertificates,
  useCertificateTemplates,
  useCreateCertificateTemplate,
  useDeleteCertificateTemplate,
} from "../../../../hooks/admin-school/useCertificates";
import type { Certificate } from "../../../../types";
import IssueCertificateModal from "./IssueCertificateModal";

type CertTab = "issued" | "templates" | "revoked";

export default function Certificates() {
  const { t } = useTranslation();
  const [showModal, setShowModal] = useState(false);
  const [activeTab, setActiveTab] = useState<CertTab>("issued");
  const { data: certificates, isLoading, isError } = useCertificates();
  const { data: templates, isLoading: templatesLoading } =
    useCertificateTemplates();
  const createTemplate = useCreateCertificateTemplate();
  const deleteTemplate = useDeleteCertificateTemplate();
  const [showTemplateForm, setShowTemplateForm] = useState(false);
  const [deleteTemplateId, setDeleteTemplateId] = useState<string | null>(null);

  const stats = useMemo(() => {
    const all = certificates ?? [];
    return {
      total: all.length,
      active: all.filter(
        (c: Certificate) =>
          c.status?.toLowerCase() !== "revoked" &&
          c.status?.toLowerCase() !== "expired",
      ).length,
      revoked: all.filter(
        (c: Certificate) =>
          c.status?.toLowerCase() === "revoked" ||
          c.status?.toLowerCase() === "expired",
      ).length,
      templateCount: templates?.length ?? 0,
    };
  }, [certificates, templates]);

  const filtered = useMemo(() => {
    if (!certificates) return [];
    if (activeTab === "revoked")
      return certificates.filter(
        (c: Certificate) =>
          c.status?.toLowerCase() === "revoked" ||
          c.status?.toLowerCase() === "expired",
      );
    return certificates.filter(
      (c: Certificate) => c.status?.toLowerCase() !== "revoked",
    );
  }, [certificates, activeTab]);

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      {/* Gradient Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-indigo-500 to-indigo-700 p-5 text-white shadow-lg shadow-indigo-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <p className="text-xs uppercase tracking-wider text-white/70">
              Total Issued
            </p>
            <p className="text-2xl font-semibold mt-1">{stats.total}</p>
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-emerald-500 to-emerald-700 p-5 text-white shadow-lg shadow-emerald-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <p className="text-xs uppercase tracking-wider text-white/70">
              Active
            </p>
            <p className="text-2xl font-semibold mt-1">{stats.active}</p>
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-rose-500 to-rose-700 p-5 text-white shadow-lg shadow-rose-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <p className="text-xs uppercase tracking-wider text-white/70">
              Revoked
            </p>
            <p className="text-2xl font-semibold mt-1">{stats.revoked}</p>
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-violet-500 to-purple-700 p-5 text-white shadow-lg shadow-violet-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative">
            <p className="text-xs uppercase tracking-wider text-white/70">
              Templates
            </p>
            <p className="text-2xl font-semibold mt-1">{stats.templateCount}</p>
          </div>
        </div>
      </div>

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
            onClick={() => setShowModal(true)}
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
                    onClick={() => setShowTemplateForm(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors"
                  >
                    <Plus className="w-4 h-4" />
                    {t("common.create")}
                  </button>
                </div>

                {showTemplateForm && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const fd = new FormData(e.currentTarget);
                      createTemplate.mutate(
                        {
                          name: fd.get("name") as string,
                          type: fd.get("type") as string,
                          description: fd.get("description") as string,
                        },
                        {
                          onSuccess: () => {
                            setShowTemplateForm(false);
                            toast.success("Template created");
                          },
                        },
                      );
                    }}
                    className="mb-6 p-5 border border-indigo-200 bg-indigo-50/30 rounded-2xl space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="font-semibold text-gray-900">
                        {t("common.create")} Template
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowTemplateForm(false)}
                        className="text-gray-400 hover:text-gray-600"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                          Name *
                        </label>
                        <input
                          name="name"
                          required
                          className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-600 mb-1">
                          Type
                        </label>
                        <select
                          name="type"
                          className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                        >
                          <option value="completion">Completion</option>
                          <option value="achievement">Achievement</option>
                          <option value="participation">Participation</option>
                          <option value="honor">Honor Roll</option>
                          <option value="graduation">Graduation</option>
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-gray-600 mb-1">
                        Description
                      </label>
                      <textarea
                        name="description"
                        rows={2}
                        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={createTemplate.isPending}
                      className="px-5 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {createTemplate.isPending
                        ? "Creating..."
                        : "Create Template"}
                    </button>
                  </form>
                )}

                {templates?.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-16 text-gray-400">
                    <Award className="w-16 h-16 mb-4 opacity-10" />
                    <p className="font-semibold text-gray-600 mb-1">
                      No templates yet
                    </p>
                    <p className="text-sm">
                      Create reusable templates for different certificate types.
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
                          <button
                            onClick={() => setDeleteTemplateId(tpl.id)}
                            className="p-1.5 text-gray-300 hover:text-rose-500 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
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
                    {t("credentials.student_id")}
                  </th>
                  <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                    {t("credentials.issue_date")}
                  </th>
                  <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                    {t("credentials.status")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered?.map((cert: Certificate) => (
                  <tr
                    key={cert.id}
                    className="hover:bg-gray-50/50 transition-colors group"
                  >
                    <td className="py-4 px-6 font-medium text-gray-900 uppercase tracking-wide text-xs">
                      {cert.type}
                    </td>
                    <td className="py-4 px-6 text-sm text-gray-500">
                      {cert.student_id.slice(0, 8)}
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
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
      <IssueCertificateModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
      />
      <ConfirmModal
        isOpen={!!deleteTemplateId}
        title="Delete Template"
        message="Are you sure you want to delete this template? This cannot be undone."
        onConfirm={() => {
          if (deleteTemplateId)
            deleteTemplate.mutate(deleteTemplateId, {
              onSuccess: () => {
                toast.success("Template deleted");
                setDeleteTemplateId(null);
              },
            });
        }}
        onCancel={() => setDeleteTemplateId(null)}
      />
    </motion.div>
  );
}
