import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import { CheckCircle, Loader2, LogOut, Plus, Search, UserMinus, Users, X } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { type UseFormReturn, useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import {
  type AdminHostelAllocationStatus,
  type AdminHostelMealPlan,
  adminHostelMealPlans,
} from "../../../../shared/admin-hostel";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  type HostelAllocation,
  type HostelRoom,
  useCreateHostelAllocation,
  useHostelAllocations,
  useHostelRooms,
  useVacateHostelAllocation,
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
type Translation = ReturnType<typeof useTranslation>["t"];

const FIELD_IDS = {
  bedNumber: "hostel-allocation-bed-number",
  checkIn: "hostel-allocation-check-in",
  mealPlan: "hostel-allocation-meal-plan",
  room: "hostel-allocation-room",
  search: "hostel-allocation-search",
  student: "hostel-allocation-student",
} as const;

const DEFAULT_FORM_VALUES: AllocFormValues = {
  room_id: "",
  student_id: "",
  bed_number: "",
  check_in: "",
  meal_plan: "full",
};

const STATUS_BADGE: Record<AdminHostelAllocationStatus, string> = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-100",
  transferred: "bg-blue-50 text-blue-600 border-blue-200",
  vacated: "bg-gray-100 text-gray-500 border-gray-200",
};

function getErrorMessage(error: Error, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }

  return error.message || fallback;
}

function getAllocationStatusLabel(status: AdminHostelAllocationStatus, t: Translation) {
  if (status === "active") {
    return t("common.active");
  }

  if (status === "vacated") {
    return t("hostel.vacated");
  }

  return t("hostel.transferred", "Transferred");
}

function getMealPlanLabel(mealPlan: AdminHostelMealPlan, t: Translation) {
  if (mealPlan === "full") {
    return t("hostel.meal_full");
  }

  if (mealPlan === "breakfast-only") {
    return t("hostel.meal_breakfast");
  }

  return t("hostel.meal_none");
}

function filterAllocations(allocations: HostelAllocation[], search: string) {
  const query = search.trim().toLowerCase();

  if (!query) {
    return allocations;
  }

  return allocations.filter((allocation) =>
    [
      allocation.student_name,
      allocation.building_name,
      allocation.room_number,
      allocation.student_id,
      allocation.room_id,
    ].some((value) => (value ?? "").toLowerCase().includes(query)),
  );
}

function useAllocationSources() {
  const allocationsQuery = useHostelAllocations();
  const roomsQuery = useHostelRooms({ status: "available" });
  const studentsQuery = useStudents();

  return {
    allocations: allocationsQuery.data ?? [],
    allocationsQuery,
    rooms: roomsQuery.data ?? [],
    roomsQuery,
    students: studentsQuery.data ?? [],
    studentsQuery,
  };
}

function useAllocationDialogState(form: UseFormReturn<AllocFormValues>) {
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [vacateTarget, setVacateTarget] = useState<string | null>(null);

  const openModal = () => {
    form.reset(DEFAULT_FORM_VALUES);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
  };

  return {
    closeModal,
    openModal,
    search,
    setSearch,
    setVacateTarget,
    showModal,
    vacateTarget,
  };
}

type AllocationMutationParams = {
  closeModal: () => void;
  createAlloc: ReturnType<typeof useCreateHostelAllocation>;
  form: UseFormReturn<AllocFormValues>;
  setVacateTarget: (allocationId: string | null) => void;
  t: Translation;
  vacate: ReturnType<typeof useVacateHostelAllocation>;
  vacateTarget: string | null;
};

function useAllocationMutations({
  closeModal,
  createAlloc,
  form,
  setVacateTarget,
  t,
  vacate,
  vacateTarget,
}: AllocationMutationParams) {
  const onSubmit = async (values: AllocFormValues) => {
    try {
      await createAlloc.mutateAsync(values);
      toast.success(t("hostel.student_allocated"));
      closeModal();
      form.reset(DEFAULT_FORM_VALUES);
    } catch (err) {
      toast.error(
        err instanceof Error
          ? getErrorMessage(err, t("hostel.allocate_error", "Failed to allocate student"))
          : t("hostel.allocate_error", "Failed to allocate student"),
      );
    }
  };

  const confirmVacate = async () => {
    if (!vacateTarget) {
      return;
    }

    try {
      await vacate.mutateAsync(vacateTarget);
      toast.success(t("hostel.student_vacated"));
    } catch (err) {
      toast.error(
        err instanceof Error
          ? getErrorMessage(err, t("hostel.vacate_error", "Failed to vacate allocation"))
          : t("hostel.vacate_error", "Failed to vacate allocation"),
      );
    } finally {
      setVacateTarget(null);
    }
  };

  return { confirmVacate, onSubmit };
}

function useAllocationDerivedData(
  allocations: HostelAllocation[],
  rooms: HostelRoom[],
  search: string,
) {
  return useMemo(
    () => ({
      activeCount: allocations.filter((allocation) => allocation.status === "active").length,
      availableRooms: rooms.filter((room) => room.status === "available"),
      visibleAllocations: filterAllocations(allocations, search),
    }),
    [allocations, rooms, search],
  );
}

function useAllocationsController() {
  const { t } = useTranslation();
  const form = useForm<AllocFormValues>({
    resolver: zodResolver(allocFormSchema),
    defaultValues: DEFAULT_FORM_VALUES,
  });
  const sources = useAllocationSources();
  const dialog = useAllocationDialogState(form);
  const createAlloc = useCreateHostelAllocation();
  const vacate = useVacateHostelAllocation();
  const derived = useAllocationDerivedData(sources.allocations, sources.rooms, dialog.search);
  const mutations = useAllocationMutations({
    closeModal: dialog.closeModal,
    createAlloc,
    form,
    setVacateTarget: dialog.setVacateTarget,
    t,
    vacate,
    vacateTarget: dialog.vacateTarget,
  });

  return {
    ...derived,
    ...dialog,
    ...mutations,
    ...sources,
    createAlloc,
    form,
    t,
    vacate,
  };
}

type AllocationsController = ReturnType<typeof useAllocationsController>;

export default function Allocations() {
  const controller = useAllocationsController();

  if (controller.allocationsQuery.isLoading) {
    return <AllocationsLoading />;
  }

  if (controller.allocationsQuery.isError) {
    return <AllocationsError controller={controller} />;
  }

  return <AllocationsLayout controller={controller} />;
}

function AllocationsLoading() {
  return (
    <div className="flex-1 flex items-center justify-center">
      <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
    </div>
  );
}

function AllocationsError({ controller }: { controller: AllocationsController }) {
  return (
    <ErrorState
      message={controller.t("hostel.allocations_load_error", "Failed to load hostel allocations.")}
      onRetry={() => {
        controller.allocationsQuery.refetch();
      }}
    />
  );
}

function AllocationsLayout({ controller }: { controller: AllocationsController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-6"
    >
      <AllocationStats controller={controller} />
      <AllocationsHeader controller={controller} />
      <AllocationSearch controller={controller} />
      <AllocationsTable controller={controller} />
      <AllocationModal controller={controller} />
      <VacateConfirmation controller={controller} />
    </motion.div>
  );
}

function AllocationStats({ controller }: { controller: AllocationsController }) {
  const vacatedCount = controller.allocations.length - controller.activeCount;

  return (
    <div className="grid grid-cols-3 gap-3 mb-6 shrink-0">
      <StatCard
        icon={<Users className="w-4 h-4" />}
        label={controller.t("hostel.total_allocations")}
        value={controller.allocations.length}
      />
      <StatCard
        accentClassName="bg-emerald-50 group-hover:bg-emerald-100"
        icon={<CheckCircle className="w-4 h-4" />}
        iconClassName="text-emerald-600"
        label={controller.t("common.active")}
        value={controller.activeCount}
        valueClassName="text-emerald-600"
      />
      <StatCard
        accentClassName="bg-gray-100 group-hover:bg-gray-200"
        icon={<LogOut className="w-4 h-4" />}
        iconClassName="text-gray-500"
        label={controller.t("hostel.vacated")}
        value={vacatedCount}
        valueClassName="text-gray-500"
      />
    </div>
  );
}

function StatCard({
  accentClassName = "bg-indigo-50 group-hover:bg-indigo-100",
  icon,
  iconClassName = "text-gray-900",
  label,
  value,
  valueClassName = "text-gray-900",
}: {
  accentClassName?: string;
  icon: React.ReactNode;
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

function AllocationsHeader({ controller }: { controller: AllocationsController }) {
  return (
    <div className="flex items-center justify-between mb-6 shrink-0">
      <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
        <Users className="w-5 h-5 text-indigo-500" /> {controller.t("hostel.bed_allocations")}
      </h2>
      <button
        type="button"
        onClick={controller.openModal}
        className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer"
      >
        <Plus className="w-4 h-4" /> {controller.t("hostel.allocate_student")}
      </button>
    </div>
  );
}

function AllocationSearch({ controller }: { controller: AllocationsController }) {
  return (
    <div className="flex gap-3 mb-6 shrink-0">
      <div className="relative flex-1">
        <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          id={FIELD_IDS.search}
          type="text"
          aria-label={controller.t("hostel.search_allocations")}
          placeholder={controller.t("hostel.search_allocations")}
          value={controller.search}
          onChange={(event) => controller.setSearch(event.target.value)}
          className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>
    </div>
  );
}

function AllocationsTable({ controller }: { controller: AllocationsController }) {
  return (
    <div className="flex-1 min-h-0 overflow-auto bg-white border border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)] rounded-2xl">
      <table className="w-full text-start">
        <thead className="bg-gray-50/50 sticky top-0">
          <AllocationTableHead t={controller.t} />
        </thead>
        <tbody className="divide-y divide-gray-100">
          {controller.visibleAllocations.map((allocation) => (
            <AllocationRow
              key={allocation.id}
              allocation={allocation}
              setVacateTarget={controller.setVacateTarget}
              t={controller.t}
            />
          ))}
          {controller.visibleAllocations.length === 0 && <AllocationEmptyRow t={controller.t} />}
        </tbody>
      </table>
    </div>
  );
}

function AllocationTableHead({ t }: { t: Translation }) {
  const headers = [
    t("hostel.student"),
    t("hostel.room"),
    t("hostel.bed"),
    t("hostel.check_in"),
    t("hostel.meal_plan"),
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

function AllocationRow({
  allocation,
  setVacateTarget,
  t,
}: {
  allocation: HostelAllocation;
  setVacateTarget: (allocationId: string | null) => void;
  t: Translation;
}) {
  return (
    <tr className="hover:bg-gray-50/50">
      <td className="py-3 px-6 text-sm font-medium text-gray-900">
        {allocation.student_name ?? allocation.student_id}
      </td>
      <td className="py-3 px-6 text-sm text-gray-600">
        {allocation.building_name
          ? `${allocation.building_name} - ${allocation.room_number}`
          : allocation.room_id}
      </td>
      <td className="py-3 px-6 text-sm text-gray-600">{allocation.bed_number || "-"}</td>
      <td className="py-3 px-6 text-sm text-gray-600">{allocation.check_in}</td>
      <td className="py-3 px-6 text-sm text-gray-600 capitalize">
        {getMealPlanLabel(allocation.meal_plan, t)}
      </td>
      <td className="py-3 px-6">
        <AllocationStatusBadge status={allocation.status} t={t} />
      </td>
      <td className="py-3 px-6 text-end">
        {allocation.status === "active" && (
          <button
            type="button"
            onClick={() => setVacateTarget(allocation.id)}
            className="p-1.5 hover:bg-red-50 rounded-lg cursor-pointer"
            aria-label={t("hostel.vacate", "Vacate")}
          >
            <UserMinus className="w-4 h-4 text-red-500" />
          </button>
        )}
      </td>
    </tr>
  );
}

function AllocationStatusBadge({
  status,
  t,
}: {
  status: AdminHostelAllocationStatus;
  t: Translation;
}) {
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium border ${STATUS_BADGE[status]}`}>
      {getAllocationStatusLabel(status, t)}
    </span>
  );
}

function AllocationEmptyRow({ t }: { t: Translation }) {
  return (
    <tr>
      <td colSpan={7} className="py-16 text-center">
        <div className="flex flex-col items-center gap-3">
          <div className="p-3 bg-gray-50 rounded-2xl">
            <Users className="w-8 h-8 text-gray-300" />
          </div>
          <p className="text-sm font-medium text-gray-400">{t("hostel.no_allocations")}</p>
        </div>
      </td>
    </tr>
  );
}

function AllocationModal({ controller }: { controller: AllocationsController }) {
  if (!controller.showModal) {
    return null;
  }

  return (
    <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <form
        onSubmit={controller.form.handleSubmit(controller.onSubmit)}
        className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
      >
        <AllocationModalHeader controller={controller} />
        <AllocationFormFields controller={controller} />
        <AllocationModalFooter controller={controller} />
      </form>
    </div>
  );
}

function AllocationModalHeader({ controller }: { controller: AllocationsController }) {
  return (
    <div className="flex items-center justify-between p-5 border-b">
      <h3 className="font-bold text-lg">{controller.t("hostel.allocate_student")}</h3>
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

function AllocationFormFields({ controller }: { controller: AllocationsController }) {
  return (
    <div className="p-5 space-y-4">
      <RoomField controller={controller} />
      <StudentField controller={controller} />
      <div className="grid grid-cols-2 gap-4">
        <BedNumberField controller={controller} />
        <CheckInField controller={controller} />
      </div>
      <MealPlanField controller={controller} />
    </div>
  );
}

function RoomField({ controller }: { controller: AllocationsController }) {
  const {
    form: {
      formState: { errors },
      register,
    },
    roomsQuery: { isError: roomsError, isLoading: roomsLoading, refetch: refetchRooms },
  } = controller;

  return (
    <div>
      <label htmlFor={FIELD_IDS.room} className="block text-xs font-medium text-gray-600 mb-1">
        {controller.t("hostel.room")} *
      </label>
      <select
        id={FIELD_IDS.room}
        {...register("room_id")}
        disabled={roomsLoading || roomsError}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
      >
        <option value="">
          {roomsLoading
            ? controller.t("common.loading", "Loading...")
            : controller.t("hostel.select_room")}
        </option>
        {controller.availableRooms.map((room) => (
          <option key={room.id} value={room.id}>
            {room.building_name} - {room.room_number} ({room.occupied}/{room.capacity})
          </option>
        ))}
      </select>
      {errors.room_id && <p className="text-xs text-red-500 mt-1">{errors.room_id.message}</p>}
      {roomsError && (
        <SourceError
          message={controller.t("hostel.rooms_source_error", "Could not load available rooms.")}
          onRetry={() => {
            refetchRooms();
          }}
          t={controller.t}
        />
      )}
    </div>
  );
}

function StudentField({ controller }: { controller: AllocationsController }) {
  const {
    form: {
      formState: { errors },
      register,
    },
    students,
    studentsQuery: { isError: studentsError, isLoading: studentsLoading, refetch: refetchStudents },
  } = controller;

  return (
    <div>
      <label htmlFor={FIELD_IDS.student} className="block text-xs font-medium text-gray-600 mb-1">
        {controller.t("hostel.student")} *
      </label>
      <select
        id={FIELD_IDS.student}
        {...register("student_id")}
        disabled={studentsLoading || studentsError}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
      >
        <option value="">
          {studentsLoading
            ? controller.t("common.loading", "Loading...")
            : controller.t("hostel.select_student", "Select a student")}
        </option>
        {students.map((student) => (
          <option key={student.id} value={student.id}>
            {student.name}
            {student.grade ? ` - ${student.grade}` : ""}
          </option>
        ))}
      </select>
      {errors.student_id && (
        <p className="text-xs text-red-500 mt-1">{errors.student_id.message}</p>
      )}
      {studentsError && (
        <SourceError
          message={controller.t("hostel.students_source_error", "Could not load students.")}
          onRetry={() => {
            refetchStudents();
          }}
          t={controller.t}
        />
      )}
    </div>
  );
}

function BedNumberField({ controller }: { controller: AllocationsController }) {
  return (
    <div>
      <label htmlFor={FIELD_IDS.bedNumber} className="block text-xs font-medium text-gray-600 mb-1">
        {controller.t("hostel.bed_number")}
      </label>
      <input
        id={FIELD_IDS.bedNumber}
        {...controller.form.register("bed_number")}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
        placeholder={controller.t("hostel.bed_placeholder")}
      />
    </div>
  );
}

function CheckInField({ controller }: { controller: AllocationsController }) {
  const errors = controller.form.formState.errors;

  return (
    <div>
      <label htmlFor={FIELD_IDS.checkIn} className="block text-xs font-medium text-gray-600 mb-1">
        {controller.t("hostel.check_in")} *
      </label>
      <input
        id={FIELD_IDS.checkIn}
        {...controller.form.register("check_in")}
        type="date"
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
      />
      {errors.check_in && <p className="text-xs text-red-500 mt-1">{errors.check_in.message}</p>}
    </div>
  );
}

function MealPlanField({ controller }: { controller: AllocationsController }) {
  return (
    <div>
      <label htmlFor={FIELD_IDS.mealPlan} className="block text-xs font-medium text-gray-600 mb-1">
        {controller.t("hostel.meal_plan")}
      </label>
      <select
        id={FIELD_IDS.mealPlan}
        {...controller.form.register("meal_plan")}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
      >
        {adminHostelMealPlans.map((mealPlan) => (
          <option key={mealPlan} value={mealPlan}>
            {getMealPlanLabel(mealPlan, controller.t)}
          </option>
        ))}
      </select>
    </div>
  );
}

function SourceError({
  message,
  onRetry,
  t,
}: {
  message: string;
  onRetry: () => void;
  t: Translation;
}) {
  return (
    <div className="mt-2 flex items-center justify-between gap-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
      <span>{message}</span>
      <button type="button" onClick={onRetry} className="font-semibold text-red-700 underline">
        {t("common.retry", "Retry")}
      </button>
    </div>
  );
}

function AllocationModalFooter({ controller }: { controller: AllocationsController }) {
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
        disabled={
          controller.createAlloc.isPending ||
          controller.roomsQuery.isLoading ||
          controller.studentsQuery.isLoading
        }
        className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
      >
        {controller.t("hostel.allocate")}
      </button>
    </div>
  );
}

function VacateConfirmation({ controller }: { controller: AllocationsController }) {
  const { t, vacate, vacateTarget } = controller;

  return (
    <ConfirmModal
      isOpen={Boolean(vacateTarget)}
      title={t("hostel.vacate_title")}
      message={t("hostel.vacate_message")}
      confirmLabel={t("hostel.vacate", "Vacate")}
      loading={vacate.isPending}
      onConfirm={controller.confirmVacate}
      onCancel={() => controller.setVacateTarget(null)}
    />
  );
}
