import { zodResolver } from "@hookform/resolvers/zod";
import {
  CreditCard,
  Edit2,
  Loader2,
  Plus,
  QrCode,
  Search,
  Shield,
  Trash2,
  X,
  Zap,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { type UseFormReturn, useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import {
  type AdminIdCardStatus,
  adminIdCardStatuses,
  adminIdCardStatusLabels,
} from "../../../../shared/admin-id-cards";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import { SummaryChipStrip } from "../../../components/SummaryChipStrip";
import {
  type StudentIdCard,
  useBatchGenerateIdCards,
  useCreateIdCard,
  useDeleteIdCard,
  useIdCards,
  useUpdateIdCard,
} from "../../../hooks/admin-school/useIdCards";
import { useStudents } from "../../../hooks/admin-school/useStudents";

const cardFormSchema = z.object({
  student_id: z.string().uuid("Student is required"),
  class_name: z.string().optional().default(""),
  photo_url: z.string().optional().default(""),
  issue_date: z.string().optional().default(""),
  expiry_date: z.string().optional().default(""),
  status: z.enum(adminIdCardStatuses).optional(),
});

type CardFormValues = z.infer<typeof cardFormSchema>;
type IdCardStatusFilter = AdminIdCardStatus | "";
type Translation = ReturnType<typeof useTranslation>["t"];

const FIELD_IDS = {
  className: "id-card-class-name",
  expiryDate: "id-card-expiry-date",
  issueDate: "id-card-issue-date",
  photoUrl: "id-card-photo-url",
  search: "id-card-search",
  status: "id-card-status",
  statusFilter: "id-card-status-filter",
  student: "id-card-student",
} as const;

const DEFAULT_FORM_VALUES: CardFormValues = {
  class_name: "",
  expiry_date: "",
  issue_date: "",
  photo_url: "",
  status: "active",
  student_id: "",
};

const statusBadge: Record<AdminIdCardStatus, string> = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-100",
  expired: "bg-amber-50 text-amber-600 border-amber-200",
  lost: "bg-gray-100 text-gray-500 border-gray-200",
  revoked: "bg-red-50 text-red-600 border-red-200",
};

function optionalValue(value: string | undefined): string | undefined {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : undefined;
}

function dateInputValue(value: string | null | undefined): string {
  return value ? value.split("T")[0] : "";
}

function formValuesFromCard(card: StudentIdCard): CardFormValues {
  return {
    class_name: card.class_name || "",
    expiry_date: dateInputValue(card.expiry_date),
    issue_date: dateInputValue(card.issue_date),
    photo_url: card.photo_url || "",
    status: card.status,
    student_id: card.student_id,
  };
}

function isIdCardStatus(value: string): value is AdminIdCardStatus {
  return adminIdCardStatuses.some((status) => status === value);
}

function statusLabel(status: AdminIdCardStatus, t: Translation) {
  return t(`id_cards.status.${status}`, adminIdCardStatusLabels[status]);
}

function getMutationErrorMessage(error: unknown, fallback: string) {
  return error instanceof Error && error.message.trim() ? error.message : fallback;
}

function useIdCardFilters() {
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<IdCardStatusFilter>("");
  const filters = useMemo(
    () => ({
      status: filterStatus || undefined,
      search: optionalValue(search),
    }),
    [filterStatus, search],
  );

  return {
    filterStatus,
    filters,
    search,
    setFilterStatus,
    setSearch,
  };
}

function useIdCardSources(filters: ReturnType<typeof useIdCardFilters>["filters"]) {
  const cardsQuery = useIdCards(filters);
  const studentsQuery = useStudents();

  return {
    cards: cardsQuery.data ?? [],
    cardsQuery,
    students: studentsQuery.data ?? [],
    studentsQuery,
  };
}

function useIdCardDialogState(form: UseFormReturn<CardFormValues>) {
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<StudentIdCard | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const closeModal = () => {
    setShowModal(false);
    setEditing(null);
    form.reset(DEFAULT_FORM_VALUES);
  };

  const openCreate = () => {
    setEditing(null);
    form.reset(DEFAULT_FORM_VALUES);
    setShowModal(true);
  };

  const openEdit = (card: StudentIdCard) => {
    setEditing(card);
    form.reset(formValuesFromCard(card));
    setShowModal(true);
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

type IdCardMutationParams = {
  batchGen: ReturnType<typeof useBatchGenerateIdCards>;
  closeModal: () => void;
  create: ReturnType<typeof useCreateIdCard>;
  deleteTarget: string | null;
  editing: StudentIdCard | null;
  remove: ReturnType<typeof useDeleteIdCard>;
  setDeleteTarget: (cardId: string | null) => void;
  t: Translation;
  update: ReturnType<typeof useUpdateIdCard>;
};

function useIdCardMutations({
  batchGen,
  closeModal,
  create,
  deleteTarget,
  editing,
  remove,
  setDeleteTarget,
  t,
  update,
}: IdCardMutationParams) {
  const handleBatchGenerate = async () => {
    try {
      const generated = await batchGen.mutateAsync({});
      toast.success(
        t("id_cards.batch_generated", "{{count}} card(s) generated", {
          count: generated.length,
        }),
      );
    } catch (error) {
      toast.error(
        getMutationErrorMessage(error, t("id_cards.save_error", "Failed to save ID card")),
      );
    }
  };

  const onSubmit = async (values: CardFormValues) => {
    const payload = {
      class_name: optionalValue(values.class_name),
      expiry_date: optionalValue(values.expiry_date),
      issue_date: optionalValue(values.issue_date),
      photo_url: optionalValue(values.photo_url),
      status: values.status,
    };

    try {
      if (editing) {
        await update.mutateAsync({ id: editing.id, ...payload });
        toast.success(t("id_cards.card_updated", "ID card updated"));
      } else {
        await create.mutateAsync({ student_id: values.student_id, ...payload });
        toast.success(t("id_cards.card_created", "ID card created"));
      }
      closeModal();
    } catch (error) {
      toast.error(
        getMutationErrorMessage(error, t("id_cards.save_error", "Failed to save ID card")),
      );
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) {
      return;
    }

    try {
      await remove.mutateAsync(deleteTarget);
      toast.success(t("id_cards.card_deleted", "ID card deleted"));
      setDeleteTarget(null);
    } catch (error) {
      toast.error(
        getMutationErrorMessage(error, t("id_cards.delete_error", "Failed to delete ID card")),
      );
    }
  };

  return {
    confirmDelete,
    handleBatchGenerate,
    onSubmit,
  };
}

function useIdCardSummary(cards: StudentIdCard[], t: Translation) {
  return useMemo(() => {
    const activeCount = cards.filter((card) => card.status === "active").length;

    return [
      {
        key: "total",
        label: t("id_cards.total_cards", "Total Cards"),
        value: cards.length,
        icon: CreditCard,
        iconClassName: "text-indigo-600",
        iconContainerClassName: "bg-indigo-50",
        surfaceClassName: "ring-indigo-100",
      },
      {
        key: "active",
        label: t("common.active", "Active"),
        value: activeCount,
        icon: Zap,
        iconClassName: "text-emerald-600",
        iconContainerClassName: "bg-emerald-50",
        surfaceClassName: "ring-emerald-100",
      },
      {
        key: "expired-or-lost",
        label: t("id_cards.expired_lost", "Expired / Lost"),
        value: cards.length - activeCount,
        icon: Shield,
        iconClassName: "text-amber-600",
        iconContainerClassName: "bg-amber-50",
        surfaceClassName: "ring-amber-100",
      },
    ];
  }, [cards, t]);
}

function useIdCardsController() {
  const { t } = useTranslation();
  const form = useForm<CardFormValues>({
    resolver: zodResolver(cardFormSchema),
    defaultValues: DEFAULT_FORM_VALUES,
  });
  const filterState = useIdCardFilters();
  const sources = useIdCardSources(filterState.filters);
  const dialog = useIdCardDialogState(form);
  const create = useCreateIdCard();
  const update = useUpdateIdCard();
  const remove = useDeleteIdCard();
  const batchGen = useBatchGenerateIdCards();
  const actions = useIdCardMutations({
    batchGen,
    closeModal: dialog.closeModal,
    create,
    deleteTarget: dialog.deleteTarget,
    editing: dialog.editing,
    remove,
    setDeleteTarget: dialog.setDeleteTarget,
    t,
    update,
  });
  const summaryItems = useIdCardSummary(sources.cards, t);

  return {
    ...actions,
    ...dialog,
    ...filterState,
    ...sources,
    batchGen,
    create,
    form,
    remove,
    summaryItems,
    t,
    update,
  };
}

type IdCardsController = ReturnType<typeof useIdCardsController>;

export default function Cards() {
  const controller = useIdCardsController();

  if (controller.cardsQuery.isError) {
    return <IdCardsError controller={controller} />;
  }

  return <IdCardsLayout controller={controller} />;
}

function IdCardsError({ controller }: { controller: IdCardsController }) {
  return (
    <ErrorState
      message={controller.t("id_cards.load_failed", "Failed to load ID cards.")}
      onRetry={() => {
        controller.cardsQuery.refetch();
      }}
    />
  );
}

function IdCardsLayout({ controller }: { controller: IdCardsController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex min-h-0 flex-1 flex-col gap-4 px-1 sm:px-2 md:gap-6 md:px-4"
    >
      <SummaryChipStrip items={controller.summaryItems} />
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
        <IdCardsHeader controller={controller} />
        <IdCardsFilters controller={controller} />
        <IdCardsTable controller={controller} />
        <IdCardModal controller={controller} />
        <DeleteIdCardConfirmation controller={controller} />
      </div>
    </motion.div>
  );
}

function IdCardsHeader({ controller }: { controller: IdCardsController }) {
  return (
    <div className="mb-6 flex shrink-0 flex-col gap-3 md:flex-row md:items-center md:justify-between">
      <h2 className="flex items-center gap-2 text-xl font-bold text-gray-900">
        <CreditCard className="h-5 w-5 text-indigo-500" />
        {controller.t("id_cards.title", "ID Cards")}
      </h2>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={controller.handleBatchGenerate}
          disabled={controller.batchGen.isPending}
          className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
        >
          {controller.batchGen.isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <QrCode className="h-4 w-4" />
          )}
          {controller.t("id_cards.batch_generate", "Batch Generate")}
        </button>
        <button
          type="button"
          onClick={controller.openCreate}
          className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          {controller.t("id_cards.generate_card", "Generate Card")}
        </button>
      </div>
    </div>
  );
}

function IdCardsFilters({ controller }: { controller: IdCardsController }) {
  const handleStatusChange = (value: string) => {
    controller.setFilterStatus(isIdCardStatus(value) ? value : "");
  };

  return (
    <div className="mb-6 flex shrink-0 flex-col gap-3 md:flex-row">
      <div className="relative flex-1">
        <Search className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
        <input
          id={FIELD_IDS.search}
          type="text"
          aria-label={controller.t(
            "id_cards.search_placeholder",
            "Search by student, card number, or class",
          )}
          placeholder={controller.t(
            "id_cards.search_placeholder",
            "Search by student, card number, or class",
          )}
          value={controller.search}
          onChange={(event) => controller.setSearch(event.target.value)}
          className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pe-4 ps-10 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>
      <select
        id={FIELD_IDS.statusFilter}
        aria-label={controller.t("common.all_status", "All Status")}
        value={controller.filterStatus}
        onChange={(event) => handleStatusChange(event.target.value)}
        className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm"
      >
        <option value="">{controller.t("common.all_status", "All Status")}</option>
        {adminIdCardStatuses.map((status) => (
          <option key={status} value={status}>
            {statusLabel(status, controller.t)}
          </option>
        ))}
      </select>
    </div>
  );
}

function IdCardsTable({ controller }: { controller: IdCardsController }) {
  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-2xl border border-gray-100 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
      {controller.cardsQuery.isLoading ? (
        <div className="flex justify-center py-20">
          <Loader2
            className="h-8 w-8 animate-spin text-indigo-500"
            aria-label={controller.t("common.loading", "Loading")}
          />
        </div>
      ) : (
        <IdCardsTableContent controller={controller} />
      )}
    </div>
  );
}

function IdCardsTableContent({ controller }: { controller: IdCardsController }) {
  return (
    <table className="w-full text-start">
      <thead className="sticky top-0 bg-gray-50/80">
        <IdCardsTableHead t={controller.t} />
      </thead>
      <tbody className="divide-y divide-gray-100">
        {controller.cards.map((card) => (
          <IdCardRow key={card.id} card={card} controller={controller} />
        ))}
        {controller.cards.length === 0 && <IdCardsEmptyRow t={controller.t} />}
      </tbody>
    </table>
  );
}

function IdCardsTableHead({ t }: { t: Translation }) {
  const headers = [
    t("id_cards.student", "Student"),
    t("id_cards.card_number", "Card Number"),
    t("id_cards.class", "Class"),
    t("id_cards.issue_date", "Issue Date"),
    t("id_cards.expiry", "Expiry"),
    t("common.status", "Status"),
    t("common.actions", "Actions"),
  ];

  return (
    <tr>
      {headers.map((header, index) => (
        <th
          key={header}
          className={`border-b px-6 py-3 text-xs font-semibold uppercase text-gray-500 ${
            index === headers.length - 1 ? "text-end" : "text-start"
          }`}
        >
          {header}
        </th>
      ))}
    </tr>
  );
}

function IdCardRow({ card, controller }: { card: StudentIdCard; controller: IdCardsController }) {
  return (
    <tr className="hover:bg-gray-50/50">
      <td className="px-6 py-3">
        <StudentIdentity card={card} />
      </td>
      <td className="px-6 py-3 font-mono text-sm text-gray-600">{card.card_number}</td>
      <td className="px-6 py-3 text-sm text-gray-600">
        {card.class_name || controller.t("common.not_available", "-")}
      </td>
      <td className="px-6 py-3 text-sm text-gray-600">{card.issue_date}</td>
      <td className="px-6 py-3 text-sm text-gray-600">{card.expiry_date}</td>
      <td className="px-6 py-3">
        <IdCardStatusBadge status={card.status} t={controller.t} />
      </td>
      <td className="px-6 py-3 text-end">
        <div className="flex items-center justify-end gap-1">
          <button
            type="button"
            onClick={() => controller.openEdit(card)}
            className="rounded-lg p-1.5 hover:bg-gray-100"
            aria-label={controller.t("common.edit", "Edit")}
          >
            <Edit2 className="h-4 w-4 text-gray-500" />
          </button>
          <button
            type="button"
            onClick={() => controller.setDeleteTarget(card.id)}
            className="rounded-lg p-1.5 hover:bg-red-50"
            aria-label={controller.t("common.delete", "Delete")}
          >
            <Trash2 className="h-4 w-4 text-red-500" />
          </button>
        </div>
      </td>
    </tr>
  );
}

function StudentIdentity({ card }: { card: StudentIdCard }) {
  return (
    <div className="flex items-center gap-3">
      {card.photo_url ? (
        <img src={card.photo_url} alt="" className="h-8 w-8 rounded-full object-cover" />
      ) : (
        <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-600">
          {card.student_name.charAt(0)}
        </div>
      )}
      <span className="text-sm font-medium text-gray-900">{card.student_name}</span>
    </div>
  );
}

function IdCardStatusBadge({ status, t }: { status: AdminIdCardStatus; t: Translation }) {
  return (
    <span className={`rounded-full border px-2 py-0.5 text-xs font-medium ${statusBadge[status]}`}>
      {statusLabel(status, t)}
    </span>
  );
}

function IdCardsEmptyRow({ t }: { t: Translation }) {
  return (
    <tr>
      <td colSpan={7} className="py-16 text-center">
        <div className="flex flex-col items-center gap-3">
          <div className="rounded-2xl bg-gray-50 p-3">
            <CreditCard className="h-8 w-8 text-gray-300" />
          </div>
          <p className="text-sm font-medium text-gray-400">
            {t("id_cards.no_cards", "No ID cards found.")}
          </p>
        </div>
      </td>
    </tr>
  );
}

function IdCardModal({ controller }: { controller: IdCardsController }) {
  if (!controller.showModal) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm">
      <form
        onSubmit={controller.form.handleSubmit(controller.onSubmit)}
        className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-2xl bg-white shadow-xl"
      >
        <IdCardModalHeader controller={controller} />
        <IdCardFormFields controller={controller} />
        <IdCardModalFooter controller={controller} />
      </form>
    </div>
  );
}

function IdCardModalHeader({ controller }: { controller: IdCardsController }) {
  return (
    <div className="flex items-center justify-between border-b p-5">
      <h3 className="text-lg font-bold">
        {controller.editing
          ? controller.t("id_cards.edit_card", "Edit ID Card")
          : controller.t("id_cards.generate_card", "Generate Card")}
      </h3>
      <button
        type="button"
        onClick={controller.closeModal}
        className="rounded-lg p-1 hover:bg-gray-100"
        aria-label={controller.t("common.close", "Close")}
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function IdCardFormFields({ controller }: { controller: IdCardsController }) {
  return (
    <div className="space-y-4 p-5">
      <StudentField controller={controller} />
      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          id={FIELD_IDS.className}
          label={controller.t("id_cards.class", "Class")}
          register={controller.form.register("class_name")}
        />
        <TextField
          id={FIELD_IDS.photoUrl}
          label={controller.t("id_cards.photo_url", "Photo URL")}
          register={controller.form.register("photo_url")}
        />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <TextField
          id={FIELD_IDS.issueDate}
          label={controller.t("id_cards.issue_date", "Issue Date")}
          register={controller.form.register("issue_date")}
          type="date"
        />
        <TextField
          id={FIELD_IDS.expiryDate}
          label={controller.t("id_cards.expiry", "Expiry")}
          register={controller.form.register("expiry_date")}
          type="date"
        />
      </div>
      {controller.editing ? <StatusField controller={controller} /> : null}
    </div>
  );
}

function StudentField({ controller }: { controller: IdCardsController }) {
  const {
    editing,
    form: {
      formState: { errors },
      register,
    },
    students,
    studentsQuery: { isError: studentsError, isLoading: studentsLoading },
    t,
  } = controller;

  return (
    <div>
      <label htmlFor={FIELD_IDS.student} className="mb-1 block text-xs font-medium text-gray-600">
        {t("id_cards.student", "Student")} *
      </label>
      <select
        id={FIELD_IDS.student}
        {...register("student_id")}
        disabled={Boolean(editing) || studentsLoading || studentsError}
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm disabled:bg-gray-50 disabled:text-gray-500"
      >
        <option value="">
          {studentsLoading
            ? t("common.loading", "Loading")
            : t("id_cards.select_student", "Select student")}
        </option>
        {students.map((student) => (
          <option key={student.id} value={student.id}>
            {student.name}
            {student.grade ? ` - ${student.grade}` : ""}
          </option>
        ))}
      </select>
      {errors.student_id ? (
        <p className="mt-1 text-xs text-red-500">{errors.student_id.message}</p>
      ) : null}
      {studentsError ? (
        <p className="mt-1 text-xs text-red-500">
          {t("id_cards.students_load_failed", "Failed to load students.")}
        </p>
      ) : null}
    </div>
  );
}

function TextField({
  id,
  label,
  register,
  type = "text",
}: {
  id: string;
  label: string;
  register: ReturnType<UseFormReturn<CardFormValues>["register"]>;
  type?: "date" | "text";
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-gray-600">
        {label}
      </label>
      <input
        id={id}
        {...register}
        type={type}
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
      />
    </div>
  );
}

function StatusField({ controller }: { controller: IdCardsController }) {
  return (
    <div>
      <label htmlFor={FIELD_IDS.status} className="mb-1 block text-xs font-medium text-gray-600">
        {controller.t("common.status", "Status")}
      </label>
      <select
        id={FIELD_IDS.status}
        {...controller.form.register("status")}
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
      >
        {adminIdCardStatuses.map((status) => (
          <option key={status} value={status}>
            {statusLabel(status, controller.t)}
          </option>
        ))}
      </select>
    </div>
  );
}

function IdCardModalFooter({ controller }: { controller: IdCardsController }) {
  const isSaving = controller.create.isPending || controller.update.isPending;

  return (
    <div className="flex justify-end gap-3 border-t p-5">
      <button
        type="button"
        onClick={controller.closeModal}
        className="rounded-xl px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
      >
        {controller.t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={
          isSaving || controller.studentsQuery.isLoading || controller.studentsQuery.isError
        }
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-700 disabled:opacity-50"
      >
        {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
        {controller.editing
          ? controller.t("common.save", "Save")
          : controller.t("id_cards.generate", "Generate")}
      </button>
    </div>
  );
}

function DeleteIdCardConfirmation({ controller }: { controller: IdCardsController }) {
  const { remove } = controller;

  return (
    <ConfirmModal
      isOpen={Boolean(controller.deleteTarget)}
      title={controller.t("id_cards.delete_title", "Delete ID card")}
      message={controller.t("id_cards.delete_message", "This ID card will be permanently removed.")}
      loading={remove.isPending}
      onConfirm={controller.confirmDelete}
      onCancel={() => controller.setDeleteTarget(null)}
    />
  );
}
