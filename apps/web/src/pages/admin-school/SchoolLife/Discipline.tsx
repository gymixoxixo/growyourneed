import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import { AlertTriangle, Edit2, Loader2, Plus, Search, Shield, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import * as z from "zod";
import {
  type AdminDisciplineCategory,
  type AdminDisciplineIncidentType,
  type AdminDisciplineStatus,
  adminDisciplineCategories,
  adminDisciplineIncidentTypes,
  adminDisciplineStatuses,
} from "../../../../shared/admin-discipline";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import { SummaryChipStrip } from "../../../components/SummaryChipStrip";
import {
  type CreateDisciplinePayload,
  type DisciplineRecord,
  type UpdateDisciplinePayload,
  useCreateDiscipline,
  useDeleteDiscipline,
  useDisciplineRecords,
  useDisciplineStats,
  useUpdateDiscipline,
} from "../../../hooks/admin-school/useDiscipline";
import { useStudents } from "../../../hooks/admin-school/useStudents";

const disciplineFormSchema = z.object({
  student_id: z.string().uuid("Student is required"),
  title: z.string().min(2, "Title is too short"),
  incident_type: z.enum(adminDisciplineIncidentTypes).default("minor"),
  category: z.enum(adminDisciplineCategories).default("behavioral"),
  description: z.string().max(2000).optional().default(""),
  action_taken: z.string().max(2000).optional().default(""),
  date: z.string().optional().default(""),
  parent_notified: z.boolean().default(false),
  status: z.enum(adminDisciplineStatuses).optional(),
});

type DisciplineFormData = z.infer<typeof disciplineFormSchema>;

interface ApiErrorResponse {
  message?: string;
}

function getApiErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError<ApiErrorResponse>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

function isDisciplineCategory(value: string): value is AdminDisciplineCategory {
  return adminDisciplineCategories.some((category) => category === value);
}

function isDisciplineIncidentType(value: string): value is AdminDisciplineIncidentType {
  return adminDisciplineIncidentTypes.some((incidentType) => incidentType === value);
}

function isDisciplineStatus(value: string): value is AdminDisciplineStatus {
  return adminDisciplineStatuses.some((status) => status === value);
}

function textField(value: string) {
  return value.trim();
}

function optionalDate(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function buildCreateDisciplinePayload(formData: DisciplineFormData): CreateDisciplinePayload {
  return {
    student_id: formData.student_id,
    title: textField(formData.title),
    incident_type: formData.incident_type,
    category: formData.category,
    description: textField(formData.description),
    action_taken: textField(formData.action_taken),
    date: optionalDate(formData.date),
    parent_notified: formData.parent_notified,
  };
}

function buildUpdateDisciplinePayload(
  id: string,
  formData: DisciplineFormData,
): UpdateDisciplinePayload {
  return {
    id,
    student_id: formData.student_id,
    title: textField(formData.title),
    incident_type: formData.incident_type,
    category: formData.category,
    description: textField(formData.description),
    action_taken: textField(formData.action_taken),
    date: optionalDate(formData.date),
    parent_notified: formData.parent_notified,
    status: formData.status,
  };
}

export default function DisciplinePage() {
  const { t } = useTranslation();
  const [filterCategory, setFilterCategory] = useState<AdminDisciplineCategory | "all">("all");
  const [filterIncidentType, setFilterIncidentType] = useState<AdminDisciplineIncidentType | "all">(
    "all",
  );
  const [filterStatus, setFilterStatus] = useState<AdminDisciplineStatus | "all">("all");
  const {
    data: records,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useDisciplineRecords({
    category: filterCategory !== "all" ? filterCategory : undefined,
    incident_type: filterIncidentType !== "all" ? filterIncidentType : undefined,
    status: filterStatus !== "all" ? filterStatus : undefined,
  });
  const {
    data: stats,
    isLoading: isStatsLoading,
    isError: isStatsError,
    refetch: refetchStats,
  } = useDisciplineStats();
  const {
    data: students,
    isLoading: isStudentsLoading,
    isError: isStudentsError,
    refetch: refetchStudents,
  } = useStudents();
  const createRecord = useCreateDiscipline();
  const updateRecord = useUpdateDiscipline();
  const deleteRecord = useDeleteDiscipline();
  const [showModal, setShowModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState<DisciplineRecord | null>(null);
  const [search, setSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<DisciplineRecord | null>(null);

  const studentOptions = students ?? [];
  const defaultStudentId = studentOptions[0]?.id ?? "";

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<DisciplineFormData>({
    resolver: zodResolver(disciplineFormSchema),
    defaultValues: {
      student_id: "",
      title: "",
      incident_type: "minor",
      category: "behavioral",
      description: "",
      action_taken: "",
      date: new Date().toISOString().split("T")[0],
      parent_notified: false,
      status: "open",
    },
  });

  useEffect(() => {
    if (!showModal) return;
    reset(
      editingRecord
        ? {
            student_id: editingRecord.student_id,
            title: editingRecord.title,
            incident_type: editingRecord.incident_type,
            category: editingRecord.category,
            description: editingRecord.description ?? "",
            action_taken: editingRecord.action_taken ?? "",
            date: editingRecord.date || new Date().toISOString().split("T")[0],
            parent_notified: Boolean(editingRecord.parent_notified),
            status: editingRecord.status,
          }
        : {
            student_id: defaultStudentId,
            title: "",
            incident_type: "minor",
            category: "behavioral",
            description: "",
            action_taken: "",
            date: new Date().toISOString().split("T")[0],
            parent_notified: false,
            status: "open",
          },
    );
  }, [defaultStudentId, editingRecord, reset, showModal]);

  const studentNameById = useMemo(() => {
    return new Map(
      studentOptions.map((student) => [
        student.id,
        `${student.name}${student.grade ? ` - ${student.grade}` : ""}`,
      ]),
    );
  }, [studentOptions]);

  const filtered = (records ?? []).filter((record) => {
    if (!search) return true;
    const query = search.toLowerCase();
    const values = [
      record.title,
      record.student_name,
      record.student_id,
      record.category,
      record.incident_type,
      record.status,
      record.description,
      record.action_taken,
    ];
    return values.some((value) => value?.toLowerCase().includes(query));
  });

  const incidentTypeColors: Record<AdminDisciplineIncidentType, string> = {
    minor: "bg-amber-50 text-amber-700 border-amber-100",
    moderate: "bg-orange-50 text-orange-700 border-orange-100",
    major: "bg-red-50 text-red-700 border-red-100",
    critical: "bg-red-100 text-red-800 border-red-200",
  };

  const statusColors: Record<AdminDisciplineStatus, string> = {
    open: "bg-amber-50 text-amber-700 border-amber-100",
    investigating: "bg-blue-50 text-blue-700 border-blue-100",
    resolved: "bg-emerald-50 text-emerald-700 border-emerald-100",
    escalated: "bg-red-50 text-red-700 border-red-100",
  };

  const categoryLabel = (category: AdminDisciplineCategory) => {
    return t(`school_life.${category}`, {
      defaultValue: category.replace("_", " "),
    });
  };

  const incidentTypeLabel = (incidentType: AdminDisciplineIncidentType) => {
    return t(`school_life.${incidentType}`, { defaultValue: incidentType });
  };

  const statusLabel = (status: AdminDisciplineStatus) => {
    return t(`school_life.${status}`, { defaultValue: status });
  };

  const closeModal = () => {
    if (saving) return;
    setShowModal(false);
    setEditingRecord(null);
  };

  const openCreate = () => {
    setEditingRecord(null);
    setShowModal(true);
  };

  const openEdit = (record: DisciplineRecord) => {
    setEditingRecord(record);
    setShowModal(true);
  };

  const onSubmit = async (formData: DisciplineFormData) => {
    try {
      if (editingRecord) {
        await updateRecord.mutateAsync(buildUpdateDisciplinePayload(editingRecord.id, formData));
        toast.success(t("school_life.record_updated"));
      } else {
        await createRecord.mutateAsync(buildCreateDisciplinePayload(formData));
        toast.success(t("school_life.record_created"));
      }
      closeModal();
    } catch (err) {
      toast.error(getApiErrorMessage(err, t("school_life.discipline_save_error")));
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteRecord.mutateAsync(deleteTarget.id);
      toast.success(t("common.deleted"));
    } catch (err) {
      toast.error(getApiErrorMessage(err, t("school_life.discipline_delete_error")));
    } finally {
      setDeleteTarget(null);
    }
  };

  const saving = createRecord.isPending || updateRecord.isPending;

  const reportUnexpectedActionError = (err: unknown) => {
    toast.error(getApiErrorMessage(err, t("common.error_loading")));
  };

  const retryLoad = () => {
    Promise.all([refetch(), refetchStats(), refetchStudents()]).catch(reportUnexpectedActionError);
  };

  if (isLoading || isStatsLoading || isStudentsLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  if (isError || isStatsError || isStudentsError) {
    return <ErrorState message={t("common.error_loading")} onRetry={retryLoad} />;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-4 p-6"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-center gap-3">
          <h2 className="text-xl font-bold text-gray-900">{t("school_life.discipline_records")}</h2>
          <button
            type="button"
            onClick={openCreate}
            disabled={studentOptions.length === 0}
            title={studentOptions.length === 0 ? t("students.no_students") : undefined}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Plus className="w-4 h-4" />
            {t("school_life.new_record")}
          </button>
        </div>
        {stats ? (
          <SummaryChipStrip
            items={[
              {
                key: "total",
                label: t("school_life.total_records"),
                value: stats.total,
                icon: Shield,
                surfaceClassName: "border-indigo-100/80",
                iconContainerClassName:
                  "from-indigo-100 via-white to-indigo-50 shadow-[0_10px_24px_-18px_rgba(79,70,229,0.55)]",
                iconClassName: "text-indigo-600",
              },
              {
                key: "open",
                label: t("school_life.open_cases"),
                value: stats.open,
                icon: AlertTriangle,
                surfaceClassName: "border-amber-100/80",
                iconContainerClassName:
                  "from-amber-100 via-white to-amber-50 shadow-[0_10px_24px_-18px_rgba(245,158,11,0.55)]",
                iconClassName: "text-amber-600",
              },
              {
                key: "month",
                label: t("school_life.this_month"),
                value: stats.this_month,
                icon: Shield,
                surfaceClassName: "border-violet-100/80",
                iconContainerClassName:
                  "from-violet-100 via-white to-violet-50 shadow-[0_10px_24px_-18px_rgba(124,58,237,0.45)]",
                iconClassName: "text-violet-600",
              },
            ]}
          />
        ) : null}
      </div>

      <div className="flex gap-3 mb-6 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            aria-label={t("school_life.search_discipline")}
            placeholder={t("school_life.search_discipline")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          aria-label={t("school_life.category")}
          value={filterCategory}
          onChange={(event) => {
            const value = event.target.value;
            setFilterCategory(isDisciplineCategory(value) ? value : "all");
          }}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
        >
          <option value="all">{t("school_life.all_categories")}</option>
          {adminDisciplineCategories.map((category) => (
            <option key={category} value={category}>
              {categoryLabel(category)}
            </option>
          ))}
        </select>
        <select
          aria-label={t("school_life.type")}
          value={filterIncidentType}
          onChange={(event) => {
            const value = event.target.value;
            setFilterIncidentType(isDisciplineIncidentType(value) ? value : "all");
          }}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
        >
          <option value="all">{t("school_life.all_types")}</option>
          {adminDisciplineIncidentTypes.map((incidentType) => (
            <option key={incidentType} value={incidentType}>
              {incidentTypeLabel(incidentType)}
            </option>
          ))}
        </select>
        <select
          aria-label={t("credentials.status")}
          value={filterStatus}
          onChange={(event) => {
            const value = event.target.value;
            setFilterStatus(isDisciplineStatus(value) ? value : "all");
          }}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
        >
          <option value="all">{t("common.all_statuses", { defaultValue: "All Statuses" })}</option>
          {adminDisciplineStatuses.map((status) => (
            <option key={status} value={status}>
              {statusLabel(status)}
            </option>
          ))}
        </select>
        {isFetching && !isLoading && (
          <Loader2 className="w-5 h-5 text-indigo-500 animate-spin shrink-0 mt-2" />
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-auto bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl">
        <table className="w-full text-start">
          <thead className="bg-gray-50/50 sticky top-0">
            <tr>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.incident")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.student")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.type")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.category")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("common.date")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("credentials.status")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("school_life.parent")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b text-end">
                {t("common.actions")}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map((record) => (
              <tr key={record.id} className="hover:bg-gray-50/50">
                <td className="py-3 px-6">
                  <p className="text-sm font-medium text-gray-900">{record.title}</p>
                  {record.reporter_name && (
                    <p className="text-xs text-gray-400">{record.reporter_name}</p>
                  )}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600">
                  {record.student_name ??
                    studentNameById.get(record.student_id) ??
                    record.student_id}
                </td>
                <td className="py-3 px-6">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${incidentTypeColors[record.incident_type]}`}
                  >
                    {incidentTypeLabel(record.incident_type)}
                  </span>
                </td>
                <td className="py-3 px-6 text-sm text-gray-600 capitalize">
                  {categoryLabel(record.category)}
                </td>
                <td className="py-3 px-6 text-sm text-gray-500">
                  {new Date(`${record.date}T00:00:00`).toLocaleDateString()}
                </td>
                <td className="py-3 px-6">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${statusColors[record.status]}`}
                  >
                    {statusLabel(record.status)}
                  </span>
                </td>
                <td className="py-3 px-6 text-sm">
                  {record.parent_notified ? (
                    <span className="text-emerald-600">
                      {t("common.yes", { defaultValue: "Yes" })}
                    </span>
                  ) : (
                    <span className="text-gray-400">{t("common.no", { defaultValue: "No" })}</span>
                  )}
                </td>
                <td className="py-3 px-6 text-end">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      aria-label={t("school_life.edit_record")}
                      onClick={() => openEdit(record)}
                      className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5 text-gray-500" />
                    </button>
                    <button
                      type="button"
                      aria-label={t("school_life.delete_record_title")}
                      onClick={() => setDeleteTarget(record)}
                      className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="p-3 bg-gray-50 rounded-2xl">
                      <Shield className="w-8 h-8 text-gray-300" />
                    </div>
                    <p className="text-sm font-medium text-gray-400">
                      {t("school_life.no_discipline_records")}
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
                {editingRecord
                  ? t("school_life.edit_record")
                  : t("school_life.new_discipline_record")}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                disabled={saving}
                aria-label={t("common.close", { defaultValue: "Close" })}
                className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label
                  htmlFor="discipline-student-id"
                  className="block text-xs font-medium text-gray-600 mb-1"
                >
                  {t("school_life.student")} *
                </label>
                <select
                  id="discipline-student-id"
                  {...register("student_id")}
                  className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.student_id ? "border-red-500" : "border-gray-200"}`}
                >
                  <option value="">{t("school_life.student")}</option>
                  {studentOptions.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.name}
                      {student.grade ? ` - ${student.grade}` : ""}
                    </option>
                  ))}
                </select>
                {errors.student_id && (
                  <p className="text-xs text-red-500 mt-1">{errors.student_id.message}</p>
                )}
              </div>
              <div>
                <label
                  htmlFor="discipline-title"
                  className="block text-xs font-medium text-gray-600 mb-1"
                >
                  {t("school_life.title")} *
                </label>
                <input
                  id="discipline-title"
                  {...register("title")}
                  className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.title ? "border-red-500" : "border-gray-200"}`}
                />
                {errors.title && (
                  <p className="text-xs text-red-500 mt-1">{errors.title.message}</p>
                )}
              </div>
              <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                <div>
                  <label
                    htmlFor="discipline-incident-type"
                    className="block text-xs font-medium text-gray-600 mb-1"
                  >
                    {t("school_life.type")}
                  </label>
                  <select
                    id="discipline-incident-type"
                    {...register("incident_type")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    {adminDisciplineIncidentTypes.map((incidentType) => (
                      <option key={incidentType} value={incidentType}>
                        {incidentTypeLabel(incidentType)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="discipline-category"
                    className="block text-xs font-medium text-gray-600 mb-1"
                  >
                    {t("school_life.category")}
                  </label>
                  <select
                    id="discipline-category"
                    {...register("category")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    {adminDisciplineCategories.map((category) => (
                      <option key={category} value={category}>
                        {categoryLabel(category)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="discipline-date"
                    className="block text-xs font-medium text-gray-600 mb-1"
                  >
                    {t("common.date")}
                  </label>
                  <input
                    id="discipline-date"
                    {...register("date")}
                    type="date"
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="discipline-description"
                  className="block text-xs font-medium text-gray-600 mb-1"
                >
                  {t("school_life.description")}
                </label>
                <textarea
                  id="discipline-description"
                  {...register("description")}
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none"
                />
              </div>
              <div>
                <label
                  htmlFor="discipline-action-taken"
                  className="block text-xs font-medium text-gray-600 mb-1"
                >
                  {t("school_life.action_taken")}
                </label>
                <textarea
                  id="discipline-action-taken"
                  {...register("action_taken")}
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none"
                />
              </div>
              <div className="flex flex-wrap items-center gap-6">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" {...register("parent_notified")} className="rounded" />
                  <span className="text-xs font-medium text-gray-600">
                    {t("school_life.parent_notified")}
                  </span>
                </label>
                {editingRecord && (
                  <div>
                    <label
                      htmlFor="discipline-status"
                      className="block text-xs font-medium text-gray-600 mb-1"
                    >
                      {t("credentials.status")}
                    </label>
                    <select
                      id="discipline-status"
                      {...register("status")}
                      className="px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                    >
                      {adminDisciplineStatuses.map((status) => (
                        <option key={status} value={status}>
                          {statusLabel(status)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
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
                disabled={saving || studentOptions.length === 0}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingRecord ? t("common.update") : t("common.create")}
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={t("school_life.delete_record_title")}
        message={t("school_life.delete_record_message")}
        loading={deleteRecord.isPending}
        onConfirm={confirmDelete}
        onCancel={() => {
          if (!deleteRecord.isPending) setDeleteTarget(null);
        }}
      />
    </motion.div>
  );
}
