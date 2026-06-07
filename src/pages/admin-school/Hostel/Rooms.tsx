import { zodResolver } from "@hookform/resolvers/zod";
import {
  BedDouble,
  Building,
  CheckCircle,
  Edit2,
  Loader2,
  Plus,
  Search,
  Trash2,
  Users2,
  X,
} from "lucide-react";
import { isAxiosError } from "axios";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  adminHostelRoomGenders,
  adminHostelRoomStatuses,
  adminHostelRoomTypes,
  type AdminHostelRoomStatus,
} from "../../../../shared/admin-hostel";
import {
  useCreateHostelRoom,
  useDeleteHostelRoom,
  useHostelRooms,
  useHostelStats,
  useUpdateHostelRoom,
  type HostelRoom,
} from "../../../hooks/admin-school/useHostel";

const roomFormSchema = z.object({
  building_name: z.string().min(1, "Building name is required"),
  room_number: z.string().min(1, "Room number is required"),
  floor: z.coerce.number().int().min(0),
  room_type: z.enum(adminHostelRoomTypes),
  capacity: z.coerce.number().int().min(1),
  gender: z.enum(adminHostelRoomGenders),
  amenities: z.string().optional().default(""),
  monthly_fee: z.coerce.number().min(0),
  status: z.enum(adminHostelRoomStatuses),
});
type RoomFormValues = z.infer<typeof roomFormSchema>;

const statusBadge = (status: AdminHostelRoomStatus) => {
  const map: Record<AdminHostelRoomStatus, string> = {
    available: "bg-emerald-50 text-emerald-700 border-emerald-100",
    full: "bg-red-50 text-red-600 border-red-200",
    maintenance: "bg-yellow-50 text-yellow-700 border-yellow-200",
    closed: "bg-gray-100 text-gray-500 border-gray-200",
  };
  return map[status];
};

function getErrorMessage(error: Error, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return error.message || fallback;
}

export default function Rooms() {
  const { t } = useTranslation();
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<HostelRoom | null>(null);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<
    "" | AdminHostelRoomStatus
  >("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const roomFilters = useMemo(
    () => ({
      status: filterStatus || undefined,
      search: search.trim() || undefined,
    }),
    [filterStatus, search],
  );
  const {
    data: rooms = [],
    isLoading,
    isError,
    refetch: refetchRooms,
  } = useHostelRooms(roomFilters);
  const {
    data: stats,
    isError: isStatsError,
    refetch: refetchStats,
  } = useHostelStats();
  const createRoom = useCreateHostelRoom();
  const updateRoom = useUpdateHostelRoom();
  const deleteRoom = useDeleteHostelRoom();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<RoomFormValues>({
    resolver: zodResolver(roomFormSchema),
    defaultValues: {
      building_name: "",
      room_number: "",
      floor: 0,
      room_type: "shared",
      capacity: 4,
      gender: "any",
      amenities: "",
      monthly_fee: 0,
      status: "available",
    },
  });

  useEffect(() => {
    if (editing) {
      reset({
        building_name: editing.building_name,
        room_number: editing.room_number,
        floor: editing.floor,
        room_type: editing.room_type,
        capacity: editing.capacity,
        gender: editing.gender ?? "any",
        amenities: editing.amenities || "",
        monthly_fee: editing.monthly_fee,
        status: editing.status,
      });
    } else {
      reset({
        building_name: "",
        room_number: "",
        floor: 0,
        room_type: "shared",
        capacity: 4,
        gender: "any",
        amenities: "",
        monthly_fee: 0,
        status: "available",
      });
    }
  }, [editing, reset]);

  const openCreate = () => {
    setEditing(null);
    setShowModal(true);
  };
  const openEdit = (r: HostelRoom) => {
    setEditing(r);
    setShowModal(true);
  };

  const onSubmit = async (values: RoomFormValues) => {
    try {
      if (editing) {
        await updateRoom.mutateAsync({ id: editing.id, ...values });
        toast.success(t("hostel.room_updated"));
      } else {
        await createRoom.mutateAsync(values);
        toast.success(t("hostel.room_created"));
      }
      setShowModal(false);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? getErrorMessage(err, t("hostel.save_error", "Failed to save room"))
          : t("hostel.save_error", "Failed to save room"),
      );
    }
  };

  const handleDelete = (id: string) => setDeleteTarget(id);
  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteRoom.mutateAsync(deleteTarget);
      toast.success(t("hostel.room_deleted"));
    } catch (err) {
      toast.error(
        err instanceof Error
          ? getErrorMessage(
              err,
              t("hostel.delete_error", "Failed to delete room"),
            )
          : t("hostel.delete_error", "Failed to delete room"),
      );
    } finally {
      setDeleteTarget(null);
    }
  };

  const roomStatusLabel = (status: AdminHostelRoomStatus) =>
    t(`hostel.${status}`, status);

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError || isStatsError) {
    return (
      <ErrorState
        message={t("hostel.rooms_load_error", "Failed to load hostel rooms.")}
        onRetry={() => {
          void refetchRooms();
          void refetchStats();
        }}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-6"
    >
      <div className="grid grid-cols-4 gap-3 mb-6 shrink-0">
        <div className="bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-4 relative overflow-hidden group">
          <div className="absolute top-0 inset-e-0 w-20 h-20 bg-indigo-50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2 group-hover:bg-indigo-100 transition-colors duration-500" />
          <div className="flex justify-between items-start mb-2 relative z-10">
            <div className="p-2 bg-gray-50 rounded-xl border border-gray-100 text-gray-900 group-hover:scale-110 transition-transform duration-500">
              <Building className="w-4 h-4" />
            </div>
          </div>
          <div className="relative z-10">
            <p className="text-[8px] uppercase tracking-[0.15em] text-gray-400 font-bold mb-0.5">
              {t("hostel.total_rooms")}
            </p>
            <h3 className="text-2xl font-light tracking-tighter text-gray-900">
              {stats?.total_rooms ?? rooms.length}
            </h3>
          </div>
        </div>
        <div className="bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-4 relative overflow-hidden group">
          <div className="absolute top-0 inset-e-0 w-20 h-20 bg-blue-50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2 group-hover:bg-blue-100 transition-colors duration-500" />
          <div className="flex justify-between items-start mb-2 relative z-10">
            <div className="p-2 bg-gray-50 rounded-xl border border-gray-100 text-blue-600 group-hover:scale-110 transition-transform duration-500">
              <BedDouble className="w-4 h-4" />
            </div>
          </div>
          <div className="relative z-10">
            <p className="text-[8px] uppercase tracking-[0.15em] text-gray-400 font-bold mb-0.5">
              {t("hostel.total_beds")}
            </p>
            <h3 className="text-2xl font-light tracking-tighter text-blue-600">
              {stats?.total_beds ?? 0}
            </h3>
          </div>
        </div>
        <div className="bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-4 relative overflow-hidden group">
          <div className="absolute top-0 inset-e-0 w-20 h-20 bg-amber-50 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2 group-hover:bg-amber-100 transition-colors duration-500" />
          <div className="flex justify-between items-start mb-2 relative z-10">
            <div className="p-2 bg-gray-50 rounded-xl border border-gray-100 text-amber-600 group-hover:scale-110 transition-transform duration-500">
              <Users2 className="w-4 h-4" />
            </div>
          </div>
          <div className="relative z-10">
            <p className="text-[8px] uppercase tracking-[0.15em] text-gray-400 font-bold mb-0.5">
              {t("hostel.occupied")}
            </p>
            <h3 className="text-2xl font-light tracking-tighter text-amber-600">
              {stats?.occupied_beds ?? 0}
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
              {t("hostel.available")}
            </p>
            <h3 className="text-2xl font-light tracking-tighter text-emerald-600">
              {(stats?.total_beds ?? 0) - (stats?.occupied_beds ?? 0)}
            </h3>
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between mb-6 shrink-0">
        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <Building className="w-5 h-5 text-indigo-500" />{" "}
          {t("hostel.rooms_title")}
        </h2>
        <button
          onClick={openCreate}
          className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> {t("hostel.add_room")}
        </button>
      </div>

      <div className="flex gap-3 mb-6 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={t("hostel.search_rooms")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={filterStatus}
          onChange={(e) => {
            const nextStatus = adminHostelRoomStatuses.find(
              (status) => status === e.target.value,
            );
            setFilterStatus(nextStatus ?? "");
          }}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
        >
          <option value="">{t("common.all_status")}</option>
          <option value="available">{t("hostel.available")}</option>
          <option value="full">{t("hostel.full")}</option>
          <option value="maintenance">{t("hostel.maintenance")}</option>
          <option value="closed">{t("hostel.closed")}</option>
        </select>
      </div>

      <div className="flex-1 min-h-0 overflow-auto bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl">
        <table className="w-full text-start">
          <thead className="bg-gray-50/50 sticky top-0">
            <tr>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("hostel.building")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("hostel.room_number")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("hostel.type")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("hostel.capacity")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("hostel.occupied")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("hostel.gender")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("hostel.fee_month")}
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
            {rooms.map((r) => (
              <tr key={r.id} className="hover:bg-gray-50/50">
                <td className="py-3 px-6 text-sm font-medium text-gray-900">
                  {r.building_name}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600">
                  {r.room_number}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600 capitalize">
                  {r.room_type}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600">
                  {r.capacity}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600">
                  {r.occupied}/{r.capacity}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600 capitalize">
                  {r.gender ?? t("hostel.gender_any")}
                </td>
                <td className="py-3 px-6 text-sm font-semibold text-gray-900">
                  ${r.monthly_fee}
                </td>
                <td className="py-3 px-6">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium border ${statusBadge(r.status)}`}
                  >
                    {roomStatusLabel(r.status)}
                  </span>
                </td>
                <td className="py-3 px-6 text-end">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      onClick={() => openEdit(r)}
                      className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
                    >
                      <Edit2 className="w-4 h-4 text-gray-500" />
                    </button>
                    <button
                      onClick={() => handleDelete(r.id)}
                      className="p-1.5 hover:bg-red-50 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4 text-red-500" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {rooms.length === 0 && (
              <tr>
                <td colSpan={9} className="py-16 text-center">
                  <div className="flex flex-col items-center gap-3">
                    <div className="p-3 bg-gray-50 rounded-2xl">
                      <Building className="w-8 h-8 text-gray-300" />
                    </div>
                    <p className="text-sm font-medium text-gray-400">
                      {t("hostel.no_rooms")}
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
                {editing ? t("hostel.edit_room") : t("hostel.new_room")}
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
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("hostel.building")} *
                  </label>
                  <input
                    {...register("building_name")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                  {errors.building_name && (
                    <p className="text-xs text-red-500 mt-1">
                      {errors.building_name.message}
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("hostel.room_number")} *
                  </label>
                  <input
                    {...register("room_number")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                  {errors.room_number && (
                    <p className="text-xs text-red-500 mt-1">
                      {errors.room_number.message}
                    </p>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("hostel.floor")}
                  </label>
                  <input
                    {...register("floor", { valueAsNumber: true })}
                    type="number"
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("hostel.capacity")}
                  </label>
                  <input
                    {...register("capacity", { valueAsNumber: true })}
                    type="number"
                    min="1"
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("hostel.fee_month")}
                  </label>
                  <input
                    {...register("monthly_fee", { valueAsNumber: true })}
                    type="number"
                    step="0.01"
                    min="0"
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("hostel.type")}
                  </label>
                  <select
                    {...register("room_type")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="single">{t("hostel.type_single")}</option>
                    <option value="double">{t("hostel.type_double")}</option>
                    <option value="shared">{t("hostel.type_shared")}</option>
                    <option value="dormitory">
                      {t("hostel.type_dormitory")}
                    </option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("hostel.gender")}
                  </label>
                  <select
                    {...register("gender")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="any">{t("hostel.gender_any")}</option>
                    <option value="male">{t("hostel.gender_male")}</option>
                    <option value="female">{t("hostel.gender_female")}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("common.status")}
                  </label>
                  <select
                    {...register("status")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    <option value="available">{t("hostel.available")}</option>
                    <option value="full">{t("hostel.full")}</option>
                    <option value="maintenance">
                      {t("hostel.maintenance")}
                    </option>
                    <option value="closed">{t("hostel.closed")}</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("hostel.amenities")}
                </label>
                <input
                  {...register("amenities")}
                  placeholder={t("hostel.amenities_placeholder")}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                />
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
                disabled={createRoom.isPending || updateRoom.isPending}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {editing ? t("common.save") : t("common.create")}
              </button>
            </div>
          </form>
        </div>
      )}
      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("hostel.delete_room_title")}
        message={t("hostel.delete_room_message")}
        loading={deleteRoom.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
