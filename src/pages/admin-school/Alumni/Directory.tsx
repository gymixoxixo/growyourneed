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
  X,
} from "lucide-react";
import { isAxiosError } from "axios";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  adminAlumniEngagementLevels,
  adminAlumniGraduationYearMax,
  adminAlumniGraduationYearMin,
  type AdminAlumniEngagementLevel,
} from "../../../../shared/admin-alumni";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import { SummaryChipStrip } from "../../../components/SummaryChipStrip";
import {
  useAlumni,
  useAlumniStats,
  useCreateAlumni,
  useDeleteAlumni,
  useUpdateAlumni,
  type Alumni,
  type CreateAlumniPayload,
} from "../../../hooks/admin-school/useAlumni";

const ENGAGEMENT_COLORS: Record<AdminAlumniEngagementLevel, string> = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  moderate: "bg-blue-50 text-blue-700 border-blue-200",
  inactive: "bg-gray-100 text-gray-500 border-gray-200",
};

function createEmptyForm(): CreateAlumniPayload {
  return {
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
}

function getErrorMessage(error: Error, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return error.message || fallback;
}

function isEngagementLevel(value: string): value is AdminAlumniEngagementLevel {
  return adminAlumniEngagementLevels.some((level) => level === value);
}

export default function Directory() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const { data: alumni, isLoading, isError, refetch } = useAlumni();
  const {
    data: stats,
    isError: isStatsError,
    refetch: refetchStats,
  } = useAlumniStats();
  const createAlumni = useCreateAlumni();
  const updateAlumni = useUpdateAlumni();
  const deleteAlumni = useDeleteAlumni();

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState<CreateAlumniPayload>(createEmptyForm);
  const [editId, setEditId] = useState<string | null>(null);
  const [detailItem, setDetailItem] = useState<Alumni | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) {
      return alumni ?? [];
    }
    return (alumni ?? []).filter(
      (item) =>
        item.name.toLowerCase().includes(term) ||
        (item.email ?? "").toLowerCase().includes(term) ||
        (item.department ?? "").toLowerCase().includes(term),
    );
  }, [alumni, search]);

  const currencyFormatter = useMemo(
    () =>
      new Intl.NumberFormat(undefined, {
        style: "currency",
        currency: "USD",
        maximumFractionDigits: 0,
      }),
    [],
  );

  const resetForm = () => {
    setForm(createEmptyForm());
    setEditId(null);
  };

  const closeForm = () => {
    setShowCreate(false);
    resetForm();
  };

  const openCreate = () => {
    resetForm();
    setShowCreate(true);
  };

  const openEdit = (item: Alumni) => {
    setEditId(item.id);
    setForm({
      name: item.name,
      email: item.email ?? "",
      phone: item.phone ?? "",
      graduation_year: item.graduation_year,
      degree: item.degree ?? "",
      department: item.department ?? "",
      current_company: item.current_company ?? "",
      current_position: item.current_position ?? "",
      location: item.location ?? "",
      linkedin_url: item.linkedin_url ?? "",
      engagement_level: item.engagement_level,
      notes: item.notes ?? "",
    });
    setShowCreate(true);
  };

  const engagementLabel = (level: AdminAlumniEngagementLevel) =>
    t(`alumni.engagement.${level}`, level);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editId) {
        await updateAlumni.mutateAsync({ id: editId, ...form });
        toast.success(t("alumni.directory.updated", "Alumni updated"));
      } else {
        await createAlumni.mutateAsync(form);
        toast.success(t("alumni.directory.added", "Alumni added"));
      }
      closeForm();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? getErrorMessage(
              error,
              t("alumni.directory.save_failed", "Failed to save alumni"),
            )
          : t("alumni.directory.save_failed", "Failed to save alumni"),
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) {
      return;
    }
    try {
      await deleteAlumni.mutateAsync(deleteTarget);
      toast.success(t("alumni.directory.deleted", "Alumni deleted"));
      setDeleteTarget(null);
      if (detailItem?.id === deleteTarget) {
        setDetailItem(null);
      }
    } catch (error) {
      toast.error(
        error instanceof Error
          ? getErrorMessage(
              error,
              t("alumni.directory.delete_failed", "Failed to delete alumni"),
            )
          : t("alumni.directory.delete_failed", "Failed to delete alumni"),
      );
    }
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2
          className="w-8 h-8 text-indigo-500 animate-spin"
          aria-label={t("common.loading", "Loading")}
        />
      </div>
    );
  }

  if (isError || isStatsError) {
    return (
      <ErrorState
        message={t(
          "alumni.directory.load_failed",
          "Failed to load alumni directory.",
        )}
        onRetry={() => {
          void refetch();
          void refetchStats();
        }}
      />
    );
  }

  const summaryItems = [
    {
      key: "alumni",
      label: t("alumni.directory.total_alumni", "Total alumni"),
      value: stats?.total ?? alumni?.length ?? 0,
      icon: GraduationCap,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "active",
      label: t("alumni.directory.active", "Active"),
      value: stats?.active ?? 0,
      icon: GraduationCap,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "donations",
      label: t("alumni.directory.total_donations", "Total donations"),
      value: currencyFormatter.format(stats?.total_donations ?? 0),
      icon: DollarSign,
      iconClassName: "text-violet-600",
      iconContainerClassName: "bg-violet-50",
      surfaceClassName: "ring-violet-100",
    },
    {
      key: "years",
      label: t("alumni.directory.class_years", "Class years"),
      value: stats?.by_year.length ?? 0,
      icon: CalendarDays,
      iconClassName: "text-sky-600",
      iconContainerClassName: "bg-sky-50",
      surfaceClassName: "ring-sky-100",
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <SummaryChipStrip
        items={summaryItems}
        leading={
          <>
            <div>
              <h2 className="text-xl font-bold text-gray-900">
                {t("alumni.directory.title", "Alumni directory")}
              </h2>
              <p className="mt-0.5 text-sm text-gray-500">
                {t(
                  "alumni.directory.subtitle",
                  "Search alumni records, engagement, and donation activity.",
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={openCreate}
              className="cursor-pointer shrink-0 flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              {t("alumni.directory.add_alumni", "Add alumni")}
            </button>
          </>
        }
      />

      <div className="bg-white rounded-2xl md:rounded-4xl p-4 md:p-6 xl:p-8 shadow-sm flex flex-col min-h-0 overflow-hidden flex-1">
        <div className="relative mb-4 shrink-0">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={t(
              "alumni.directory.search_placeholder",
              "Search by name, email, or department",
            )}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex-1 min-h-0 overflow-auto">
          {filtered.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className="border border-gray-100 rounded-xl p-4 hover:shadow-md transition-shadow group"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-indigo-50 text-indigo-600 flex items-center justify-center font-bold text-sm shrink-0">
                        {item.name.charAt(0)}
                      </div>
                      <div>
                        <h3 className="font-semibold text-gray-900 text-sm">
                          {item.name}
                        </h3>
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium border ${ENGAGEMENT_COLORS[item.engagement_level]}`}
                        >
                          {engagementLabel(item.engagement_level)}
                        </span>
                      </div>
                    </div>
                    <div className="flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={() => setDetailItem(item)}
                        className="p-1.5 hover:bg-gray-100 rounded-lg"
                        aria-label={t("common.view", "View")}
                      >
                        <Eye className="w-4 h-4 text-gray-500" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item.id)}
                        className="p-1.5 hover:bg-red-50 rounded-lg"
                        aria-label={t("common.delete", "Delete")}
                      >
                        <Trash2 className="w-4 h-4 text-red-400" />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-1.5 text-xs text-gray-500">
                    {item.current_position && item.current_company && (
                      <div className="flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5" />
                        <span className="truncate">
                          {t(
                            "alumni.directory.position_at_company",
                            "{{position}} at {{company}}",
                            {
                              position: item.current_position,
                              company: item.current_company,
                            },
                          )}
                        </span>
                      </div>
                    )}
                    {item.location && (
                      <div className="flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5" />
                        <span className="truncate">{item.location}</span>
                      </div>
                    )}
                    {item.email && (
                      <div className="flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5" />
                        <span className="truncate">{item.email}</span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100 text-xs">
                    <span className="text-gray-400">
                      <GraduationCap className="w-3.5 h-3.5 inline me-1" />
                      {t("alumni.class_of", "Class of {{year}}", {
                        year: item.graduation_year,
                      })}
                    </span>
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      className="text-indigo-600 font-medium hover:underline"
                    >
                      {t("common.edit", "Edit")}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-12 text-center text-gray-400">
              {t("alumni.directory.empty", "No alumni found")}
            </div>
          )}
        </div>
      </div>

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
                <h2 className="text-lg font-bold">
                  {t("alumni.directory.details_title", "Alumni details")}
                </h2>
                <button
                  type="button"
                  onClick={() => setDetailItem(null)}
                  className="p-2 hover:bg-white/10 rounded-xl"
                  aria-label={t("common.close", "Close")}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center font-bold text-xl">
                  {detailItem.name.charAt(0)}
                </div>
                <div>
                  <div className="text-xl font-bold">{detailItem.name}</div>
                  <div className="text-white/80 text-sm">
                    {t("alumni.class_of", "Class of {{year}}", {
                      year: detailItem.graduation_year,
                    })}
                  </div>
                </div>
              </div>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-sm">
                {[
                  {
                    label: t("common.email", "Email"),
                    value: detailItem.email,
                  },
                  {
                    label: t("common.phone", "Phone"),
                    value: detailItem.phone,
                  },
                  {
                    label: t("alumni.directory.degree", "Degree"),
                    value: detailItem.degree,
                  },
                  {
                    label: t("alumni.directory.department", "Department"),
                    value: detailItem.department,
                  },
                  {
                    label: t("alumni.directory.company", "Company"),
                    value: detailItem.current_company,
                  },
                  {
                    label: t("alumni.directory.position", "Position"),
                    value: detailItem.current_position,
                  },
                  {
                    label: t("alumni.directory.location", "Location"),
                    value: detailItem.location,
                  },
                  {
                    label: t("alumni.directory.engagement", "Engagement"),
                    value: engagementLabel(detailItem.engagement_level),
                  },
                  {
                    label: t(
                      "alumni.directory.total_donations",
                      "Total donations",
                    ),
                    value:
                      detailItem.total_donations > 0
                        ? currencyFormatter.format(detailItem.total_donations)
                        : null,
                  },
                ]
                  .filter((field) => field.value !== null && field.value !== "")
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
                  {t("alumni.directory.linkedin_profile", "LinkedIn profile")}
                </a>
              )}
              {detailItem.notes && (
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    {t("common.notes", "Notes")}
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

      {showCreate && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
          >
            <div className="flex items-center justify-between p-5 border-b sticky top-0 bg-white rounded-t-2xl z-10">
              <h3 className="font-bold text-lg">
                {editId
                  ? t("alumni.directory.edit_title", "Edit alumni")
                  : t("alumni.directory.add_title", "Add alumni")}
              </h3>
              <button
                type="button"
                onClick={closeForm}
                className="p-1 hover:bg-gray-100 rounded-lg"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("alumni.directory.full_name_required", "Full name *")}
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((current) => ({
                      ...current,
                      name: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("common.email", "Email")}
                  </label>
                  <input
                    type="email"
                    value={form.email ?? ""}
                    onChange={(e) =>
                      setForm((current) => ({
                        ...current,
                        email: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("common.phone", "Phone")}
                  </label>
                  <input
                    value={form.phone ?? ""}
                    onChange={(e) =>
                      setForm((current) => ({
                        ...current,
                        phone: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t(
                      "alumni.directory.graduation_year_required",
                      "Graduation year *",
                    )}
                  </label>
                  <input
                    type="number"
                    required
                    min={adminAlumniGraduationYearMin}
                    max={adminAlumniGraduationYearMax}
                    value={form.graduation_year}
                    onChange={(e) =>
                      setForm((current) => ({
                        ...current,
                        graduation_year:
                          Number.parseInt(e.target.value, 10) || 0,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("alumni.directory.degree", "Degree")}
                  </label>
                  <input
                    value={form.degree ?? ""}
                    onChange={(e) =>
                      setForm((current) => ({
                        ...current,
                        degree: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("alumni.directory.department", "Department")}
                </label>
                <input
                  value={form.department ?? ""}
                  onChange={(e) =>
                    setForm((current) => ({
                      ...current,
                      department: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("alumni.directory.company", "Company")}
                  </label>
                  <input
                    value={form.current_company ?? ""}
                    onChange={(e) =>
                      setForm((current) => ({
                        ...current,
                        current_company: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("alumni.directory.position", "Position")}
                  </label>
                  <input
                    value={form.current_position ?? ""}
                    onChange={(e) =>
                      setForm((current) => ({
                        ...current,
                        current_position: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("alumni.directory.location", "Location")}
                </label>
                <input
                  value={form.location ?? ""}
                  onChange={(e) =>
                    setForm((current) => ({
                      ...current,
                      location: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("alumni.directory.linkedin_url", "LinkedIn URL")}
                </label>
                <input
                  value={form.linkedin_url ?? ""}
                  onChange={(e) =>
                    setForm((current) => ({
                      ...current,
                      linkedin_url: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("alumni.directory.engagement", "Engagement")}
                </label>
                <select
                  value={form.engagement_level ?? "inactive"}
                  onChange={(e) => {
                    const next = e.target.value;
                    if (isEngagementLevel(next)) {
                      setForm((current) => ({
                        ...current,
                        engagement_level: next,
                      }));
                    }
                  }}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                >
                  {adminAlumniEngagementLevels.map((level) => (
                    <option key={level} value={level}>
                      {engagementLabel(level)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("common.notes", "Notes")}
                </label>
                <textarea
                  rows={3}
                  value={form.notes ?? ""}
                  onChange={(e) =>
                    setForm((current) => ({
                      ...current,
                      notes: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t sticky bottom-0 bg-white rounded-b-2xl">
              <button
                type="button"
                onClick={closeForm}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={createAlumni.isPending || updateAlumni.isPending}
                className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2"
              >
                {(createAlumni.isPending || updateAlumni.isPending) && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                {editId ? t("common.update", "Update") : t("common.add", "Add")}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("alumni.directory.delete_title", "Delete alumni")}
        message={t(
          "alumni.directory.delete_message",
          "This will permanently remove this alumni record and its donations.",
        )}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteAlumni.isPending}
      />
    </motion.div>
  );
}
