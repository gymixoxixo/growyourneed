import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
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
import { motion } from "motion/react";
import { type ReactNode, useMemo, useState } from "react";
import { type UseFormReturn, useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import {
  type AdminHostelRoomGender,
  type AdminHostelRoomStatus,
  type AdminHostelRoomType,
  adminHostelRoomGenders,
  adminHostelRoomStatuses,
  adminHostelRoomTypes,
} from "../../../../shared/admin-hostel";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  type HostelRoom,
  useCreateHostelRoom,
  useDeleteHostelRoom,
  useHostelRooms,
  useHostelStats,
  useUpdateHostelRoom,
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
type RoomStatusFilter = "" | AdminHostelRoomStatus;
type Translation = ReturnType<typeof useTranslation>["t"];

const DEFAULT_ROOM_FORM_VALUES: RoomFormValues = {
  amenities: "",
  building_name: "",
  capacity: 4,
  floor: 0,
  gender: "any",
  monthly_fee: 0,
  room_number: "",
  room_type: "shared",
  status: "available",
};

const FIELD_IDS = {
  amenities: "hostel-room-amenities",
  building: "hostel-room-building",
  capacity: "hostel-room-capacity",
  feeMonth: "hostel-room-fee-month",
  floor: "hostel-room-floor",
  gender: "hostel-room-gender",
  roomNumber: "hostel-room-number",
  roomType: "hostel-room-type",
  search: "hostel-room-search",
  status: "hostel-room-status",
  statusFilter: "hostel-room-status-filter",
} as const;

const STATUS_BADGE: Record<AdminHostelRoomStatus, string> = {
  available: "bg-emerald-50 text-emerald-700 border-emerald-100",
  closed: "bg-gray-100 text-gray-500 border-gray-200",
  full: "bg-red-50 text-red-600 border-red-200",
  maintenance: "bg-yellow-50 text-yellow-700 border-yellow-200",
};

function getErrorMessage(error: Error, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }

  return error.message || fallback;
}

function createFormValuesFromRoom(room: HostelRoom): RoomFormValues {
  return {
    amenities: room.amenities || "",
    building_name: room.building_name,
    capacity: room.capacity,
    floor: room.floor,
    gender: room.gender ?? "any",
    monthly_fee: room.monthly_fee,
    room_number: room.room_number,
    room_type: room.room_type,
    status: room.status,
  };
}

function getRoomStatusLabel(status: AdminHostelRoomStatus, t: Translation) {
  return t(`hostel.${status}`, status);
}

function getRoomTypeLabel(roomType: AdminHostelRoomType, t: Translation) {
  return t(`hostel.type_${roomType}`);
}

function getRoomGenderLabel(gender: AdminHostelRoomGender, t: Translation) {
  return t(`hostel.gender_${gender}`);
}

function useRoomFilterState() {
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<RoomStatusFilter>("");
  const roomFilters = useMemo(
    () => ({
      status: filterStatus || undefined,
      search: search.trim() || undefined,
    }),
    [filterStatus, search],
  );

  return {
    filterStatus,
    roomFilters,
    search,
    setFilterStatus,
    setSearch,
  };
}

function useRoomSources(roomFilters: ReturnType<typeof useRoomFilterState>["roomFilters"]) {
  const roomsQuery = useHostelRooms(roomFilters);
  const { data: stats, isError: isStatsError, refetch: refetchStats } = useHostelStats();

  return {
    isStatsError,
    refetchStats,
    rooms: roomsQuery.data ?? [],
    roomsQuery,
    stats,
  };
}

function useRoomDialogState(form: UseFormReturn<RoomFormValues>) {
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<HostelRoom | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const openCreate = () => {
    setEditing(null);
    form.reset(DEFAULT_ROOM_FORM_VALUES);
    setShowModal(true);
  };

  const openEdit = (room: HostelRoom) => {
    setEditing(room);
    form.reset(createFormValuesFromRoom(room));
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditing(null);
    form.reset(DEFAULT_ROOM_FORM_VALUES);
  };

  return {
    closeModal,
    deleteTarget,
    editing,
    openCreate,
    openEdit,
    setDeleteTarget,
    showModal,
  };
}

type RoomMutationParams = {
  closeModal: () => void;
  createRoom: ReturnType<typeof useCreateHostelRoom>;
  deleteRoom: ReturnType<typeof useDeleteHostelRoom>;
  deleteTarget: string | null;
  editing: HostelRoom | null;
  setDeleteTarget: (roomId: string | null) => void;
  t: Translation;
  updateRoom: ReturnType<typeof useUpdateHostelRoom>;
};

function useRoomMutations({
  closeModal,
  createRoom,
  deleteRoom,
  deleteTarget,
  editing,
  setDeleteTarget,
  t,
  updateRoom,
}: RoomMutationParams) {
  const onSubmit = async (values: RoomFormValues) => {
    try {
      if (editing) {
        await updateRoom.mutateAsync({ id: editing.id, ...values });
        toast.success(t("hostel.room_updated"));
      } else {
        await createRoom.mutateAsync(values);
        toast.success(t("hostel.room_created"));
      }
      closeModal();
    } catch (err) {
      toast.error(
        err instanceof Error
          ? getErrorMessage(err, t("hostel.save_error", "Failed to save room"))
          : t("hostel.save_error", "Failed to save room"),
      );
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) {
      return;
    }

    try {
      await deleteRoom.mutateAsync(deleteTarget);
      toast.success(t("hostel.room_deleted"));
    } catch (err) {
      toast.error(
        err instanceof Error
          ? getErrorMessage(err, t("hostel.delete_error", "Failed to delete room"))
          : t("hostel.delete_error", "Failed to delete room"),
      );
    } finally {
      setDeleteTarget(null);
    }
  };

  return { confirmDelete, onSubmit };
}

function useRoomsController() {
  const { t } = useTranslation();
  const form = useForm<RoomFormValues>({
    resolver: zodResolver(roomFormSchema),
    defaultValues: DEFAULT_ROOM_FORM_VALUES,
  });
  const filters = useRoomFilterState();
  const sources = useRoomSources(filters.roomFilters);
  const dialog = useRoomDialogState(form);
  const createRoom = useCreateHostelRoom();
  const updateRoom = useUpdateHostelRoom();
  const deleteRoom = useDeleteHostelRoom();
  const mutations = useRoomMutations({
    closeModal: dialog.closeModal,
    createRoom,
    deleteRoom,
    deleteTarget: dialog.deleteTarget,
    editing: dialog.editing,
    setDeleteTarget: dialog.setDeleteTarget,
    t,
    updateRoom,
  });

  return {
    ...dialog,
    ...filters,
    ...mutations,
    ...sources,
    createRoom,
    deleteRoom,
    form,
    t,
    updateRoom,
  };
}

type RoomsController = ReturnType<typeof useRoomsController>;

export default function Rooms() {
  const controller = useRoomsController();

  if (controller.roomsQuery.isLoading) {
    return <RoomsLoading />;
  }

  if (controller.roomsQuery.isError || controller.isStatsError) {
    return <RoomsError controller={controller} />;
  }

  return <RoomsLayout controller={controller} />;
}

function RoomsLoading() {
  return (
    <div className="flex-1 flex items-center justify-center">
      <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
    </div>
  );
}

function RoomsError({ controller }: { controller: RoomsController }) {
  const { refetchStats } = controller;

  return (
    <ErrorState
      message={controller.t("hostel.rooms_load_error", "Failed to load hostel rooms.")}
      onRetry={() => {
        controller.roomsQuery.refetch();
        refetchStats();
      }}
    />
  );
}

function RoomsLayout({ controller }: { controller: RoomsController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-6"
    >
      <RoomsStats controller={controller} />
      <RoomsHeader controller={controller} />
      <RoomsFilters controller={controller} />
      <RoomsTable controller={controller} />
      <RoomModal controller={controller} />
      <DeleteRoomConfirmation controller={controller} />
    </motion.div>
  );
}

function RoomsStats({ controller }: { controller: RoomsController }) {
  const stats = controller.stats;
  const availableBeds = (stats?.total_beds ?? 0) - (stats?.occupied_beds ?? 0);

  return (
    <div className="grid grid-cols-4 gap-3 mb-6 shrink-0">
      <RoomStatCard
        icon={<Building className="w-4 h-4" />}
        label={controller.t("hostel.total_rooms")}
        value={stats?.total_rooms ?? controller.rooms.length}
      />
      <RoomStatCard
        accentClassName="bg-blue-50 group-hover:bg-blue-100"
        icon={<BedDouble className="w-4 h-4" />}
        iconClassName="text-blue-600"
        label={controller.t("hostel.total_beds")}
        value={stats?.total_beds ?? 0}
        valueClassName="text-blue-600"
      />
      <RoomStatCard
        accentClassName="bg-amber-50 group-hover:bg-amber-100"
        icon={<Users2 className="w-4 h-4" />}
        iconClassName="text-amber-600"
        label={controller.t("hostel.occupied")}
        value={stats?.occupied_beds ?? 0}
        valueClassName="text-amber-600"
      />
      <RoomStatCard
        accentClassName="bg-emerald-50 group-hover:bg-emerald-100"
        icon={<CheckCircle className="w-4 h-4" />}
        iconClassName="text-emerald-600"
        label={controller.t("hostel.available")}
        value={availableBeds}
        valueClassName="text-emerald-600"
      />
    </div>
  );
}

function RoomStatCard({
  accentClassName = "bg-indigo-50 group-hover:bg-indigo-100",
  icon,
  iconClassName = "text-gray-900",
  label,
  value,
  valueClassName = "text-gray-900",
}: {
  accentClassName?: string;
  icon: ReactNode;
  iconClassName?: string;
  label: string;
  value: number;
  valueClassName?: string;
}) {
  return (
    <div className="bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-xl lg:rounded-2xl p-4 relative overflow-hidden group">
      <div
        className={`absolute top-0 inset-e-0 w-20 h-20 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2 rtl:-translate-x-1/2 transition-colors duration-500 ${accentClassName}`}
      />
      <div className="flex justify-between items-start mb-2 relative z-10">
        <div
          className={`p-2 bg-gray-50 rounded-xl border border-gray-100 group-hover:scale-110 transition-transform duration-500 ${iconClassName}`}
        >
          {icon}
        </div>
      </div>
      <div className="relative z-10">
        <p className="text-[8px] uppercase tracking-[0.15em] text-gray-400 font-bold mb-0.5">
          {label}
        </p>
        <h3 className={`text-2xl font-light tracking-tighter ${valueClassName}`}>{value}</h3>
      </div>
    </div>
  );
}

function RoomsHeader({ controller }: { controller: RoomsController }) {
  return (
    <div className="flex items-center justify-between mb-6 shrink-0">
      <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
        <Building className="w-5 h-5 text-indigo-500" /> {controller.t("hostel.rooms_title")}
      </h2>
      <button
        type="button"
        onClick={controller.openCreate}
        className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer"
      >
        <Plus className="w-4 h-4" /> {controller.t("hostel.add_room")}
      </button>
    </div>
  );
}

function RoomsFilters({ controller }: { controller: RoomsController }) {
  return (
    <div className="flex gap-3 mb-6 shrink-0">
      <div className="relative flex-1">
        <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          id={FIELD_IDS.search}
          type="text"
          aria-label={controller.t("hostel.search_rooms")}
          placeholder={controller.t("hostel.search_rooms")}
          value={controller.search}
          onChange={(event) => controller.setSearch(event.target.value)}
          className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>
      <select
        id={FIELD_IDS.statusFilter}
        aria-label={controller.t("common.all_status")}
        value={controller.filterStatus}
        onChange={(event) => {
          const nextStatus = adminHostelRoomStatuses.find(
            (status) => status === event.target.value,
          );
          controller.setFilterStatus(nextStatus ?? "");
        }}
        className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
      >
        <option value="">{controller.t("common.all_status")}</option>
        {adminHostelRoomStatuses.map((status) => (
          <option key={status} value={status}>
            {getRoomStatusLabel(status, controller.t)}
          </option>
        ))}
      </select>
    </div>
  );
}

function RoomsTable({ controller }: { controller: RoomsController }) {
  return (
    <div className="flex-1 min-h-0 overflow-auto bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl">
      <table className="w-full text-start">
        <thead className="bg-gray-50/50 sticky top-0">
          <RoomTableHead t={controller.t} />
        </thead>
        <tbody className="divide-y divide-gray-100">
          {controller.rooms.map((room) => (
            <RoomRow key={room.id} controller={controller} room={room} />
          ))}
          {controller.rooms.length === 0 && <EmptyRoomsRow t={controller.t} />}
        </tbody>
      </table>
    </div>
  );
}

function RoomTableHead({ t }: { t: Translation }) {
  const headers = [
    t("hostel.building"),
    t("hostel.room_number"),
    t("hostel.type"),
    t("hostel.capacity"),
    t("hostel.occupied"),
    t("hostel.gender"),
    t("hostel.fee_month"),
    t("common.status"),
    t("common.actions"),
  ];

  return (
    <tr>
      {headers.map((header, index) => (
        <th
          key={header}
          className={`py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b ${
            index === headers.length - 1 ? "text-end" : ""
          }`}
        >
          {header}
        </th>
      ))}
    </tr>
  );
}

function RoomRow({ controller, room }: { controller: RoomsController; room: HostelRoom }) {
  return (
    <tr className="hover:bg-gray-50/50">
      <td className="py-3 px-6 text-sm font-medium text-gray-900">{room.building_name}</td>
      <td className="py-3 px-6 text-sm text-gray-600">{room.room_number}</td>
      <td className="py-3 px-6 text-sm text-gray-600 capitalize">{room.room_type}</td>
      <td className="py-3 px-6 text-sm text-gray-600">{room.capacity}</td>
      <td className="py-3 px-6 text-sm text-gray-600">
        {room.occupied}/{room.capacity}
      </td>
      <td className="py-3 px-6 text-sm text-gray-600 capitalize">
        {room.gender
          ? getRoomGenderLabel(room.gender, controller.t)
          : controller.t("hostel.gender_any")}
      </td>
      <td className="py-3 px-6 text-sm font-semibold text-gray-900">${room.monthly_fee}</td>
      <td className="py-3 px-6">
        <RoomStatusBadge status={room.status} t={controller.t} />
      </td>
      <td className="py-3 px-6 text-end">
        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            aria-label={controller.t("common.edit", "Edit")}
            onClick={() => controller.openEdit(room)}
            className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
          >
            <Edit2 className="w-4 h-4 text-gray-500" />
          </button>
          <button
            type="button"
            aria-label={controller.t("common.delete", "Delete")}
            onClick={() => controller.setDeleteTarget(room.id)}
            className="p-1.5 hover:bg-red-50 rounded-lg cursor-pointer"
          >
            <Trash2 className="w-4 h-4 text-red-500" />
          </button>
        </div>
      </td>
    </tr>
  );
}

function RoomStatusBadge({ status, t }: { status: AdminHostelRoomStatus; t: Translation }) {
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_BADGE[status]}`}>
      {getRoomStatusLabel(status, t)}
    </span>
  );
}

function EmptyRoomsRow({ t }: { t: Translation }) {
  return (
    <tr>
      <td colSpan={9} className="py-16 text-center">
        <div className="flex flex-col items-center gap-3">
          <div className="p-3 bg-gray-50 rounded-2xl">
            <Building className="w-8 h-8 text-gray-300" />
          </div>
          <p className="text-sm font-medium text-gray-400">{t("hostel.no_rooms")}</p>
        </div>
      </td>
    </tr>
  );
}

function RoomModal({ controller }: { controller: RoomsController }) {
  if (!controller.showModal) {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <form
        onSubmit={controller.form.handleSubmit(controller.onSubmit)}
        className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
      >
        <RoomModalHeader controller={controller} />
        <RoomFormFields controller={controller} />
        <RoomModalFooter controller={controller} />
      </form>
    </div>
  );
}

function RoomModalHeader({ controller }: { controller: RoomsController }) {
  return (
    <div className="flex items-center justify-between p-5 border-b">
      <h3 className="font-bold text-lg">
        {controller.editing ? controller.t("hostel.edit_room") : controller.t("hostel.new_room")}
      </h3>
      <button
        type="button"
        aria-label={controller.t("common.close", "Close")}
        onClick={controller.closeModal}
        className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer"
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}

function RoomFormFields({ controller }: { controller: RoomsController }) {
  return (
    <div className="p-5 space-y-4">
      <RoomIdentityFields controller={controller} />
      <RoomNumericFields controller={controller} />
      <RoomOptionFields controller={controller} />
      <AmenitiesField controller={controller} />
    </div>
  );
}

function RoomIdentityFields({ controller }: { controller: RoomsController }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <TextField
        error={controller.form.formState.errors.building_name?.message}
        id={FIELD_IDS.building}
        label={`${controller.t("hostel.building")} *`}
        register={controller.form.register("building_name")}
      />
      <TextField
        error={controller.form.formState.errors.room_number?.message}
        id={FIELD_IDS.roomNumber}
        label={`${controller.t("hostel.room_number")} *`}
        register={controller.form.register("room_number")}
      />
    </div>
  );
}

function RoomNumericFields({ controller }: { controller: RoomsController }) {
  return (
    <div className="grid grid-cols-3 gap-4">
      <TextField
        id={FIELD_IDS.floor}
        label={controller.t("hostel.floor")}
        register={controller.form.register("floor", { valueAsNumber: true })}
        type="number"
      />
      <TextField
        id={FIELD_IDS.capacity}
        label={controller.t("hostel.capacity")}
        min="1"
        register={controller.form.register("capacity", { valueAsNumber: true })}
        type="number"
      />
      <TextField
        id={FIELD_IDS.feeMonth}
        label={controller.t("hostel.fee_month")}
        min="0"
        register={controller.form.register("monthly_fee", { valueAsNumber: true })}
        step="0.01"
        type="number"
      />
    </div>
  );
}

function RoomOptionFields({ controller }: { controller: RoomsController }) {
  return (
    <div className="grid grid-cols-3 gap-4">
      <RoomTypeField controller={controller} />
      <GenderField controller={controller} />
      <RoomStatusField controller={controller} />
    </div>
  );
}

function TextField({
  error,
  id,
  label,
  min,
  placeholder,
  register,
  step,
  type = "text",
}: {
  error?: string;
  id: string;
  label: string;
  min?: string;
  placeholder?: string;
  register: ReturnType<UseFormReturn<RoomFormValues>["register"]>;
  step?: string;
  type?: "number" | "text";
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-gray-600 mb-1">
        {label}
      </label>
      <input
        id={id}
        min={min}
        placeholder={placeholder}
        step={step}
        type={type}
        {...register}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
      />
      {error && <p className="text-xs text-red-500 mt-1">{error}</p>}
    </div>
  );
}

function RoomTypeField({ controller }: { controller: RoomsController }) {
  return (
    <SelectField id={FIELD_IDS.roomType} label={controller.t("hostel.type")}>
      <select
        id={FIELD_IDS.roomType}
        {...controller.form.register("room_type")}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
      >
        {adminHostelRoomTypes.map((roomType) => (
          <option key={roomType} value={roomType}>
            {getRoomTypeLabel(roomType, controller.t)}
          </option>
        ))}
      </select>
    </SelectField>
  );
}

function GenderField({ controller }: { controller: RoomsController }) {
  return (
    <SelectField id={FIELD_IDS.gender} label={controller.t("hostel.gender")}>
      <select
        id={FIELD_IDS.gender}
        {...controller.form.register("gender")}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
      >
        {adminHostelRoomGenders.map((gender) => (
          <option key={gender} value={gender}>
            {getRoomGenderLabel(gender, controller.t)}
          </option>
        ))}
      </select>
    </SelectField>
  );
}

function RoomStatusField({ controller }: { controller: RoomsController }) {
  return (
    <SelectField id={FIELD_IDS.status} label={controller.t("common.status")}>
      <select
        id={FIELD_IDS.status}
        {...controller.form.register("status")}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
      >
        {adminHostelRoomStatuses.map((status) => (
          <option key={status} value={status}>
            {getRoomStatusLabel(status, controller.t)}
          </option>
        ))}
      </select>
    </SelectField>
  );
}

function SelectField({ children, id, label }: { children: ReactNode; id: string; label: string }) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-gray-600 mb-1">
        {label}
      </label>
      {children}
    </div>
  );
}

function AmenitiesField({ controller }: { controller: RoomsController }) {
  return (
    <TextField
      id={FIELD_IDS.amenities}
      label={controller.t("hostel.amenities")}
      placeholder={controller.t("hostel.amenities_placeholder")}
      register={controller.form.register("amenities")}
    />
  );
}

function RoomModalFooter({ controller }: { controller: RoomsController }) {
  return (
    <div className="flex justify-end gap-3 p-5 border-t">
      <button
        type="button"
        onClick={controller.closeModal}
        className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer"
      >
        {controller.t("common.cancel")}
      </button>
      <button
        type="submit"
        disabled={controller.createRoom.isPending || controller.updateRoom.isPending}
        className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
      >
        {controller.editing ? controller.t("common.save") : controller.t("common.create")}
      </button>
    </div>
  );
}

function DeleteRoomConfirmation({ controller }: { controller: RoomsController }) {
  const { deleteRoom } = controller;

  return (
    <ConfirmModal
      isOpen={Boolean(controller.deleteTarget)}
      title={controller.t("hostel.delete_room_title")}
      message={controller.t("hostel.delete_room_message")}
      loading={deleteRoom.isPending}
      onConfirm={controller.confirmDelete}
      onCancel={() => controller.setDeleteTarget(null)}
    />
  );
}
