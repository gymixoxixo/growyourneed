import { zodResolver } from "@hookform/resolvers/zod";
import {
  CheckCircle,
  Loader2,
  LogOut,
  Plus,
  Search,
  UserMinus,
  Users,
  X,
} from "lucide-react";
import { isAxiosError } from "axios";
import { motion } from "motion/react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  adminHostelMealPlans,
  type AdminHostelAllocationStatus,
  type AdminHostelMealPlan,
} from "../../../../shared/admin-hostel";
import {
  useCreateHostelAllocation,
  useHostelAllocations,
  useHostelRooms,
  useVacateHostelAllocation,
  type HostelAllocation,
} from "../../../hooks/admin-school/useHostel";
import { useStudents } from "../../../hooks/admin-school/useStudents";

const allocFormSchema = z.object({
  room_id: z.string().min(1, "Room is required"),
  student_id: z.string().min(1, "Student is required"),
  bed_number: z.string().optional().default(""),
  check_in: z.string().min(1, "Check-in date is required"),
  meal_plan: z.enum(adminHostelMealPlans),
});
type AllocFormValues = z.infer<typeof allocFormSchema>;

const statusBadge = (status: AdminHostelAllocationStatus) => {
  const map: Record<AdminHostelAllocationStatus, string> = {
    active: "bg-emerald-50 text-emerald-700 border-emerald-100",
    vacated: "bg-gray-100 text-gray-500 border-gray-200",
    transferred: "bg-blue-50 text-blue-600 border-blue-200",
  };
  return map[status];
};

function getErrorMessage(error: Error, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return error.message || fallback;
}

export default function Allocations() {
  const { t } = useTranslation();
  const {
    data: allocations = [],
    isLoading,
    isError,
    refetch: refetchAllocations,
  } = useHostelAllocations();
  const {
    data: rooms = [],
    isLoading: roomsLoading,
    isError: roomsError,
    refetch: refetchRooms,
  } = useHostelRooms({ status: "available" });
  const {
    data: students = [],
    isLoading: studentsLoading,
    isError: studentsError,
    refetch: refetchStudents,
  } = useStudents();
  const createAlloc = useCreateHostelAllocation();
  const vacate = useVacateHostelAllocation();
  const [showModal, setShowModal] = useState(false);
  const [search, setSearch] = useState("");
  const [vacateTarget, setVacateTarget] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AllocFormValues>({
    resolver: zodResolver(allocFormSchema),
    defaultValues: {
      room_id: "",
      student_id: "",
      bed_number: "",
      check_in: "",
      meal_plan: "full",
    },
  });

  const filtered = allocations.filter((a) => {
    if (search) {
      const q = search.toLowerCase();
      if (
        !(a.student_name ?? "").toLowerCase().includes(q) &&
        !(a.building_name ?? "").toLowerCase().includes(q) &&
        !(a.room_number ?? "").toLowerCase().includes(q)
      )
        return false;
    }
    return true;
  });

  const onSubmit = async (values: AllocFormValues) => {
    try {
      await createAlloc.mutateAsync(values);
      toast.success(t("hostel.student_allocated"));
      setShowModal(false);
      reset();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? getErrorMessage(
              err,
              t("hostel.allocate_error", "Failed to allocate student"),
            )
          : t("hostel.allocate_error", "Failed to allocate student"),
      );
    }
  };

  const handleVacate = (id: string) => setVacateTarget(id);
  const confirmVacate = async () => {
    if (!vacateTarget) return;
    try {
      await vacate.mutateAsync(vacateTarget);
      toast.success(t("hostel.student_vacated"));
    } catch (err) {
      toast.error(
        err instanceof Error
          ? getErrorMessage(
              err,
              t("hostel.vacate_error", "Failed to vacate allocation"),
            )
          : t("hostel.vacate_error", "Failed to vacate allocation"),
      );
    } finally {
      setVacateTarget(null);
    }
  };

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError) {
    return (
      <ErrorState
        message={t(
          "hostel.allocations_load_error",
          "Failed to load hostel allocations.",
        )}
        onRetry={() => {
          void refetchAllocations();
        }}
      />
    );
  }

  const active = allocations.filter((a) => a.status === "active").length;
  const availableRooms = rooms.filter((room) => room.status === "available");
  const allocationStatusLabel = (status: AdminHostelAllocationStatus) => {
    if (status === "active") return t("common.active");
    if (status === "vacated") return t("hostel.vacated");
    return t("hostel.transferred", "Transferred");
  };
  const mealPlanLabel = (mealPlan: AdminHostelMealPlan) => {
    if (mealPlan === "full") return t("hostel.meal_full");
    if (mealPlan === "breakfast-only") return t("hostel.meal_breakfast");
    return t("hostel.meal_none");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-6"
    >
      <div className="grid grid-cols-3 gap-3 mb-6 shrink-0">
        <div className="bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-4 relative overflow-hidden group">
          <div className="absolute top-0 inset-e-0 w-20 h-20 bg-indigo-50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2 group-hover:bg-indigo-100 transition-colors duration-500" />
          <div className="flex justify-between items-start mb-2 relative z-10">
            <div className="p-2 bg-gray-50 rounded-xl border border-gray-100 text-gray-900 group-hover:scale-110 transition-transform duration-500">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="relative z-10">
            <p className="text-[8px] uppercase tracking-[0.15em] text-gray-400 font-bold mb-0.5">
              {t("hostel.total_allocations")}
            </p>
            <h3 className="text-2xl font-light tracking-tighter text-gray-900">
              {allocations.length}
            </h3>
          </div>
        </div>
        <div className="bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-4 relative overflow-hidden group">
          <div className="absolute top-0 inset-e-0 w-20 h-20 bg-emerald-50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2 group-hover:bg-emerald-100 transition-colors duration-500" />
          <div className="flex justify-between items-start mb-2 relative z-10">
            <div className="p-2 bg-gray-50 rounded-xl border border-gray-100 text-emerald-600 group-hover:scale-110 transition-transform duration-500">
              <CheckCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="relative z-10">
            <p className="text-[8px] uppercase tracking-[0.15em] text-gray-400 font-bold mb-0.5">
              {t("common.active")}
            </p>
            <h3 className="text-2xl font-light tracking-tighter text-emerald-600">
              {active}
            </h3>
          </div>
        </div>
        <div className="bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-4 relative overflow-hidden group">
          <div className="absolute top-0 inset-e-0 w-20 h-20 bg-gray-100 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2 group-hover:bg-gray-200 transition-colors duration-500" />
          <div className="flex justify-between items-start mb-2 relative z-10">
            <div className="p-2 bg-gray-50 rounded-xl border border-gray-100 text-gray-500 group-hover:scale-110 transition-transform duration-500">
              <LogOut className="w-4 h-4" />
            </div>
          </div>
          <div className="relative z-10">
            <p className="text-[8px] uppercase tracking-[0.15em] text-gray-400 font-bold mb-0.5">
              {t("hostel.vacated")}
            </p>
            <h3 className="text-2xl font-light tracking-tighter text-gray-500">
              {allocations.length - active}
            </h3>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between mb-6 shrink-0">
        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <Users className="w-5 h-5 text-indigo-500" />{" "}
          {t("hostel.bed_allocations")}
        </h2>
        <button
          onClick={() => {
            reset();
            setShowModal(true);
          }}
          className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> {t("hostel.allocate_student")}
        </button>
      </div>

      <div className="flex gap-3 mb-6 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={t("hostel.search_allocations")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-auto bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl">
        <table className="w-full text-start">
          <thead className="bg-gray-50/50 sticky top-0">
            <tr>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("hostel.student")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("hostel.room")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("hostel.bed")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("hostel.check_in")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("hostel.meal_plan")}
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
            {filtered.map((a: HostelAllocation) => (
              <tr key={a.id} className="hover:bg-gray-50/50">
                <td className="py-3 px-6 text-sm font-medium text-gray-900">
                  {a.student_name ?? a.student_id}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600">
                  {a.building_name
                    ? `${a.building_name} - ${a.room_number}`
                    : a.room_id}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600">
                  {a.bed_number || "-"}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600">
                  {a.check_in}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600 capitalize">
                  {mealPlanLabel(a.meal_plan)}
                </td>
                <td className="py-3 px-6">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium border ${statusBadge(a.status)}`}
                  >
                    {allocationStatusLabel(a.status)}
                  </span>
                </td>
                <td className="py-3 px-6 text-end">
                  {a.status === "active" && (
                    <button
                      onClick={() => handleVacate(a.id)}
                      className="p-1.5 hover:bg-red-50 rounded-lg cursor-pointer"
                      title={t("hostel.vacate", "Vacate")}
                    >
                      <UserMinus className="w-4 h-4 text-red-500" />
                    </button>
                  )}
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
                      {t("hostel.no_allocations")}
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
                {t("hostel.allocate_student")}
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
                  {t("hostel.room")} *
                </label>
                <select
                  {...register("room_id")}
                  disabled={roomsLoading || roomsError}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                >
                  <option value="">
                    {roomsLoading
                      ? t("common.loading", "Loading...")
                      : t("hostel.select_room")}
                  </option>
                  {availableRooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.building_name} - {r.room_number} ({r.occupied}/
                      {r.capacity})
                    </option>
                  ))}
                </select>
                {errors.room_id && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.room_id.message}
                  </p>
                )}
                {roomsError && (
                  <div className="mt-2 flex items-center justify-between gap-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                    <span>
                      {t(
                        "hostel.rooms_source_error",
                        "Could not load available rooms.",
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => void refetchRooms()}
                      className="font-semibold text-red-700 underline"
                    >
                      {t("common.retry", "Retry")}
                    </button>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("hostel.student")} *
                </label>
                <select
                  {...register("student_id")}
                  disabled={studentsLoading || studentsError}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                >
                  <option value="">
                    {studentsLoading
                      ? t("common.loading", "Loading...")
                      : t("hostel.select_student", "Select a student")}
                  </option>
                  {students.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.name}
                      {student.grade ? ` - ${student.grade}` : ""}
                    </option>
                  ))}
                </select>
                {errors.student_id && (
                  <p className="text-xs text-red-500 mt-1">
                    {errors.student_id.message}
                  </p>
                )}
                {studentsError && (
                  <div className="mt-2 flex items-center justify-between gap-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                    <span>
                      {t(
                        "hostel.students_source_error",
                        "Could not load students.",
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => void refetchStudents()}
                      className="font-semibold text-red-700 underline"
                    >
                      {t("common.retry", "Retry")}
                    </button>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("hostel.bed_number")}
                  </label>
                  <input
                    {...register("bed_number")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                    placeholder={t("hostel.bed_placeholder")}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("hostel.check_in")} *
                  </label>
                  <input
                    {...register("check_in")}
                    type="date"
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                  {errors.check_in && (
                    <p className="text-xs text-red-500 mt-1">
                      {errors.check_in.message}
                    </p>
                  )}
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("hostel.meal_plan")}
                </label>
                <select
                  {...register("meal_plan")}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                >
                  <option value="full">{t("hostel.meal_full")}</option>
                  <option value="breakfast-only">
                    {t("hostel.meal_breakfast")}
                  </option>
                  <option value="none">{t("hostel.meal_none")}</option>
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer"
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={
                  createAlloc.isPending || roomsLoading || studentsLoading
                }
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {t("hostel.allocate")}
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmModal
        isOpen={!!vacateTarget}
        title={t("hostel.vacate_title")}
        message={t("hostel.vacate_message")}
        confirmLabel={t("hostel.vacate", "Vacate")}
        loading={vacate.isPending}
        onConfirm={confirmVacate}
        onCancel={() => setVacateTarget(null)}
      />
    </motion.div>
  );
}
