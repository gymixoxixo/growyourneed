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
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import {
  adminIdCardStatusLabels,
  adminIdCardStatuses,
  type AdminIdCardStatus,
} from "../../../../shared/admin-id-cards";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import { SummaryChipStrip } from "../../../components/SummaryChipStrip";
import {
  useBatchGenerateIdCards,
  useCreateIdCard,
  useDeleteIdCard,
  useIdCards,
  useUpdateIdCard,
  type StudentIdCard,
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

const statusBadge: Record<AdminIdCardStatus, string> = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-100",
  expired: "bg-amber-50 text-amber-600 border-amber-200",
  revoked: "bg-red-50 text-red-600 border-red-200",
  lost: "bg-gray-100 text-gray-500 border-gray-200",
};

function optionalValue(value: string | undefined): string | undefined {
  const trimmed = value?.trim() ?? "";
  return trimmed.length > 0 ? trimmed : undefined;
}

function dateInputValue(value: string | null | undefined): string {
  return value ? value.split("T")[0] : "";
}

export default function Cards() {
  const { t } = useTranslation();
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<StudentIdCard | null>(null);
  const [search, setSearch] = useState("");
  const [filterStatus, setFilterStatus] = useState<AdminIdCardStatus | "">("");
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const filters = useMemo(
    () => ({
      status: filterStatus || undefined,
      search: optionalValue(search),
    }),
    [filterStatus, search],
  );

  const {
    data: cards = [],
    isLoading,
    isError,
    refetch,
  } = useIdCards(filters);
  const {
    data: students = [],
    isLoading: studentsLoading,
    isError: studentsError,
  } = useStudents();
  const create = useCreateIdCard();
  const update = useUpdateIdCard();
  const remove = useDeleteIdCard();
  const batchGen = useBatchGenerateIdCards();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CardFormValues>({
    resolver: zodResolver(cardFormSchema),
    defaultValues: {
      student_id: "",
      class_name: "",
      photo_url: "",
      issue_date: "",
      expiry_date: "",
      status: "active",
    },
  });

  useEffect(() => {
    if (editing) {
      reset({
        student_id: editing.student_id,
        class_name: editing.class_name || "",
        photo_url: editing.photo_url || "",
        issue_date: dateInputValue(editing.issue_date),
        expiry_date: dateInputValue(editing.expiry_date),
        status: editing.status,
      });
      return;
    }

    reset({
      student_id: "",
      class_name: "",
      photo_url: "",
      issue_date: "",
      expiry_date: "",
      status: "active",
    });
  }, [editing, reset]);

  const activeCount = cards.filter((card) => card.status === "active").length;
  const summaryItems = [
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

  const closeModal = () => {
    setShowModal(false);
    setEditing(null);
  };

  const openCreate = () => {
    setEditing(null);
    setShowModal(true);
  };

  const openEdit = (card: StudentIdCard) => {
    setEditing(card);
    setShowModal(true);
  };

  const statusLabel = (status: AdminIdCardStatus) =>
    t(`id_cards.status.${status}`, adminIdCardStatusLabels[status]);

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
        error instanceof Error
          ? error.message
          : t("id_cards.save_error", "Failed to save ID card"),
      );
    }
  };

  const onSubmit = async (values: CardFormValues) => {
    const payload = {
      class_name: optionalValue(values.class_name),
      photo_url: optionalValue(values.photo_url),
      issue_date: optionalValue(values.issue_date),
      expiry_date: optionalValue(values.expiry_date),
      status: values.status,
    };

    try {
      if (editing) {
        await update.mutateAsync({
          id: editing.id,
          ...payload,
        });
        toast.success(t("id_cards.card_updated", "ID card updated"));
      } else {
        await create.mutateAsync({
          student_id: values.student_id,
          ...payload,
        });
        toast.success(t("id_cards.card_created", "ID card created"));
      }
      closeModal();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("id_cards.save_error", "Failed to save ID card"),
      );
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await remove.mutateAsync(deleteTarget);
      toast.success(t("id_cards.card_deleted", "ID card deleted"));
      setDeleteTarget(null);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("id_cards.delete_error", "Failed to delete ID card"),
      );
    }
  };

  if (isError) {
    return (
      <ErrorState
        message={t("id_cards.load_failed", "Failed to load ID cards.")}
        onRetry={() => void refetch()}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex min-h-0 flex-1 flex-col gap-4 px-1 sm:px-2 md:gap-6 md:px-4"
    >
      <SummaryChipStrip items={summaryItems} />

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
        <div className="mb-6 flex shrink-0 flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <h2 className="flex items-center gap-2 text-xl font-bold text-gray-900">
            <CreditCard className="h-5 w-5 text-indigo-500" />
            {t("id_cards.title", "ID Cards")}
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleBatchGenerate}
              disabled={batchGen.isPending}
              className="flex items-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
            >
              {batchGen.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <QrCode className="h-4 w-4" />
              )}
              {t("id_cards.batch_generate", "Batch Generate")}
            </button>
            <button
              type="button"
              onClick={openCreate}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              {t("id_cards.generate_card", "Generate Card")}
            </button>
          </div>
        </div>

        <div className="mb-6 flex shrink-0 flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder={t(
                "id_cards.search_placeholder",
                "Search by student, card number, or class",
              )}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 pe-4 ps-10 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <select
            value={filterStatus}
            onChange={(event) =>
              setFilterStatus(event.target.value as AdminIdCardStatus | "")
            }
            className="rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm"
          >
            <option value="">{t("common.all_status", "All Status")}</option>
            {adminIdCardStatuses.map((status) => (
              <option key={status} value={status}>
                {statusLabel(status)}
              </option>
            ))}
          </select>
        </div>

        <div className="min-h-0 flex-1 overflow-auto rounded-2xl border border-gray-100 bg-white shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
          {isLoading ? (
            <div className="flex justify-center py-20">
              <Loader2
                className="h-8 w-8 animate-spin text-indigo-500"
                aria-label={t("common.loading", "Loading")}
              />
            </div>
          ) : (
            <table className="w-full text-start">
              <thead className="sticky top-0 bg-gray-50/80">
                <tr>
                  <th className="border-b px-6 py-3 text-start text-xs font-semibold uppercase text-gray-500">
                    {t("id_cards.student", "Student")}
                  </th>
                  <th className="border-b px-6 py-3 text-start text-xs font-semibold uppercase text-gray-500">
                    {t("id_cards.card_number", "Card Number")}
                  </th>
                  <th className="border-b px-6 py-3 text-start text-xs font-semibold uppercase text-gray-500">
                    {t("id_cards.class", "Class")}
                  </th>
                  <th className="border-b px-6 py-3 text-start text-xs font-semibold uppercase text-gray-500">
                    {t("id_cards.issue_date", "Issue Date")}
                  </th>
                  <th className="border-b px-6 py-3 text-start text-xs font-semibold uppercase text-gray-500">
                    {t("id_cards.expiry", "Expiry")}
                  </th>
                  <th className="border-b px-6 py-3 text-start text-xs font-semibold uppercase text-gray-500">
                    {t("common.status", "Status")}
                  </th>
                  <th className="border-b px-6 py-3 text-end text-xs font-semibold uppercase text-gray-500">
                    {t("common.actions", "Actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {cards.map((card) => (
                  <tr key={card.id} className="hover:bg-gray-50/50">
                    <td className="px-6 py-3">
                      <div className="flex items-center gap-3">
                        {card.photo_url ? (
                          <img
                            src={card.photo_url}
                            alt=""
                            className="h-8 w-8 rounded-full object-cover"
                          />
                        ) : (
                          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-xs font-bold text-indigo-600">
                            {card.student_name.charAt(0)}
                          </div>
                        )}
                        <span className="text-sm font-medium text-gray-900">
                          {card.student_name}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-3 font-mono text-sm text-gray-600">
                      {card.card_number}
                    </td>
                    <td className="px-6 py-3 text-sm text-gray-600">
                      {card.class_name || t("common.not_available", "-")}
                    </td>
                    <td className="px-6 py-3 text-sm text-gray-600">
                      {card.issue_date}
                    </td>
                    <td className="px-6 py-3 text-sm text-gray-600">
                      {card.expiry_date}
                    </td>
                    <td className="px-6 py-3">
                      <span
                        className={`rounded-full border px-2 py-0.5 text-xs font-medium ${statusBadge[card.status]}`}
                      >
                        {statusLabel(card.status)}
                      </span>
                    </td>
                    <td className="px-6 py-3 text-end">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(card)}
                          className="rounded-lg p-1.5 hover:bg-gray-100"
                          aria-label={t("common.edit", "Edit")}
                        >
                          <Edit2 className="h-4 w-4 text-gray-500" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(card.id)}
                          className="rounded-lg p-1.5 hover:bg-red-50"
                          aria-label={t("common.delete", "Delete")}
                        >
                          <Trash2 className="h-4 w-4 text-red-500" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {cards.length === 0 && (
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
                )}
              </tbody>
            </table>
          )}
        </div>

        {showModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-4 backdrop-blur-sm">
            <form
              onSubmit={handleSubmit(onSubmit)}
              className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-2xl bg-white shadow-xl"
            >
              <div className="flex items-center justify-between border-b p-5">
                <h3 className="text-lg font-bold">
                  {editing
                    ? t("id_cards.edit_card", "Edit ID Card")
                    : t("id_cards.generate_card", "Generate Card")}
                </h3>
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-lg p-1 hover:bg-gray-100"
                  aria-label={t("common.close", "Close")}
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="space-y-4 p-5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-gray-600">
                    {t("id_cards.student", "Student")} *
                  </label>
                  <select
                    {...register("student_id")}
                    disabled={!!editing || studentsLoading || studentsError}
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
                    <p className="mt-1 text-xs text-red-500">
                      {errors.student_id.message}
                    </p>
                  ) : null}
                  {studentsError ? (
                    <p className="mt-1 text-xs text-red-500">
                      {t("id_cards.students_load_failed", "Failed to load students.")}
                    </p>
                  ) : null}
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-600">
                      {t("id_cards.class", "Class")}
                    </label>
                    <input
                      {...register("class_name")}
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-600">
                      {t("id_cards.photo_url", "Photo URL")}
                    </label>
                    <input
                      {...register("photo_url")}
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-600">
                      {t("id_cards.issue_date", "Issue Date")}
                    </label>
                    <input
                      {...register("issue_date")}
                      type="date"
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-600">
                      {t("id_cards.expiry", "Expiry")}
                    </label>
                    <input
                      {...register("expiry_date")}
                      type="date"
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                {editing ? (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-gray-600">
                      {t("common.status", "Status")}
                    </label>
                    <select
                      {...register("status")}
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm"
                    >
                      {adminIdCardStatuses.map((status) => (
                        <option key={status} value={status}>
                          {statusLabel(status)}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : null}
              </div>
              <div className="flex justify-end gap-3 border-t p-5">
                <button
                  type="button"
                  onClick={closeModal}
                  className="rounded-xl px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
                >
                  {t("common.cancel", "Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={
                    create.isPending ||
                    update.isPending ||
                    studentsLoading ||
                    studentsError
                  }
                  className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 hover:bg-indigo-700 disabled:opacity-50"
                >
                  {(create.isPending || update.isPending) && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {editing
                    ? t("common.save", "Save")
                    : t("id_cards.generate", "Generate")}
                </button>
              </div>
            </form>
          </div>
        )}

        <ConfirmModal
          isOpen={!!deleteTarget}
          title={t("id_cards.delete_title", "Delete ID card")}
          message={t(
            "id_cards.delete_message",
            "This ID card will be permanently removed.",
          )}
          loading={remove.isPending}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteTarget(null)}
        />
      </div>
    </motion.div>
  );
}
