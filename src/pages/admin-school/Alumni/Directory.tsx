import {
  Briefcase,
  CalendarDays,
  DollarSign,
  Eye,
  GraduationCap,
  Loader2,
  Mail,
  MapPin,
  Plus,
  Search,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  useAlumni,
  useAlumniStats,
  useCreateAlumni,
  useDeleteAlumni,
  useUpdateAlumni,
  type Alumni,
  type CreateAlumniPayload,
} from "../../../hooks/admin-school/useAlumni";

const ENGAGEMENT_COLORS: Record<string, string> = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  moderate: "bg-blue-50 text-blue-700 border-blue-200",
  low: "bg-amber-50 text-amber-700 border-amber-200",
  inactive: "bg-gray-100 text-gray-500 border-gray-200",
};

const emptyForm: CreateAlumniPayload = {
  name: "",
  email: "",
  phone: "",
  graduation_year: new Date().getFullYear(),
  degree: "",
  department: "",
  current_company: "",
  current_position: "",
  location: "",
  linkedin_url: "",
  engagement_level: "active",
  notes: "",
};

export default function Directory() {
  const [search, setSearch] = useState("");
  const { data: alumni, isLoading, isError } = useAlumni();
  const { data: stats } = useAlumniStats();
  const createAlumni = useCreateAlumni();
  const updateAlumni = useUpdateAlumni();
  const deleteAlumni = useDeleteAlumni();

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<CreateAlumniPayload>(emptyForm);
  const [editId, setEditId] = useState<string | null>(null);
  const [detailItem, setDetailItem] = useState<Alumni | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const filtered = (alumni ?? []).filter(
    (a: Alumni) =>
      !search ||
      a.name?.toLowerCase().includes(search.toLowerCase()) ||
      a.email?.toLowerCase().includes(search.toLowerCase()) ||
      a.department?.toLowerCase().includes(search.toLowerCase()),
  );

  const openEdit = (a: Alumni) => {
    setEditId(a.id);
    setForm({
      name: a.name,
      email: a.email,
      phone: a.phone,
      graduation_year: a.graduation_year,
      degree: a.degree,
      department: a.department,
      current_company: a.current_company,
      current_position: a.current_position,
      location: a.location,
      linkedin_url: a.linkedin_url,
      engagement_level: a.engagement_level,
      notes: a.notes,
    });
    setShowCreate(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editId) {
        await updateAlumni.mutateAsync({ id: editId, ...form });
        toast.success("Alumni updated");
      } else {
        await createAlumni.mutateAsync(form);
        toast.success("Alumni added");
      }
      setShowCreate(false);
      setForm(emptyForm);
      setEditId(null);
    } catch {
      toast.error("Failed");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteAlumni.mutateAsync(deleteTarget);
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
      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Total Alumni",
            value: stats?.total_alumni ?? alumni?.length ?? 0,
            icon: GraduationCap,
            gradient: "from-indigo-500 to-indigo-700",
            shadow: "shadow-indigo-500/20",
          },
          {
            label: "Active",
            value: stats?.active_alumni ?? 0,
            icon: Users,
            gradient: "from-emerald-500 to-emerald-700",
            shadow: "shadow-emerald-500/20",
          },
          {
            label: "Total Donations",
            value: `$${(stats?.total_donations ?? 0).toLocaleString()}`,
            icon: DollarSign,
            gradient: "from-purple-500 to-purple-700",
            shadow: "shadow-purple-500/20",
          },
          {
            label: "By Year",
            value: stats?.by_year?.length ?? 0,
            icon: CalendarDays,
            gradient: "from-blue-500 to-blue-700",
            shadow: "shadow-blue-500/20",
          },
        ].map(({ label, value, icon: Icon, gradient, shadow }) => (
          <div
            key={label}
            className={`relative overflow-hidden bg-linear-to-br ${gradient} rounded-2xl p-5 text-white shadow-lg ${shadow}`}
          >
            <div className="absolute -top-4 -inset-e-4 w-24 h-24 rounded-full bg-white/10 blur-2xl" />
            <Icon className="absolute bottom-3 inset-e-3 w-8 h-8 text-white/20" />
            <p className="text-sm text-white/80">{label}</p>
            <p className="text-2xl font-bold mt-1">{value}</p>
          </div>
        ))}
      </div>

      <div className="bg-white rounded-2xl md:rounded-4xl p-4 md:p-6 xl:p-8 shadow-sm flex flex-col min-h-0 overflow-hidden flex-1">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 shrink-0">
          <h2 className="text-xl font-bold text-gray-900">Alumni Directory</h2>
          <button
            onClick={() => {
              setEditId(null);
              setForm(emptyForm);
              setShowCreate(true);
            }}
            className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" /> Add Alumni
          </button>
        </div>

        <div className="relative mb-4 shrink-0">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder="Search by name, email, department..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {/* Card grid */}
        <div className="flex-1 min-h-0 overflow-auto">
          {filtered.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filtered.map((a: Alumni) => (
                <div
                  key={a.id}
                  className="border border-gray-100 rounded-xl p-4 hover:shadow-md transition-shadow group"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-sm shrink-0">
                        {a.name?.charAt(0) || "?"}
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900 text-sm">
                          {a.name}
                        </h3>
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${ENGAGEMENT_COLORS[a.engagement_level] || "bg-gray-100 text-gray-500 border-gray-200"}`}
                        >
                          {a.engagement_level || "unknown"}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => setDetailItem(a)}
                        className="p-1.5 hover:bg-gray-100 rounded-lg"
                      >
                        <Eye className="w-4 h-4 text-gray-500" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(a.id)}
                        className="p-1.5 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4 text-red-400" />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1.5 text-xs text-gray-500">
                    {a.current_position && a.current_company && (
                      <div className="flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5" />
                        <span className="truncate">
                          {a.current_position} at {a.current_company}
                        </span>
                      </div>
                    )}
                    {a.location && (
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5" />
                        <span className="truncate">{a.location}</span>
                      </div>
                    )}
                    {a.email && (
                      <div className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5" />
                        <span className="truncate">{a.email}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100 text-xs">
                    <span className="text-gray-400">
                      <GraduationCap className="w-3.5 h-3.5 inline me-1" />
                      Class of {a.graduation_year}
                    </span>
                    <button
                      onClick={() => openEdit(a)}
                      className="text-indigo-600 font-medium hover:underline"
                    >
                      Edit
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-12 text-center text-gray-400">
              No alumni found
            </div>
          )}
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
                <h2 className="text-lg font-bold">Alumni Details</h2>
                <button
                  onClick={() => setDetailItem(null)}
                  className="p-2 hover:bg-white/10 rounded-xl"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center font-bold text-xl">
                  {detailItem.name?.charAt(0)}
                </div>
                <div>
                  <div className="text-xl font-bold">{detailItem.name}</div>
                  <div className="text-white/80 text-sm">
                    Class of {detailItem.graduation_year}
                  </div>
                </div>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                {[
                  { label: "Email", value: detailItem.email },
                  { label: "Phone", value: detailItem.phone },
                  { label: "Degree", value: detailItem.degree },
                  { label: "Department", value: detailItem.department },
                  { label: "Company", value: detailItem.current_company },
                  { label: "Position", value: detailItem.current_position },
                  { label: "Location", value: detailItem.location },
                  { label: "Engagement", value: detailItem.engagement_level },
                  {
                    label: "Total Donations",
                    value: detailItem.total_donations
                      ? `$${detailItem.total_donations.toLocaleString()}`
                      : null,
                  },
                ]
                  .filter((f) => f.value)
                  .map(({ label, value }) => (
                    <div key={label}>
                      <span className="text-gray-400 text-xs uppercase block mb-1">
                        {label}
                      </span>
                      <span className="font-medium text-gray-900">{value}</span>
                    </div>
                  ))}
              </div>
              {detailItem.linkedin_url && (
                <a
                  href={detailItem.linkedin_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 text-sm text-indigo-600 hover:underline"
                >
                  LinkedIn Profile
                </a>
              )}
              {detailItem.notes && (
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    Notes
                  </span>
                  <p className="text-sm text-gray-600 bg-gray-50 p-3 rounded-xl">
                    {detailItem.notes}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Create/Edit modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
          >
            <div className="flex items-center justify-between p-5 border-b sticky top-0 bg-white rounded-t-2xl z-10">
              <h3 className="font-bold text-lg">
                {editId ? "Edit Alumni" : "Add Alumni"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setShowCreate(false);
                  setEditId(null);
                }}
                className="p-1 hover:bg-gray-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Full Name *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, name: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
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
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Graduation Year *
                  </label>
                  <input
                    type="number"
                    required
                    min={1900}
                    max={2100}
                    value={form.graduation_year}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        graduation_year: parseInt(e.target.value) || 0,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Degree
                  </label>
                  <input
                    value={form.degree}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, degree: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Department
                </label>
                <input
                  value={form.department}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, department: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Company
                  </label>
                  <input
                    value={form.current_company}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        current_company: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    Position
                  </label>
                  <input
                    value={form.current_position}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        current_position: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Location
                </label>
                <input
                  value={form.location}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, location: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  LinkedIn URL
                </label>
                <input
                  value={form.linkedin_url}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, linkedin_url: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Engagement Level
                </label>
                <select
                  value={form.engagement_level}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, engagement_level: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                >
                  <option value="active">Active</option>
                  <option value="moderate">Moderate</option>
                  <option value="low">Low</option>
                  <option value="inactive">Inactive</option>
                </select>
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
            <div className="flex justify-end gap-3 p-5 border-t sticky bottom-0 bg-white rounded-b-2xl">
              <button
                type="button"
                onClick={() => {
                  setShowCreate(false);
                  setEditId(null);
                }}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createAlumni.isPending || updateAlumni.isPending}
                className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2"
              >
                {(createAlumni.isPending || updateAlumni.isPending) && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}{" "}
                {editId ? "Update" : "Add"}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Alumni"
        message="This will permanently remove this alumni record."
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
