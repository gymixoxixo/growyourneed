import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import { Edit2, Loader2, LogOut, Plus, Search, Trash2, UserCheck, Users, X } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import {
  type AdminVisitorFilters,
  type AdminVisitorPurpose,
  adminVisitorIdTypes,
  adminVisitorPurposes,
  adminVisitorStatuses,
} from "../../../../shared/admin-visitors";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import { SummaryChipStrip } from "../../../components/SummaryChipStrip";
import {
  type CreateVisitorPayload,
  type UpdateVisitorPayload,
  useCheckInVisitor,
  useCheckOutVisitor,
  useDeleteVisitor,
  useUpdateVisitor,
  useVisitorStats,
  useVisitors,
  type Visitor,
  type VisitorStatus,
} from "../../../hooks/admin-school/useVisitors";

const visitorFormSchema = z.object({
  name: z.string().trim().min(2, "Name is too short"),
  phone: z.string().optional().default(""),
  email: z.union([z.literal(""), z.string().email("Invalid email address")]).default(""),
  purpose: z.enum(adminVisitorPurposes).default("visit"),
  visiting_whom: z.string().optional().default(""),
  id_type: z.union([z.literal(""), z.enum(adminVisitorIdTypes)]).default(""),
  id_number: z.string().optional().default(""),
  badge_number: z.string().optional().default(""),
  vehicle_number: z.string().optional().default(""),
  notes: z.string().optional().default(""),
});

type VisitorFormValues = z.infer<typeof visitorFormSchema>;

function isVisitorStatus(value: string): value is VisitorStatus {
  return (adminVisitorStatuses as readonly string[]).includes(value);
}

function isVisitorPurpose(value: string): value is AdminVisitorPurpose {
  return (adminVisitorPurposes as readonly string[]).includes(value);
}

function textField(value: string) {
  return value.trim();
}

function nullableTextField(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

function optionalIdType(value: VisitorFormValues["id_type"]) {
  return value === "" ? undefined : value;
}

function nullableIdType(value: VisitorFormValues["id_type"]) {
  return value === "" ? null : value;
}

function getErrorMessage(error: unknown, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

function buildCreateVisitorPayload(values: VisitorFormValues): CreateVisitorPayload {
  return {
    name: textField(values.name),
    phone: textField(values.phone),
    email: textField(values.email),
    purpose: values.purpose,
    visiting_whom: textField(values.visiting_whom),
    id_type: optionalIdType(values.id_type),
    id_number: textField(values.id_number),
    badge_number: textField(values.badge_number),
    vehicle_number: textField(values.vehicle_number),
    notes: textField(values.notes),
  };
}

function buildUpdateVisitorPayload(id: string, values: VisitorFormValues): UpdateVisitorPayload {
  return {
    id,
    name: textField(values.name),
    phone: textField(values.phone),
    email: nullableTextField(values.email),
    purpose: values.purpose,
    visiting_whom: textField(values.visiting_whom),
    id_type: nullableIdType(values.id_type),
    id_number: textField(values.id_number),
    badge_number: textField(values.badge_number),
    vehicle_number: textField(values.vehicle_number),
    notes: textField(values.notes),
  };
}

export default function VisitorsPage() {
  const { t } = useTranslation();
  const [filterStatus, setFilterStatus] = useState<VisitorStatus | "all">("all");
  const [filterDate, setFilterDate] = useState("");
  const [filterPurpose, setFilterPurpose] = useState<AdminVisitorPurpose | "all">("all");
  const visitorFilters = useMemo<AdminVisitorFilters>(
    () => ({
      status: filterStatus !== "all" ? filterStatus : undefined,
      date: filterDate,
      purpose: filterPurpose !== "all" ? filterPurpose : undefined,
    }),
    [filterDate, filterPurpose, filterStatus],
  );
  const { data: visitors, isLoading, isFetching, isError, refetch } = useVisitors(visitorFilters);
  const {
    data: stats,
    isLoading: isStatsLoading,
    isError: isStatsError,
    refetch: refetchStats,
  } = useVisitorStats();
  const checkIn = useCheckInVisitor();
  const checkOut = useCheckOutVisitor();
  const updateVisitor = useUpdateVisitor();
  const deleteVisitor = useDeleteVisitor();
  const [showModal, setShowModal] = useState(false);
  const [editingVisitor, setEditingVisitor] = useState<Visitor | null>(null);
  const [search, setSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<VisitorFormValues>({
    resolver: zodResolver(visitorFormSchema),
    defaultValues: {
      name: "",
      phone: "",
      email: "",
      purpose: "visit",
      visiting_whom: "",
      id_type: "",
      id_number: "",
      badge_number: "",
      vehicle_number: "",
      notes: "",
    },
  });

  useEffect(() => {
    if (!showModal) return;
    reset(
      editingVisitor
        ? {
            name: editingVisitor.name,
            phone: editingVisitor.phone ?? "",
            email: editingVisitor.email ?? "",
            purpose: editingVisitor.purpose,
            visiting_whom: editingVisitor.visiting_whom ?? "",
            id_type: editingVisitor.id_type ?? "",
            id_number: editingVisitor.id_number ?? "",
            badge_number: editingVisitor.badge_number ?? "",
            vehicle_number: editingVisitor.vehicle_number ?? "",
            notes: editingVisitor.notes ?? "",
          }
        : {
            name: "",
            phone: "",
            email: "",
            purpose: "visit",
            visiting_whom: "",
            id_type: "",
            id_number: "",
            badge_number: "",
            vehicle_number: "",
            notes: "",
          },
    );
  }, [editingVisitor, reset, showModal]);

  const filtered = (visitors ?? []).filter((visitor) => {
    if (!search) return true;
    const query = search.toLowerCase();
    const values = [
      visitor.name,
      visitor.phone,
      visitor.email,
      visitor.purpose,
      visitor.visiting_whom,
      visitor.badge_number,
      visitor.vehicle_number,
      visitor.notes,
    ];
    return values.some((value) => value?.toLowerCase().includes(query));
  });

  const statusLabel = (status: VisitorStatus) => {
    if (status === "checked-in") return t("school_life.currently_in");
    if (status === "checked-out") return t("school_life.checked_out");
    if (status === "expected") return t("common.pending");
    return status.replace("-", " ");
  };

  const purposeLabel = (purpose: AdminVisitorPurpose) => {
    if (purpose === "meeting") return t("school_life.purpose_meeting");
    if (purpose === "delivery") return t("school_life.purpose_delivery");
    if (purpose === "maintenance") return t("school_life.purpose_maintenance");
    if (purpose === "parent") return t("school_life.purpose_parent");
    if (purpose === "other") return t("common.other");
    return t("school_life.purpose_visit");
  };

  const closeModal = () => {
    if (saving) return;
    setShowModal(false);
    setEditingVisitor(null);
  };

  const openCreate = () => {
    setEditingVisitor(null);
    setShowModal(true);
  };

  const openEdit = (visitor: Visitor) => {
    setEditingVisitor(visitor);
    setShowModal(true);
  };

  const onSubmit = async (values: VisitorFormValues) => {
    try {
      if (editingVisitor) {
        await updateVisitor.mutateAsync(buildUpdateVisitorPayload(editingVisitor.id, values));
        toast.success(t("school_life.record_updated"));
      } else {
        await checkIn.mutateAsync(buildCreateVisitorPayload(values));
        toast.success(t("school_life.visitor_checked_in"));
      }
      closeModal();
    } catch (err) {
      toast.error(
        getErrorMessage(err, t("school_life.save_visitor_error", "Failed to save visitor")),
      );
    }
  };

  const handleCheckOut = async (id: string) => {
    try {
      await checkOut.mutateAsync(id);
      toast.success(t("school_life.visitor_checked_out"));
    } catch (err) {
      toast.error(
        getErrorMessage(err, t("school_life.check_out_error", "Failed to check out visitor")),
      );
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteVisitor.mutateAsync(deleteTarget);
      toast.success(t("common.deleted"));
    } catch (err) {
      toast.error(
        getErrorMessage(err, t("school_life.delete_visitor_error", "Failed to delete visitor")),
      );
    } finally {
      setDeleteTarget(null);
    }
  };

  const saving = checkIn.isPending || updateVisitor.isPending;
  const hasActiveFilters = filterStatus !== "all" || Boolean(filterDate) || filterPurpose !== "all";

  const reportUnexpectedActionError = (err: unknown) => {
    toast.error(getErrorMessage(err, t("common.error_loading")));
  };

  const runAction = (action: Promise<void>) => {
    action.catch(reportUnexpectedActionError);
  };

  const retryLoad = () => {
    Promise.all([refetch(), refetchStats()]).catch(reportUnexpectedActionError);
  };

  const clearFilters = () => {
    setFilterStatus("all");
    setFilterDate("");
    setFilterPurpose("all");
  };

  if (isLoading || isStatsLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  if (isError || isStatsError) {
    return (
      <ErrorState
        message={t("school_life.visitors_load_error", "Failed to load visitors.")}
        onRetry={retryLoad}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-4 p-6"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-bold text-gray-900">{t("school_life.visitor_log")}</h2>
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t("school_life.check_in_visitor")}
          </button>
        </div>
        {stats ? (
          <SummaryChipStrip
            items={[
              {
                key: "today",
                label: t("school_life.todays_visitors"),
                value: stats.total_today,
                icon: Users,
                surfaceClassName: "border-blue-100/80",
                iconContainerClassName:
                  "from-blue-100 via-white to-blue-50 shadow-[0_10px_24px_-18px_rgba(59,130,246,0.5)]",
                iconClassName: "text-blue-600",
              },
              {
                key: "in",
                label: t("school_life.currently_in"),
                value: stats.currently_in,
                icon: UserCheck,
                surfaceClassName: "border-emerald-100/80",
                iconContainerClassName:
                  "from-emerald-100 via-white to-emerald-50 shadow-[0_10px_24px_-18px_rgba(16,185,129,0.55)]",
                iconClassName: "text-emerald-600",
              },
              {
                key: "out",
                label: t("school_life.checked_out"),
                value: stats.checked_out,
                icon: LogOut,
                surfaceClassName: "border-violet-100/80",
                iconContainerClassName:
                  "from-violet-100 via-white to-violet-50 shadow-[0_10px_24px_-18px_rgba(124,58,237,0.45)]",
                iconClassName: "text-violet-600",
              },
            ]}
          />
        ) : null}
      </div>

      <div className="flex flex-wrap gap-3 mb-6 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            aria-label={t("school_life.search_visitors")}
            placeholder={t("school_life.search_visitors")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <input
          type="date"
          aria-label={t("common.date")}
          value={filterDate}
          onChange={(event) => setFilterDate(event.target.value)}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm"
        />
        <select
          aria-label={t("school_life.purpose")}
          value={filterPurpose}
          onChange={(event) => {
            const value = event.target.value;
            setFilterPurpose(isVisitorPurpose(value) ? value : "all");
          }}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
        >
          <option value="all">{t("school_life.purpose")}</option>
          {adminVisitorPurposes.map((purpose) => (
            <option key={purpose} value={purpose}>
              {purposeLabel(purpose)}
            </option>
          ))}
        </select>
        <select
          aria-label={t("common.status")}
          value={filterStatus}
          onChange={(event) => {
            const value = event.target.value;
            setFilterStatus(isVisitorStatus(value) ? value : "all");
          }}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
        >
          <option value="all">{t("common.all")}</option>
          {adminVisitorStatuses.map((status) => (
            <option key={status} value={status}>
              {statusLabel(status)}
            </option>
          ))}
        </select>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearFilters}
            className="px-4 py-2.5 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl cursor-pointer"
          >
            {t("common.clear_filter")}
          </button>
        )}
        {isFetching && !isLoading && (
          <Loader2 className="w-5 h-5 text-indigo-500 animate-spin shrink-0 mt-2" />
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-auto bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl">
        <table className="w-full text-start">
          <thead className="bg-gray-50/50 sticky top-0">
            <tr>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.visitor")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.purpose")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.visiting")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.check_in_time")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.check_out_time")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("common.status")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b text-end">
                {t("common.actions")}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map((visitor) => (
              <tr key={visitor.id} className="hover:bg-gray-50/50">
                <td className="py-3 px-6">
                  <p className="text-sm font-medium text-gray-900">{visitor.name}</p>
                  {visitor.phone && <p className="text-xs text-gray-400">{visitor.phone}</p>}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600">{purposeLabel(visitor.purpose)}</td>
                <td className="py-3 px-6 text-sm text-gray-600">
                  {visitor.visiting_whom || t("common.none")}
                </td>
                <td className="py-3 px-6 text-sm text-gray-500">
                  {new Date(visitor.check_in).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </td>
                <td className="py-3 px-6 text-sm text-gray-500">
                  {visitor.check_out
                    ? new Date(visitor.check_out).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : t("common.none")}
                </td>
                <td className="py-3 px-6">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium border ${
                      visitor.status === "checked-in"
                        ? "bg-emerald-50 text-emerald-700 border-emerald-100"
                        : "bg-gray-50 text-gray-700 border-gray-200"
                    }`}
                  >
                    {statusLabel(visitor.status)}
                  </span>
                </td>
                <td className="py-3 px-6 text-end">
                  <div className="flex items-center gap-1 justify-end">
                    <button
                      type="button"
                      aria-label={t("common.edit")}
                      onClick={() => openEdit(visitor)}
                      className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-gray-500" />
                    </button>
                    {visitor.status === "checked-in" && (
                      <button
                        type="button"
                        onClick={() => {
                          runAction(handleCheckOut(visitor.id));
                        }}
                        disabled={checkOut.isPending}
                        className="px-3 py-1 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 rounded-lg cursor-pointer flex items-center gap-1 disabled:opacity-50"
                      >
                        <LogOut className="w-3 h-3" />
                        {t("school_life.check_out")}
                      </button>
                    )}
                    {visitor.status === "checked-out" && (
                      <button
                        type="button"
                        aria-label={t("common.delete")}
                        onClick={() => setDeleteTarget(visitor.id)}
                        className="p-1.5 text-gray-500 hover:text-red-700 hover:bg-red-50 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={7} className="py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="p-3 bg-gray-50 rounded-2xl">
                      <Users className="w-8 h-8 text-gray-300" />
                    </div>
                    <p className="text-sm font-medium text-gray-400">
                      {t("school_life.no_visitors")}
                    </p>
                  </div>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit(onSubmit)}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {editingVisitor ? t("common.edit") : t("school_life.visitor_check_in")}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label
                  htmlFor="visitor-name"
                  className="block text-xs font-medium text-gray-600 mb-1"
                >
                  {t("school_life.full_name")} *
                </label>
                <input
                  id="visitor-name"
                  {...register("name")}
                  className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.name ? "border-red-500" : "border-gray-200"}`}
                />
                {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name.message}</p>}
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="visitor-phone"
                    className="block text-xs font-medium text-gray-600 mb-1"
                  >
                    {t("school_life.phone")}
                  </label>
                  <input
                    id="visitor-phone"
                    {...register("phone")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="visitor-email"
                    className="block text-xs font-medium text-gray-600 mb-1"
                  >
                    {t("common.email")}
                  </label>
                  <input
                    id="visitor-email"
                    {...register("email")}
                    type="email"
                    className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.email ? "border-red-500" : "border-gray-200"}`}
                  />
                  {errors.email && (
                    <p className="text-xs text-red-500 mt-1">{errors.email.message}</p>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="visitor-purpose"
                    className="block text-xs font-medium text-gray-600 mb-1"
                  >
                    {t("school_life.purpose")}
                  </label>
                  <select
                    id="visitor-purpose"
                    {...register("purpose")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="visit">{t("school_life.purpose_visit")}</option>
                    <option value="meeting">{t("school_life.purpose_meeting")}</option>
                    <option value="delivery">{t("school_life.purpose_delivery")}</option>
                    <option value="maintenance">{t("school_life.purpose_maintenance")}</option>
                    <option value="parent">{t("school_life.purpose_parent")}</option>
                    <option value="other">{t("common.other")}</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="visitor-visiting-whom"
                    className="block text-xs font-medium text-gray-600 mb-1"
                  >
                    {t("school_life.visiting_whom")}
                  </label>
                  <input
                    id="visitor-visiting-whom"
                    {...register("visiting_whom")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="visitor-id-type"
                    className="block text-xs font-medium text-gray-600 mb-1"
                  >
                    {t("school_life.id_type")}
                  </label>
                  <select
                    id="visitor-id-type"
                    {...register("id_type")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="">{t("common.none")}</option>
                    <option value="passport">{t("school_life.id_passport")}</option>
                    <option value="drivers_license">{t("school_life.id_drivers_license")}</option>
                    <option value="national_id">{t("school_life.id_national")}</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="visitor-id-number"
                    className="block text-xs font-medium text-gray-600 mb-1"
                  >
                    {t("school_life.id_number")}
                  </label>
                  <input
                    id="visitor-id-number"
                    {...register("id_number")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label
                    htmlFor="visitor-badge-number"
                    className="block text-xs font-medium text-gray-600 mb-1"
                  >
                    {t("school_life.badge_number")}
                  </label>
                  <input
                    id="visitor-badge-number"
                    {...register("badge_number")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="visitor-vehicle-number"
                    className="block text-xs font-medium text-gray-600 mb-1"
                  >
                    {t("school_life.vehicle_number")}
                  </label>
                  <input
                    id="visitor-vehicle-number"
                    {...register("vehicle_number")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="visitor-notes"
                  className="block text-xs font-medium text-gray-600 mb-1"
                >
                  {t("school_life.notes")}
                </label>
                <textarea
                  id="visitor-notes"
                  {...register("notes")}
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingVisitor ? t("common.update") : t("school_life.check_in")}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={t("common.delete")}
        message={t("school_life.delete_record_message")}
        loading={deleteVisitor.isPending}
        onConfirm={confirmDelete}
        onCancel={() => {
          if (!deleteVisitor.isPending) setDeleteTarget(null);
        }}
      />
    </motion.div>
  );
}
