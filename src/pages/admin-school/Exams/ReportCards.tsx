import {
  Download,
  Edit2,
  FileText,
  Loader2,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  adminReportCardStatuses,
  type AdminReportCardStatus,
} from "../../../../shared/admin-exams";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import { useStudents } from "../../../hooks/admin-school/useStudents";
import { StudentSelector } from "../StudentPortal/StudentSelector";
import {
  useCreateReportCard,
  useDeleteReportCard,
  useDownloadReportCardPdf,
  useGenerateReportCards,
  useReportCards,
  useUpdateReportCard,
  type CreateReportCardPayload,
  type ReportCard,
} from "../../../hooks/admin-school/useReportCards";

type ReportCardFormState = {
  student_id: string;
  term: string;
  academic_year: string;
  gpa: string;
  total_marks: string;
  percentage: string;
  rank: string;
  attendance_percentage: string;
  status: AdminReportCardStatus;
  remarks: string;
};

const terms = ["Term 1", "Term 2", "Term 3", "Final"] as const;

const statusColors: Record<AdminReportCardStatus, string> = {
  draft: "bg-gray-50 text-gray-700 border-gray-200",
  published: "bg-emerald-50 text-emerald-700 border-emerald-100",
  archived: "bg-slate-50 text-slate-700 border-slate-200",
};

function defaultAcademicYear() {
  const now = new Date();
  const year = now.getFullYear();
  const startYear = now.getMonth() >= 6 ? year : year - 1;
  return `${startYear}-${startYear + 1}`;
}

function emptyForm(): ReportCardFormState {
  return {
    student_id: "",
    term: "Term 1",
    academic_year: defaultAcademicYear(),
    gpa: "",
    total_marks: "",
    percentage: "",
    rank: "",
    attendance_percentage: "",
    status: "draft",
    remarks: "",
  };
}

function formFromCard(card: ReportCard | null): ReportCardFormState {
  if (!card) return emptyForm();
  return {
    student_id: card.student_id,
    term: card.term,
    academic_year: card.academic_year,
    gpa: card.gpa === null ? "" : String(card.gpa),
    total_marks: card.total_marks === null ? "" : String(card.total_marks),
    percentage: card.percentage === null ? "" : String(card.percentage),
    rank: card.rank === null ? "" : String(card.rank),
    attendance_percentage:
      card.attendance_percentage === null
        ? ""
        : String(card.attendance_percentage),
    status: card.status,
    remarks: card.teacher_remarks ?? "",
  };
}

function optionalNumber(value: string): number | undefined {
  if (!value.trim()) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function buildReportCardPayload(
  form: ReportCardFormState,
  includeEmptyRemarks: boolean,
): CreateReportCardPayload {
  const remarks = form.remarks.trim();
  return {
    student_id: form.student_id,
    term: form.term.trim(),
    academic_year: form.academic_year.trim(),
    ...(optionalNumber(form.gpa) !== undefined
      ? { gpa: optionalNumber(form.gpa) }
      : {}),
    ...(optionalNumber(form.total_marks) !== undefined
      ? { total_marks: optionalNumber(form.total_marks) }
      : {}),
    ...(optionalNumber(form.percentage) !== undefined
      ? { percentage: optionalNumber(form.percentage) }
      : {}),
    ...(optionalNumber(form.rank) !== undefined
      ? { rank: optionalNumber(form.rank) }
      : {}),
    ...(optionalNumber(form.attendance_percentage) !== undefined
      ? { attendance_percentage: optionalNumber(form.attendance_percentage) }
      : {}),
    status: form.status,
    ...(remarks || includeEmptyRemarks ? { remarks } : {}),
  };
}

export default function ReportCards() {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [filterTerm, setFilterTerm] = useState<"all" | (typeof terms)[number]>(
    "all",
  );
  const { data: cards, isLoading, isError } = useReportCards(
    filterTerm === "all" ? undefined : { term: filterTerm },
  );
  const {
    data: students,
    isLoading: studentsLoading,
    isError: studentsError,
    refetch: refetchStudents,
  } = useStudents();
  const createCard = useCreateReportCard();
  const updateCard = useUpdateReportCard();
  const deleteCard = useDeleteReportCard();
  const generateCards = useGenerateReportCards();
  const downloadReportCardPdf = useDownloadReportCardPdf();
  const [showModal, setShowModal] = useState(false);
  const [editingCard, setEditingCard] = useState<ReportCard | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ReportCard | null>(null);
  const [form, setForm] = useState<ReportCardFormState>(() => emptyForm());
  const [showGenerate, setShowGenerate] = useState(false);
  const [generateTerm, setGenerateTerm] = useState<(typeof terms)[number]>(
    "Term 1",
  );
  const [generateYear, setGenerateYear] = useState(defaultAcademicYear);
  const downloadingId = downloadReportCardPdf.isPending
    ? downloadReportCardPdf.variables?.id
    : null;

  useEffect(() => {
    setForm(formFromCard(editingCard));
  }, [editingCard]);

  const filtered = (cards ?? []).filter((card) => {
    const query = search.trim().toLowerCase();
    if (!query) return true;
    return (
      (card.student_name ?? "").toLowerCase().includes(query) ||
      card.student_id.toLowerCase().includes(query)
    );
  });

  const isSaving = createCard.isPending || updateCard.isPending;

  const openCreate = () => {
    setEditingCard(null);
    setForm(emptyForm());
    setShowModal(true);
  };

  const openEdit = (card: ReportCard) => {
    setEditingCard(card);
    setForm(formFromCard(card));
    setShowModal(true);
  };

  const closeModal = () => {
    if (isSaving) return;
    setShowModal(false);
    setEditingCard(null);
    setForm(emptyForm());
  };

  const closeDeleteModal = () => {
    if (deleteCard.isPending) return;
    setDeleteTarget(null);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form.student_id) {
      toast.error(t("student_portal.select_student_required", "Select a student"));
      return;
    }
    if (!form.term.trim() || !form.academic_year.trim()) {
      toast.error(
        t("exams.report_card_required", "Term and academic year are required"),
      );
      return;
    }

    const payload = buildReportCardPayload(form, Boolean(editingCard));
    try {
      if (editingCard) {
        await updateCard.mutateAsync({ id: editingCard.id, ...payload });
        toast.success(
          t("exams.report_card_updated", "Report card updated"),
        );
      } else {
        await createCard.mutateAsync(payload);
        toast.success(
          t("exams.report_card_created", "Report card created"),
        );
      }
      closeModal();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("exams.report_card_save_failed", "Failed to save report card"),
      );
    }
  };

  const handleGenerate = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      const result = await generateCards.mutateAsync({
        term: generateTerm,
        academic_year: generateYear.trim(),
      });
      toast.success(
        t("exams.report_cards_generated", {
          count: result.generated_count,
          defaultValue: `Generated ${result.generated_count} report cards`,
        }),
      );
      setShowGenerate(false);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t(
              "exams.report_cards_generate_failed",
              "Failed to generate report cards",
            ),
      );
    }
  };

  const confirmDeleteReportCard = async () => {
    if (!deleteTarget) return;
    try {
      await deleteCard.mutateAsync(deleteTarget.id);
      toast.success(t("common.deleted", "Deleted"));
      setDeleteTarget(null);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("exams.report_card_delete_failed", "Failed to delete"),
      );
    }
  };

  const handleDownloadPdf = async (card: ReportCard) => {
    try {
      await downloadReportCardPdf.mutateAsync({
        id: card.id,
        student_id: card.student_id,
        student_name: card.student_name,
        term: card.term,
      });
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("exams.pdf_download_failed", "Failed to download PDF"),
      );
    }
  };

  if (isLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 p-4 md:p-6"
    >
      <div className="flex items-center justify-between mb-6 shrink-0">
        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <FileText className="w-5 h-5 text-indigo-500" />{" "}
          {t("exams.report_cards", "Report Cards")}
        </h2>
        <div className="flex gap-2">
          <button
            onClick={() => setShowGenerate(true)}
            className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-emerald-700 flex items-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" />{" "}
            {t("exams.bulk_generate", "Bulk Generate")}
          </button>
          <button
            onClick={openCreate}
            className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer"
          >
            <Plus className="w-4 h-4" />{" "}
            {t("exams.new_report_card", "New Report Card")}
          </button>
        </div>
      </div>

      <div className="flex gap-3 mb-6 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            placeholder={t("exams.search_by_student", "Search by student...")}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          value={filterTerm}
          onChange={(event) =>
            setFilterTerm(event.target.value as "all" | (typeof terms)[number])
          }
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
        >
          <option value="all">{t("exams.all_terms", "All Terms")}</option>
          {terms.map((term) => (
            <option key={term} value={term}>
              {term}
            </option>
          ))}
        </select>
      </div>

      <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
        <table className="w-full text-start">
          <thead className="bg-gray-50/50 sticky top-0">
            <tr>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("common.student", "Student")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("exams.term", "Term")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("exams.year", "Year")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("exams.gpa", "GPA")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                %
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("exams.rank", "Rank")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b">
                {t("common.status", "Status")}
              </th>
              <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b text-end">
                {t("common.actions", "Actions")}
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {filtered.map((card) => (
              <tr key={card.id} className="hover:bg-gray-50/50 group">
                <td className="py-3 px-6 text-sm font-medium text-gray-900">
                  <div>{card.student_name ?? card.student_id}</div>
                  {card.student_grade && (
                    <div className="text-xs text-gray-400">
                      {card.student_grade}
                    </div>
                  )}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600">
                  {card.term}
                </td>
                <td className="py-3 px-6 text-sm text-gray-600">
                  {card.academic_year}
                </td>
                <td className="py-3 px-6 text-sm font-semibold">
                  {card.gpa ?? "-"}
                </td>
                <td className="py-3 px-6 text-sm font-semibold">
                  {card.percentage !== null ? `${card.percentage}%` : "-"}
                </td>
                <td className="py-3 px-6 text-sm">{card.rank ?? "-"}</td>
                <td className="py-3 px-6">
                  <span
                    className={`px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${statusColors[card.status]}`}
                  >
                    {card.status}
                  </span>
                </td>
                <td className="py-3 px-6 text-end">
                  <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => handleDownloadPdf(card)}
                      disabled={downloadingId === card.id}
                      title={t("exams.download_pdf", "Download PDF")}
                      className="p-1.5 hover:bg-emerald-50 text-emerald-600 rounded-lg cursor-pointer disabled:opacity-50"
                    >
                      {downloadingId === card.id ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <button
                      onClick={() => openEdit(card)}
                      className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
                      aria-label={t("common.edit", "Edit")}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(card)}
                      disabled={deleteCard.isPending}
                      className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg cursor-pointer disabled:opacity-50"
                      aria-label={t("common.delete", "Delete")}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={8} className="py-12 text-center text-gray-400">
                  {t("exams.no_report_cards", "No report cards found")}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {editingCard
                  ? t("exams.edit_report_card", "Edit Report Card")
                  : t("exams.new_report_card", "New Report Card")}
              </h3>
              <button
                type="button"
                onClick={closeModal}
                disabled={isSaving}
                className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer disabled:opacity-50"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <StudentSelector
                value={form.student_id}
                students={students ?? []}
                isLoading={studentsLoading}
                isError={studentsError}
                label={t("common.student", "Student")}
                inputClassName="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                required
                onChange={(studentId) =>
                  setForm((current) => ({ ...current, student_id: studentId }))
                }
                onRetry={() => void refetchStudents()}
              />

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("exams.term", "Term")} *
                  </label>
                  <select
                    required
                    value={form.term}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        term: event.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    {terms.map((term) => (
                      <option key={term} value={term}>
                        {term}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("exams.academic_year", "Academic Year")} *
                  </label>
                  <input
                    required
                    value={form.academic_year}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        academic_year: event.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("exams.gpa", "GPA")}
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    max={5}
                    value={form.gpa}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        gpa: event.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("exams.total_marks", "Total Marks")}
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={form.total_marks}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        total_marks: event.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("exams.percentage", "Percentage")}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={100}
                    value={form.percentage}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        percentage: event.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("exams.rank", "Rank")}
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.rank}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        rank: event.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("exams.attendance_percentage", "Attendance %")}
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={100}
                    value={form.attendance_percentage}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        attendance_percentage: event.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 mb-1">
                    {t("common.status", "Status")}
                  </label>
                  <select
                    value={form.status}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        status: event.target.value as AdminReportCardStatus,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    {adminReportCardStatuses.map((status) => (
                      <option key={status} value={status}>
                        {status}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("exams.teacher_remarks", "Teacher Remarks")}
                </label>
                <textarea
                  rows={2}
                  value={form.remarks}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      remarks: event.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={closeModal}
                disabled={isSaving}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={isSaving || studentsLoading || studentsError}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingCard ? t("common.update", "Update") : t("common.create", "Create")}
              </button>
            </div>
          </form>
        </div>
      )}

      {showGenerate && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleGenerate}
            className="bg-white rounded-2xl shadow-xl w-full max-w-sm"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {t("exams.bulk_generate", "Bulk Generate")}
              </h3>
              <button
                type="button"
                onClick={() => setShowGenerate(false)}
                disabled={generateCards.isPending}
                className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer disabled:opacity-50"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("exams.term", "Term")} *
                </label>
                <select
                  required
                  value={generateTerm}
                  onChange={(event) =>
                    setGenerateTerm(event.target.value as (typeof terms)[number])
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                >
                  {terms.map((term) => (
                    <option key={term} value={term}>
                      {term}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  {t("exams.academic_year", "Academic Year")} *
                </label>
                <input
                  required
                  value={generateYear}
                  onChange={(event) => setGenerateYear(event.target.value)}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                />
              </div>
              <p className="text-xs text-gray-400">
                {t(
                  "exams.bulk_generate_description",
                  "This will generate report cards for active students who do not already have one for the selected term and year.",
                )}
              </p>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={() => setShowGenerate(false)}
                disabled={generateCards.isPending}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={generateCards.isPending || !generateYear.trim()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer disabled:opacity-50"
              >
                {generateCards.isPending && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}
                {t("common.generate", "Generate")}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={t("exams.report_card_delete_title", "Delete report card")}
        message={t(
          "exams.report_card_delete_message",
          "Delete this report card? This removes it from report cards.",
        )}
        confirmLabel={t(
          "exams.report_card_delete_confirm",
          "Delete report card",
        )}
        loading={deleteCard.isPending}
        onConfirm={() => {
          void confirmDeleteReportCard();
        }}
        onCancel={closeDeleteModal}
      />
    </motion.div>
  );
}
