import {
  AlertTriangle,
  BookOpen,
  CheckCircle,
  Eye,
  GraduationCap,
  Loader2,
  Pause,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  useCreateEnrollment,
  useDeleteEnrollment,
  useEnrollments,
  useUpdateEnrollmentStatus,
} from "../../../../hooks/admin-school/useEnrollments";
import type {
  EnrollmentStatus,
  EnrollmentWithDetails,
} from "../../../../types";

const STATUS_COLORS: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  completed: "bg-blue-50 text-blue-700 border-blue-200",
  dropped: "bg-rose-50 text-rose-700 border-rose-200",
  suspended: "bg-amber-50 text-amber-700 border-amber-200",
};

const TABS = [
  { key: "all", label: "All", icon: Users },
  { key: "active", label: "Active", icon: CheckCircle },
  { key: "completed", label: "Completed", icon: BookOpen },
  { key: "dropped", label: "Dropped", icon: AlertTriangle },
  { key: "suspended", label: "Suspended", icon: Pause },
];

interface EnrollmentForm {
  student_id: string;
  course_id: string;
  enrollment_date: string;
}
const emptyForm: EnrollmentForm = {
  student_id: "",
  course_id: "",
  enrollment_date: new Date().toISOString().split("T")[0],
};

export default function Enrollment() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");
  const {
    data: enrollments,
    isLoading,
    isError,
  } = useEnrollments({ status: activeTab === "all" ? undefined : activeTab });
  const createEnrollment = useCreateEnrollment();
  const updateStatus = useUpdateEnrollmentStatus();
  const deleteEnrollment = useDeleteEnrollment();

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<EnrollmentForm>(emptyForm);
  const [detailItem, setDetailItem] = useState<EnrollmentWithDetails | null>(
    null,
  );
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const filtered = (enrollments ?? []).filter(
    (e) =>
      !search ||
      e.student_name?.toLowerCase().includes(search.toLowerCase()) ||
      e.course_name?.toLowerCase().includes(search.toLowerCase()),
  );

  const stats = useMemo(
    () => ({
      total: enrollments?.length ?? 0,
      active: enrollments?.filter((e) => e.status === "active").length ?? 0,
      completed:
        enrollments?.filter((e) => e.status === "completed").length ?? 0,
      dropped: enrollments?.filter((e) => e.status === "dropped").length ?? 0,
    }),
    [enrollments],
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createEnrollment.mutateAsync(form);
      toast.success("Enrollment created");
      setShowCreate(false);
      setForm(emptyForm);
    } catch {
      toast.error("Failed");
    }
  };

  const handleStatusChange = async (id: string, status: EnrollmentStatus) => {
    try {
      await updateStatus.mutateAsync({ id, status });
      toast.success(`Status → ${status}`);
    } catch {
      toast.error("Failed");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteEnrollment.mutateAsync(deleteTarget);
      toast.success("Deleted");
      setDeleteTarget(null);
    } catch {
      toast.error("Failed");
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
                Enrollments
              </p>
              <p className="text-2xl font-semibold mt-1">{stats.total}</p>
            </div>
            <GraduationCap className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-emerald-500 to-emerald-700 p-5 text-white shadow-lg shadow-emerald-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Active
              </p>
              <p className="text-2xl font-semibold mt-1">{stats.active}</p>
            </div>
            <CheckCircle className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-blue-500 to-blue-700 p-5 text-white shadow-lg shadow-blue-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Completed
              </p>
              <p className="text-2xl font-semibold mt-1">{stats.completed}</p>
            </div>
            <BookOpen className="w-8 h-8 text-white/40" />
          </div>
        </div>
        <div className="relative overflow-hidden rounded-2xl bg-linear-to-br from-rose-500 to-pink-600 p-5 text-white shadow-lg shadow-rose-500/20">
          <div className="absolute -inset-e-4 -top-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
          <div className="relative flex items-center justify-between">
            <div>
              <p className="text-xs uppercase tracking-wider text-white/70">
                Dropped
              </p>
              <p className="text-2xl font-semibold mt-1">{stats.dropped}</p>
            </div>
            <AlertTriangle className="w-8 h-8 text-white/40" />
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
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 shrink-0">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {t("admissions.enrollment", "Enrollment")}
            </h2>
            <p className="text-sm text-gray-500 mt-0.5">
              {stats.total} enrollments &middot; {stats.active} active &middot;{" "}
              {stats.completed} completed
            </p>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer shrink-0 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
          >
            <UserPlus className="w-4 h-4" /> New Enrollment
          </button>
        </div>

        <div className="relative mb-4 shrink-0">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by student or course..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
          <table className="w-full text-start border-collapse">
            <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
              <tr>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  Student
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden md:table-cell">
                  Course
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  Status
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 hidden lg:table-cell">
                  Date
                </th>
                <th className="py-3 px-4 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {filtered.length > 0 ? (
                filtered.map((e) => (
                  <tr
                    key={e.id}
                    className="hover:bg-gray-50/50 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                          <GraduationCap className="w-4 h-4" />
                        </div>
                        <div className="font-medium text-gray-900 text-sm">
                          {e.student_name}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-sm text-gray-500 hidden md:table-cell">
                      {e.course_name || "—"}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[e.status] || "bg-gray-50 text-gray-600 border-gray-200"}`}
                      >
                        {e.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-xs text-gray-400 hidden lg:table-cell">
                      {e.enrollment_date
                        ? new Date(e.enrollment_date).toLocaleDateString()
                        : "—"}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex gap-1">
                        <button
                          onClick={() => setDetailItem(e)}
                          className="p-1.5 hover:bg-gray-100 rounded-lg"
                        >
                          <Eye className="w-4 h-4 text-gray-500" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(e.id)}
                          className="p-1.5 hover:bg-red-50 rounded-lg"
                        >
                          <Trash2 className="w-4 h-4 text-red-400" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-gray-400">
                    No enrollments found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Detail slide-over */}
      {detailItem && (
        <div
          className="fixed inset-0 bg-black/30 z-50 flex justify-end"
          onClick={() => setDetailItem(null)}
        >
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b bg-linear-to-r from-indigo-600 to-purple-600 text-white">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-bold">Enrollment Details</h2>
                <button
                  onClick={() => setDetailItem(null)}
                  className="p-2 hover:bg-white/10 rounded-xl"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="text-xl font-bold">{detailItem.student_name}</div>
              <div className="text-white/80 text-sm mt-1">
                {detailItem.course_name}
              </div>
            </div>
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="text-gray-400 text-xs uppercase block mb-1">
                    Status
                  </label>
                  <span
                    className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_COLORS[detailItem.status]}`}
                  >
                    {detailItem.status}
                  </span>
                </div>
                <div>
                  <label className="text-gray-400 text-xs uppercase block mb-1">
                    Date
                  </label>
                  <span className="font-medium">
                    {detailItem.enrollment_date
                      ? new Date(
                          detailItem.enrollment_date,
                        ).toLocaleDateString()
                      : "—"}
                  </span>
                </div>
              </div>
              <div>
                <label className="text-xs text-gray-400 uppercase block mb-2">
                  Change Status
                </label>
                <div className="flex flex-wrap gap-2">
                  {(
                    [
                      "active",
                      "completed",
                      "dropped",
                      "suspended",
                    ] as EnrollmentStatus[]
                  )
                    .filter((s) => s !== detailItem.status)
                    .map((s) => (
                      <button
                        key={s}
                        onClick={() => {
                          handleStatusChange(detailItem.id, s);
                          setDetailItem({ ...detailItem, status: s });
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${STATUS_COLORS[s]} hover:opacity-80 cursor-pointer capitalize`}
                      >
                        {s}
                      </button>
                    ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">New Enrollment</h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1 hover:bg-gray-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Student ID *
                </label>
                <input
                  required
                  placeholder="Enter student UUID"
                  value={form.student_id}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, student_id: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Course ID *
                </label>
                <input
                  required
                  placeholder="Enter course UUID"
                  value={form.course_id}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, course_id: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Enrollment Date
                </label>
                <input
                  type="date"
                  value={form.enrollment_date}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      enrollment_date: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createEnrollment.isPending}
                className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2"
              >
                {createEnrollment.isPending && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}{" "}
                Create
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Enrollment"
        message="Are you sure? This will permanently remove this enrollment record."
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteEnrollment.isPending}
      />
    </motion.div>
  );
}
