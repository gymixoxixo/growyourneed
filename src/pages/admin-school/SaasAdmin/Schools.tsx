import {
  AlertCircle,
  Building2,
  CheckCircle,
  Edit,
  ExternalLink,
  Loader2,
  PauseCircle,
  PlayCircle,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import {
  type CreateSchoolPayload,
  type School,
  type UpdateSchoolPayload,
  useActivateSchool,
  useCreateSchool,
  useDeleteSchool,
  useSaasSchools,
  useSuspendSchool,
  useUpdateSchool,
} from "../../../hooks/useSaasAdmin";

const PLAN_COLORS: Record<School["plan"], string> = {
  starter: "bg-gray-100 text-gray-700",
  professional: "bg-blue-100 text-blue-700",
  enterprise: "bg-purple-100 text-purple-700",
};

const STATUS_COLORS: Record<School["status"], string> = {
  trial: "bg-yellow-100 text-yellow-700",
  active: "bg-green-100 text-green-700",
  suspended: "bg-red-100 text-red-700",
  cancelled: "bg-gray-200 text-gray-500",
};

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

interface CreateModalProps {
  onClose: () => void;
}

function CreateSchoolModal({ onClose }: CreateModalProps) {
  const { t } = useTranslation();
  const createSchool = useCreateSchool();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<CreateSchoolPayload>({
    defaultValues: {
      plan: "starter",
      max_students: 500,
      max_teachers: 50,
      timezone: "UTC",
    },
  });

  const onSubmit = async (data: CreateSchoolPayload) => {
    try {
      await createSchool.mutateAsync(data);
      toast.success("School created successfully");
      onClose();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to create school";
      toast.error(message);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">
            {t("saas.create_school", "Create New School")}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t("saas.school_name", "School Name")}
              <span className="text-red-500 ml-1">*</span>
            </label>
            <input
              {...register("name", { required: "School name is required" })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="Westfield Academy"
            />
            {errors.name && (
              <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t("saas.slug", "Slug")}
              <span className="text-red-500 ml-1">*</span>
            </label>
            <input
              {...register("slug", {
                required: "Slug is required",
                pattern: {
                  value: /^[a-z0-9-]+$/,
                  message: "Only lowercase letters, numbers, and hyphens",
                },
              })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="westfield-academy"
            />
            {errors.slug && (
              <p className="mt-1 text-xs text-red-500">{errors.slug.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t("saas.admin_email", "Admin Email")}
              <span className="text-red-500 ml-1">*</span>
            </label>
            <input
              type="email"
              {...register("admin_email", {
                required: "Admin email is required",
              })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="admin@westfield.edu"
            />
            {errors.admin_email && (
              <p className="mt-1 text-xs text-red-500">
                {errors.admin_email.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t("saas.plan", "Plan")}
              </label>
              <select
                {...register("plan")}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="starter">Starter</option>
                <option value="professional">Professional</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t("saas.timezone", "Timezone")}
              </label>
              <input
                {...register("timezone")}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                placeholder="UTC"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t("saas.max_students", "Max Students")}
              </label>
              <input
                type="number"
                min={1}
                {...register("max_students", { valueAsNumber: true })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t("saas.max_teachers", "Max Teachers")}
              </label>
              <input
                type="number"
                min={1}
                {...register("max_teachers", { valueAsNumber: true })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t("saas.country", "Country")} (optional)
            </label>
            <input
              {...register("country")}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              placeholder="US"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer"
            >
              {t("common.cancel", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || createSchool.isPending}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {(isSubmitting || createSchool.isPending) && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              {t("saas.create_school", "Create School")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface EditModalProps {
  school: School;
  onClose: () => void;
}

function EditSchoolModal({ school, onClose }: EditModalProps) {
  const { t } = useTranslation();
  const updateSchool = useUpdateSchool();

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<UpdateSchoolPayload>({
    defaultValues: {
      name: school.name,
      plan: school.plan,
      admin_email: school.admin_email,
      max_students: school.max_students,
      max_teachers: school.max_teachers,
      timezone: school.timezone,
      country: school.country ?? "",
    },
  });

  const onSubmit = async (data: UpdateSchoolPayload) => {
    try {
      await updateSchool.mutateAsync({ id: school.id, payload: data });
      toast.success("School updated successfully");
      onClose();
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to update school";
      toast.error(message);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">
            {t("saas.edit_school", "Edit School")} — {school.name}
          </h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t("saas.school_name", "School Name")}
            </label>
            <input
              {...register("name", { required: "School name is required" })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {errors.name && (
              <p className="mt-1 text-xs text-red-500">{errors.name.message}</p>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t("saas.admin_email", "Admin Email")}
            </label>
            <input
              type="email"
              {...register("admin_email")}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t("saas.plan", "Plan")}
              </label>
              <select
                {...register("plan")}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="starter">Starter</option>
                <option value="professional">Professional</option>
                <option value="enterprise">Enterprise</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t("saas.timezone", "Timezone")}
              </label>
              <input
                {...register("timezone")}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t("saas.max_students", "Max Students")}
              </label>
              <input
                type="number"
                min={1}
                {...register("max_students", { valueAsNumber: true })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {t("saas.max_teachers", "Max Teachers")}
              </label>
              <input
                type="number"
                min={1}
                {...register("max_teachers", { valueAsNumber: true })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {t("saas.country", "Country")}
            </label>
            <input
              {...register("country")}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer"
            >
              {t("common.cancel", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={isSubmitting || updateSchool.isPending}
              className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {(isSubmitting || updateSchool.isPending) && (
                <Loader2 className="w-4 h-4 animate-spin" />
              )}
              {t("common.save", "Save Changes")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function Schools() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data: schools, isLoading, isError, refetch } = useSaasSchools();
  const suspendSchool = useSuspendSchool();
  const activateSchool = useActivateSchool();
  const deleteSchool = useDeleteSchool();

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingSchool, setEditingSchool] = useState<School | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<School | null>(null);

  const handleSuspend = async (school: School) => {
    try {
      await suspendSchool.mutateAsync(school.id);
      toast.success(`${school.name} suspended`);
    } catch {
      toast.error("Failed to suspend school");
    }
  };

  const handleActivate = async (school: School) => {
    try {
      await activateSchool.mutateAsync(school.id);
      toast.success(`${school.name} activated`);
    } catch {
      toast.error("Failed to activate school");
    }
  };

  const handleDelete = async (school: School) => {
    try {
      await deleteSchool.mutateAsync(school.id);
      toast.success(`${school.name} cancelled`);
      setConfirmDelete(null);
    } catch {
      toast.error("Failed to cancel school");
    }
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="animate-pulse space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-gray-100 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-6 flex flex-col items-center justify-center gap-4 text-center">
        <AlertCircle className="w-12 h-12 text-red-400" />
        <p className="text-gray-600">
          {t("common.error_loading", "Failed to load schools")}
        </p>
        <button
          onClick={() => refetch()}
          className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 rounded-lg hover:bg-indigo-700 cursor-pointer"
        >
          {t("common.retry", "Retry")}
        </button>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center">
            <Building2 className="w-5 h-5 text-indigo-600" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-gray-900">
              {t("saas.schools", "Schools")}
            </h1>
            <p className="text-xs text-gray-500">
              {schools?.length ?? 0}{" "}
              {t("saas.tenants_registered", "tenants registered")}
            </p>
          </div>
        </div>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors cursor-pointer shadow-sm"
        >
          <Plus className="w-4 h-4" />
          {t("saas.add_school", "Add School")}
        </button>
      </div>

      {/* Empty state */}
      {schools && schools.length === 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 p-12 text-center shadow-sm">
          <Building2 className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <h3 className="text-base font-semibold text-gray-700 mb-2">
            {t("saas.no_schools", "No schools registered")}
          </h3>
          <p className="text-sm text-gray-500 mb-4">
            {t(
              "saas.no_schools_desc",
              "Add the first school tenant to get started.",
            )}
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {t("saas.add_school", "Add School")}
          </button>
        </div>
      )}

      {/* Table */}
      {schools && schools.length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="text-start px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    {t("saas.school", "School")}
                  </th>
                  <th className="text-start px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    {t("saas.plan", "Plan")}
                  </th>
                  <th className="text-start px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    {t("saas.status", "Status")}
                  </th>
                  <th className="text-start px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    {t("saas.usage", "Usage")}
                  </th>
                  <th className="text-start px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    {t("saas.created", "Created")}
                  </th>
                  <th className="text-end px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    {t("common.actions", "Actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {schools.map((school) => (
                  <tr
                    key={school.id}
                    className="hover:bg-gray-50 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="font-semibold text-gray-900">
                        {school.name}
                      </div>
                      <div className="text-xs text-gray-400 font-mono">
                        {school.slug}
                      </div>
                      <div className="text-xs text-gray-500">
                        {school.admin_email}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${PLAN_COLORS[school.plan]}`}
                      >
                        {school.plan}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${STATUS_COLORS[school.status]}`}
                      >
                        {school.status === "active" && (
                          <CheckCircle className="w-3 h-3" />
                        )}
                        {school.status === "suspended" && (
                          <PauseCircle className="w-3 h-3" />
                        )}
                        {school.status}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="text-xs text-gray-600 space-y-0.5">
                        <div>
                          <span className="font-semibold text-gray-800">
                            {school.student_count}
                          </span>
                          <span className="text-gray-400">
                            /{school.max_students} students
                          </span>
                        </div>
                        <div>
                          <span className="font-semibold text-gray-800">
                            {school.teacher_count}
                          </span>
                          <span className="text-gray-400">
                            /{school.max_teachers} staff
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500">
                      {formatDate(school.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() =>
                            navigate(`/saas/school-detail?id=${school.id}`)
                          }
                          title="View details"
                          className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setEditingSchool(school)}
                          title="Edit"
                          className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors cursor-pointer"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        {school.status !== "suspended" &&
                          school.status !== "cancelled" && (
                            <button
                              onClick={() => handleSuspend(school)}
                              disabled={suspendSchool.isPending}
                              title="Suspend"
                              className="p-1.5 text-gray-400 hover:text-yellow-600 hover:bg-yellow-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                            >
                              <PauseCircle className="w-4 h-4" />
                            </button>
                          )}
                        {(school.status === "suspended" ||
                          school.status === "trial") && (
                          <button
                            onClick={() => handleActivate(school)}
                            disabled={activateSchool.isPending}
                            title="Activate"
                            className="p-1.5 text-gray-400 hover:text-green-600 hover:bg-green-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                          >
                            <PlayCircle className="w-4 h-4" />
                          </button>
                        )}
                        {school.status !== "cancelled" && (
                          <button
                            onClick={() => setConfirmDelete(school)}
                            title="Cancel"
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <CreateSchoolModal onClose={() => setShowCreateModal(false)} />
      )}

      {/* Edit Modal */}
      {editingSchool && (
        <EditSchoolModal
          school={editingSchool}
          onClose={() => setEditingSchool(null)}
        />
      )}

      {/* Confirm Cancel (Soft-Delete) Modal */}
      {confirmDelete && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                <Trash2 className="w-5 h-5 text-red-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  {t("saas.cancel_school", "Cancel School")}
                </h3>
                <p className="text-sm text-gray-500">{confirmDelete.name}</p>
              </div>
            </div>
            <p className="text-sm text-gray-600">
              {t(
                "saas.cancel_school_desc",
                "This will mark the school as cancelled. Data is preserved but the school will be inactive. This action can be reversed by reactivating.",
              )}
            </p>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-sm font-medium text-gray-700 border border-gray-300 rounded-lg hover:bg-gray-50 cursor-pointer"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                onClick={() => handleDelete(confirmDelete)}
                disabled={deleteSchool.isPending}
                className="flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                {deleteSchool.isPending && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                {t("saas.confirm_cancel", "Yes, Cancel School")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
