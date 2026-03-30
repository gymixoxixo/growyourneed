import {
  AlertCircle,
  CheckCircle,
  ChevronDown,
  Clock,
  Edit2,
  Eye,
  GraduationCap,
  Loader2,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  useApplications,
  useCreateApplication,
  useDeleteApplication,
  useUpdateApplication,
  useUpdateApplicationStatus,
} from "../../../../hooks/admin-school/useApplications";
import type { Application, ApplicationStatus } from "../../../../types";

const STATUSES = ["pending", "reviewing", "accepted", "rejected"] as const;

const STATUS_CONFIG: Record<
  ApplicationStatus,
  {
    label: string;
    color: string;
    bg: string;
    border: string;
    icon: React.ElementType;
  }
> = {
  pending: {
    label: "Pending",
    color: "text-amber-700",
    bg: "bg-amber-50",
    border: "border-amber-200",
    icon: Clock,
  },
  reviewing: {
    label: "Reviewing",
    color: "text-blue-700",
    bg: "bg-blue-50",
    border: "border-blue-200",
    icon: AlertCircle,
  },
  accepted: {
    label: "Accepted",
    color: "text-emerald-700",
    bg: "bg-emerald-50",
    border: "border-emerald-200",
    icon: CheckCircle,
  },
  rejected: {
    label: "Rejected",
    color: "text-rose-700",
    bg: "bg-rose-50",
    border: "border-rose-200",
    icon: XCircle,
  },
};

const TABS = [
  { key: "all", label: "All", icon: UserPlus },
  { key: "pending", label: "Pending", icon: Clock },
  { key: "reviewing", label: "Reviewing", icon: AlertCircle },
  { key: "accepted", label: "Accepted", icon: CheckCircle },
  { key: "rejected", label: "Rejected", icon: XCircle },
];

interface ApplicationFormData {
  student_name: string;
  parent_name: string;
  email: string;
  phone: string;
  grade_applying_for: string;
  notes: string;
}

const emptyForm: ApplicationFormData = {
  student_name: "",
  parent_name: "",
  email: "",
  phone: "",
  grade_applying_for: "",
  notes: "",
};

export default function Applications() {
  const { t } = useTranslation();
  const { data: applications, isLoading, isError } = useApplications();
  const createApp = useCreateApplication();
  const updateApp = useUpdateApplication();
  const updateStatus = useUpdateApplicationStatus();
  const deleteApp = useDeleteApplication();

  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editingApp, setEditingApp] = useState<Application | null>(null);
  const [detailApp, setDetailApp] = useState<Application | null>(null);
  const [form, setForm] = useState<ApplicationFormData>(emptyForm);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const filtered = (applications ?? []).filter((app) => {
    const matchTab = activeTab === "all" || app.status === activeTab;
    const matchSearch =
      !search ||
      app.student_name?.toLowerCase().includes(search.toLowerCase()) ||
      app.email?.toLowerCase().includes(search.toLowerCase()) ||
      app.parent_name?.toLowerCase().includes(search.toLowerCase());
    return matchTab && matchSearch;
  });

  const stats = useMemo(
    () => ({
      total: applications?.length ?? 0,
      pending: applications?.filter((a) => a.status === "pending").length ?? 0,
      reviewing:
        applications?.filter((a) => a.status === "reviewing").length ?? 0,
      accepted:
        applications?.filter((a) => a.status === "accepted").length ?? 0,
      rejected:
        applications?.filter((a) => a.status === "rejected").length ?? 0,
    }),
    [applications],
  );

  const openCreate = () => {
    setEditingApp(null);
    setForm(emptyForm);
    setShowModal(true);
  };
  const openEdit = (app: Application) => {
    setEditingApp(app);
    setForm({
      student_name: app.student_name || "",
      parent_name: app.parent_name || "",
      email: app.email || "",
      phone: app.phone || "",
      grade_applying_for: app.grade_applying_for || "",
      notes: app.notes || "",
    });
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingApp) {
        await updateApp.mutateAsync({ id: editingApp.id, ...form });
        toast.success("Application updated");
      } else {
        await createApp.mutateAsync(form);
        toast.success("Application created");
      }
      setShowModal(false);
      setEditingApp(null);
    } catch {
      toast.error("Failed to save application");
    }
  };

  const handleStatusChange = async (id: string, status: ApplicationStatus) => {
    try {
      await updateStatus.mutateAsync({ id, status });
      toast.success(`Status updated to ${status}`);
    } catch {
      toast.error("Failed to update status");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteApp.mutateAsync(deleteTarget);
      toast.success("Application deleted");
      setDeleteTarget(null);
      if (detailApp?.id === deleteTarget) setDetailApp(null);
    } catch {
      toast.error("Failed to delete");
    }
  };

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      {/* Gradient Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-indigo-500 to-indigo-700 p-5 text-white shadow-lg shadow-indigo-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Applications
              </p>
              <p className="text-2xl font-semibold mt-1">{stats.total}</p>
            </div>
            <UserPlus className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-amber-500 to-orange-600 p-5 text-white shadow-lg shadow-amber-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Pending
              </p>
              <p className="text-2xl font-semibold mt-1">{stats.pending}</p>
            </div>
            <Clock className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-emerald-500 to-emerald-700 p-5 text-white shadow-lg shadow-emerald-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Accepted
              </p>
              <p className="text-2xl font-semibold mt-1">{stats.accepted}</p>
            </div>
            <CheckCircle className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-rose-500 to-pink-600 p-5 text-white shadow-lg shadow-rose-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Rejected
              </p>
              <p className="text-2xl font-semibold mt-1">{stats.rejected}</p>
            </div>
            <XCircle className="w-8 h-8 text-white/40" />
          </div>
        </div>
      </div>

      {/* Inline Pill Tabs */}
      <div className="flex items-center gap-2 flex-wrap">
        {TABS.map((tab) => (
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

      {/* Content Card */}
      <div className="flex-1 bg-white rounded-2xl p-4 md:p-6 xl:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 shrink-0">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {t("admissions.applications", "Applications")}
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {stats.total} total &middot; {stats.pending} pending review
            </p>
          </div>
          <button
            onClick={openCreate}
            className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer shrink-0 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
          >
            <Plus className="w-4 h-4" /> New Application
          </button>
        </div>

        {/* Search */}
        <div className="relative mb-4 shrink-0">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name, email, or parent..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Table */}
        <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
          <table className="w-full text-start border-collapse">
            <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
              <tr>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  Student
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden md:table-cell">
                  Parent
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden lg:table-cell">
                  Contact
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  Grade
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  Status
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.length > 0 ? (
                filtered.map((app) => {
                  const cfg =
                    STATUS_CONFIG[app.status] || STATUS_CONFIG.pending;
                  return (
                    <tr
                      key={app.id}
                      className="hover:bg-gray-50/50 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-medium text-gray-900 text-sm">
                          {app.student_name}
                        </div>
                        <div className="text-xs text-gray-400 md:hidden">
                          {app.parent_name}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-sm text-gray-600 hidden md:table-cell">
                        {app.parent_name || "—"}
                      </td>
                      <td className="py-3 px-4 hidden lg:table-cell">
                        <div className="text-sm text-gray-600 flex items-center gap-1">
                          <Mail className="w-3 h-3" />
                          {app.email}
                        </div>
                        {app.phone && (
                          <div className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                            <Phone className="w-3 h-3" />
                            {app.phone}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-indigo-50 text-indigo-700 text-xs font-semibold rounded-lg">
                          <GraduationCap className="w-3 h-3" />
                          {app.grade_applying_for}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="relative group">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border ${cfg.bg} ${cfg.color} ${cfg.border} cursor-pointer`}
                          >
                            <cfg.icon className="w-3 h-3" />
                            {cfg.label}
                            <ChevronDown className="w-3 h-3 opacity-50" />
                          </span>
                          <div className="hidden group-hover:block absolute top-full inset-s-0 mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-20 py-1 min-w-35">
                            {STATUSES.map((s) => (
                              <button
                                key={s}
                                onClick={() => handleStatusChange(app.id, s)}
                                className={`w-full text-start px-3 py-1.5 text-xs hover:bg-gray-50 flex items-center gap-2 ${app.status === s ? "font-bold" : ""}`}
                              >
                                {STATUS_CONFIG[s].label}
                              </button>
                            ))}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setDetailApp(app)}
                            className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
                            title="View"
                          >
                            <Eye className="w-4 h-4 text-gray-500" />
                          </button>
                          <button
                            onClick={() => openEdit(app)}
                            className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
                            title="Edit"
                          >
                            <Edit2 className="w-4 h-4 text-gray-500" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(app.id)}
                            className="p-1.5 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-4 h-4 text-red-400" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    No applications found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail slide-over */}
      {detailApp && (
        <div
          className="fixed inset-0 bg-black/30 z-50 flex justify-end"
          onClick={() => setDetailApp(null)}
        >
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b bg-linear-to-r from-indigo-600 to-purple-600 text-white">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-lg font-bold">Application Details</h2>
                <button
                  onClick={() => setDetailApp(null)}
                  className="p-2 hover:bg-white/10 rounded-xl"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="text-xl font-bold">{detailApp.student_name}</div>
              <div className="text-white/70 text-sm mt-1">
                {detailApp.email}
              </div>
            </div>
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase mb-1">
                    Parent / Guardian
                  </div>
                  <div className="text-sm font-medium text-gray-900">
                    {detailApp.parent_name || "—"}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase mb-1">
                    Phone
                  </div>
                  <div className="text-sm font-medium text-gray-900">
                    {detailApp.phone || "—"}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase mb-1">
                    Grade Applying For
                  </div>
                  <div className="text-sm font-medium text-gray-900">
                    {detailApp.grade_applying_for}
                  </div>
                </div>
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase mb-1">
                    Status
                  </div>
                  {(() => {
                    const cfg =
                      STATUS_CONFIG[detailApp.status] || STATUS_CONFIG.pending;
                    return (
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium border ${cfg.bg} ${cfg.color} ${cfg.border}`}
                      >
                        <cfg.icon className="w-3 h-3" />
                        {cfg.label}
                      </span>
                    );
                  })()}
                </div>
              </div>
              {detailApp.notes && (
                <div>
                  <div className="text-xs font-medium text-gray-400 uppercase mb-1">
                    Notes
                  </div>
                  <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded-xl">
                    {detailApp.notes}
                  </p>
                </div>
              )}
              <div className="text-xs text-gray-400">
                Applied:{" "}
                {detailApp.created_at
                  ? new Date(detailApp.created_at).toLocaleDateString()
                  : "—"}
              </div>
              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => {
                    openEdit(detailApp);
                    setDetailApp(null);
                  }}
                  className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-700 py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <Edit2 className="w-4 h-4" />
                  Edit
                </button>
                <button
                  onClick={() => {
                    setDeleteTarget(detailApp.id);
                    setDetailApp(null);
                  }}
                  className="bg-red-50 hover:bg-red-100 text-red-600 py-2.5 px-4 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
              <div className="border-t pt-4">
                <div className="text-xs font-medium text-gray-400 uppercase mb-2">
                  Quick Status Change
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {STATUSES.map((s) => {
                    const cfg = STATUS_CONFIG[s];
                    return (
                      <button
                        key={s}
                        onClick={() => {
                          handleStatusChange(detailApp.id, s);
                          setDetailApp({ ...detailApp, status: s });
                        }}
                        className={`py-2 rounded-xl text-xs font-medium border transition-colors ${detailApp.status === s ? `${cfg.bg} ${cfg.color} ${cfg.border}` : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"}`}
                      >
                        {cfg.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {editingApp ? "Edit Application" : "New Application"}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Student Name *
                </label>
                <input
                  required
                  value={form.student_name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, student_name: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Parent / Guardian Name
                </label>
                <input
                  value={form.parent_name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, parent_name: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Email *
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, email: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Phone
                  </label>
                  <input
                    value={form.phone}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, phone: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Grade Applying For *
                </label>
                <input
                  required
                  value={form.grade_applying_for}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      grade_applying_for: e.target.value,
                    }))
                  }
                  placeholder="e.g. Grade 5, KG-2"
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Notes
                </label>
                <textarea
                  rows={3}
                  value={form.notes}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, notes: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createApp.isPending || updateApp.isPending}
                className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2"
              >
                {(createApp.isPending || updateApp.isPending) && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                {editingApp ? "Update" : "Create"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Application"
        message="Are you sure you want to delete this application? This action cannot be undone."
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteApp.isPending}
      />
    </motion.div>
  );
}
