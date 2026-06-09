import type { TFunction } from "i18next";
import { Download, Edit2, FileText, Loader2, Plus, Search, Trash2, X } from "lucide-react";
import { motion } from "motion/react";
import { type FormEvent, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminReportCardStatus,
  adminReportCardStatuses,
} from "../../../../shared/admin-exams";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  type CreateReportCardPayload,
  type ReportCard,
  useCreateReportCard,
  useDeleteReportCard,
  useDownloadReportCardPdf,
  useGenerateReportCards,
  useReportCards,
  useUpdateReportCard,
} from "../../../hooks/admin-school/useReportCards";
import { useStudents } from "../../../hooks/admin-school/useStudents";
import { StudentSelector } from "../StudentPortal/StudentSelector";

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

type SetReportCardFormField = <Field extends keyof ReportCardFormState>(
  field: Field,
  value: ReportCardFormState[Field],
) => void;

const terms = ["Term 1", "Term 2", "Term 3", "Final"] as const;

type ReportCardTerm = (typeof terms)[number];
type ReportCardFilterTerm = "all" | ReportCardTerm;

const reportCardFieldIds = {
  student: "report-card-student",
  term: "report-card-term",
  academicYear: "report-card-academic-year",
  gpa: "report-card-gpa",
  totalMarks: "report-card-total-marks",
  percentage: "report-card-percentage",
  rank: "report-card-rank",
  attendance: "report-card-attendance",
  status: "report-card-status",
  remarks: "report-card-remarks",
} as const;

const generateFieldIds = {
  term: "report-card-generate-term",
  academicYear: "report-card-generate-academic-year",
} as const;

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
      card.attendance_percentage === null ? "" : String(card.attendance_percentage),
    status: card.status,
    remarks: card.teacher_remarks ?? "",
  };
}

function optionalNumber(value: string): number | undefined {
  if (!value.trim()) return;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function buildReportCardPayload(
  form: ReportCardFormState,
  includeEmptyRemarks: boolean,
): CreateReportCardPayload {
  const remarks = form.remarks.trim();
  const gpa = optionalNumber(form.gpa);
  const totalMarks = optionalNumber(form.total_marks);
  const percentage = optionalNumber(form.percentage);
  const rank = optionalNumber(form.rank);
  const attendancePercentage = optionalNumber(form.attendance_percentage);
  return {
    student_id: form.student_id,
    term: form.term.trim(),
    academic_year: form.academic_year.trim(),
    ...(gpa !== undefined ? { gpa } : {}),
    ...(totalMarks !== undefined ? { total_marks: totalMarks } : {}),
    ...(percentage !== undefined ? { percentage } : {}),
    ...(rank !== undefined ? { rank } : {}),
    ...(attendancePercentage !== undefined ? { attendance_percentage: attendancePercentage } : {}),
    status: form.status,
    ...(remarks || includeEmptyRemarks ? { remarks } : {}),
  };
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function retryQuery(refetch: () => Promise<unknown>) {
  return () => {
    refetch().catch((error: unknown) => {
      toast.error(errorMessage(error, "Failed to retry"));
    });
  };
}

function filterReportCards(cards: ReportCard[] | undefined, search: string): ReportCard[] {
  const query = search.trim().toLowerCase();
  if (!query) return cards ?? [];
  return (cards ?? []).filter((card) => {
    return (
      (card.student_name ?? "").toLowerCase().includes(query) ||
      card.student_id.toLowerCase().includes(query)
    );
  });
}

function useReportCardFormController({
  t,
  createCard,
  updateCard,
}: {
  t: TFunction;
  createCard: ReturnType<typeof useCreateReportCard>;
  updateCard: ReturnType<typeof useUpdateReportCard>;
}) {
  const [showModal, setShowModal] = useState(false);
  const [editingCard, setEditingCard] = useState<ReportCard | null>(null);
  const [form, setForm] = useState<ReportCardFormState>(() => emptyForm());
  const isSaving = createCard.isPending || updateCard.isPending;
  const resetModal = () => {
    setShowModal(false);
    setEditingCard(null);
    setForm(emptyForm());
  };
  const setFormField: SetReportCardFormField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  return {
    showModal,
    editingCard,
    form,
    isSaving,
    setFormField,
    openCreate: () => {
      setEditingCard(null);
      setForm(emptyForm());
      setShowModal(true);
    },
    openEdit: (card: ReportCard) => {
      setEditingCard(card);
      setForm(formFromCard(card));
      setShowModal(true);
    },
    closeModal: () => {
      if (!isSaving) resetModal();
    },
    submitReportCard: async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!validateReportCardForm(form, t)) return;
      const payload = buildReportCardPayload(form, Boolean(editingCard));
      await saveReportCard({ t, editingCard, payload, createCard, updateCard, resetModal });
    },
  };
}

function validateReportCardForm(form: ReportCardFormState, t: TFunction): boolean {
  if (!form.student_id) {
    toast.error(t("student_portal.select_student_required", "Select a student"));
    return false;
  }
  if (!(form.term.trim() && form.academic_year.trim())) {
    toast.error(t("exams.report_card_required", "Term and academic year are required"));
    return false;
  }
  return true;
}

async function saveReportCard({
  t,
  editingCard,
  payload,
  createCard,
  updateCard,
  resetModal,
}: {
  t: TFunction;
  editingCard: ReportCard | null;
  payload: CreateReportCardPayload;
  createCard: ReturnType<typeof useCreateReportCard>;
  updateCard: ReturnType<typeof useUpdateReportCard>;
  resetModal: () => void;
}) {
  try {
    if (editingCard) {
      await updateCard.mutateAsync({ id: editingCard.id, ...payload });
      toast.success(t("exams.report_card_updated", "Report card updated"));
    } else {
      await createCard.mutateAsync(payload);
      toast.success(t("exams.report_card_created", "Report card created"));
    }
    resetModal();
  } catch (error) {
    toast.error(
      errorMessage(error, t("exams.report_card_save_failed", "Failed to save report card")),
    );
  }
}

function useGenerateReportCardsController({
  t,
  generateCards,
}: {
  t: TFunction;
  generateCards: ReturnType<typeof useGenerateReportCards>;
}) {
  const [showGenerate, setShowGenerate] = useState(false);
  const [generateTerm, setGenerateTerm] = useState<ReportCardTerm>("Term 1");
  const [generateYear, setGenerateYear] = useState(defaultAcademicYear);

  return {
    showGenerate,
    generateTerm,
    generateYear,
    isGenerating: generateCards.isPending,
    setGenerateTerm,
    setGenerateYear,
    openGenerate: () => setShowGenerate(true),
    closeGenerate: () => {
      if (!generateCards.isPending) setShowGenerate(false);
    },
    submitGenerate: async (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      await generateReportCards({ t, generateCards, generateTerm, generateYear, setShowGenerate });
    },
  };
}

async function generateReportCards({
  t,
  generateCards,
  generateTerm,
  generateYear,
  setShowGenerate,
}: {
  t: TFunction;
  generateCards: ReturnType<typeof useGenerateReportCards>;
  generateTerm: ReportCardTerm;
  generateYear: string;
  setShowGenerate: (showGenerate: boolean) => void;
}) {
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
      errorMessage(
        error,
        t("exams.report_cards_generate_failed", "Failed to generate report cards"),
      ),
    );
  }
}

function useDeleteReportCardController({
  t,
  deleteCard,
}: {
  t: TFunction;
  deleteCard: ReturnType<typeof useDeleteReportCard>;
}) {
  const [deleteTarget, setDeleteTarget] = useState<ReportCard | null>(null);

  return {
    deleteTarget,
    isDeleting: deleteCard.isPending,
    setDeleteTarget,
    closeDeleteModal: () => {
      if (!deleteCard.isPending) setDeleteTarget(null);
    },
    confirmDeleteReportCard: () => {
      if (!deleteTarget) return;
      deleteCard.mutate(deleteTarget.id, {
        onSuccess: () => {
          toast.success(t("common.deleted", "Deleted"));
          setDeleteTarget(null);
        },
        onError: (error) => {
          toast.error(
            errorMessage(error, t("exams.report_card_delete_failed", "Failed to delete")),
          );
        },
      });
    },
  };
}

function useReportCardsController(t: TFunction) {
  const [search, setSearch] = useState("");
  const [filterTerm, setFilterTerm] = useState<ReportCardFilterTerm>("all");
  const reportCardsQuery = useReportCards(filterTerm === "all" ? undefined : { term: filterTerm });
  const studentsQuery = useStudents();
  const createCard = useCreateReportCard();
  const updateCard = useUpdateReportCard();
  const deleteCard = useDeleteReportCard();
  const generateCards = useGenerateReportCards();
  const downloadReportCardPdf = useDownloadReportCardPdf();
  const form = useReportCardFormController({ t, createCard, updateCard });
  const generation = useGenerateReportCardsController({ t, generateCards });
  const deletion = useDeleteReportCardController({ t, deleteCard });
  const filteredCards = useMemo(
    () => filterReportCards(reportCardsQuery.data, search),
    [reportCardsQuery.data, search],
  );
  const downloadingId = downloadReportCardPdf.isPending
    ? (downloadReportCardPdf.variables?.id ?? null)
    : null;

  return {
    search,
    filterTerm,
    studentsQuery,
    reportCardsQuery,
    filteredCards,
    downloadingId,
    form,
    generation,
    deletion,
    setSearch,
    setFilterTerm,
    downloadPdf: (card: ReportCard) => {
      downloadReportCardPdf.mutate(buildPdfRequest(card), {
        onError: (error) => {
          toast.error(
            errorMessage(error, t("exams.pdf_download_failed", "Failed to download PDF")),
          );
        },
      });
    },
  };
}

function buildPdfRequest(card: ReportCard) {
  return {
    id: card.id,
    student_id: card.student_id,
    student_name: card.student_name,
    term: card.term,
  };
}

type ReportCardsController = ReturnType<typeof useReportCardsController>;
type ReportCardFormController = ReturnType<typeof useReportCardFormController>;
type GenerateReportCardsController = ReturnType<typeof useGenerateReportCardsController>;

export default function ReportCards() {
  const { t } = useTranslation();
  const controller = useReportCardsController(t);

  if (controller.reportCardsQuery.isLoading) return <ReportCardsLoading />;
  if (controller.reportCardsQuery.isError) return <ErrorState />;
  return <ReportCardsView controller={controller} t={t} />;
}

function ReportCardsLoading() {
  return (
    <div className="flex-1 flex items-center justify-center">
      <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
    </div>
  );
}

function ReportCardsView({ controller, t }: { controller: ReportCardsController; t: TFunction }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 p-4 md:p-6"
    >
      <ReportCardsHeader controller={controller} t={t} />
      <ReportCardsFilters controller={controller} t={t} />
      <ReportCardsTable controller={controller} t={t} />
      <ReportCardModal
        controller={controller.form}
        studentsQuery={controller.studentsQuery}
        t={t}
      />
      <GenerateReportCardsModal controller={controller.generation} t={t} />
      <DeleteReportCardModal controller={controller.deletion} t={t} />
    </motion.div>
  );
}

function ReportCardsHeader({ controller, t }: { controller: ReportCardsController; t: TFunction }) {
  return (
    <div className="flex items-center justify-between mb-6 shrink-0">
      <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
        <FileText className="w-5 h-5 text-indigo-500" /> {t("exams.report_cards", "Report Cards")}
      </h2>
      <div className="flex gap-2">
        <button
          type="button"
          onClick={controller.generation.openGenerate}
          className="bg-emerald-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-emerald-700 flex items-center gap-2 cursor-pointer"
        >
          <Download className="w-4 h-4" /> {t("exams.bulk_generate", "Bulk Generate")}
        </button>
        <button
          type="button"
          onClick={controller.form.openCreate}
          className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> {t("exams.new_report_card", "New Report Card")}
        </button>
      </div>
    </div>
  );
}

function ReportCardsFilters({
  controller,
  t,
}: {
  controller: ReportCardsController;
  t: TFunction;
}) {
  return (
    <div className="flex gap-3 mb-6 shrink-0">
      <div className="relative flex-1">
        <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          aria-label={t("exams.search_by_student", "Search by student...")}
          placeholder={t("exams.search_by_student", "Search by student...")}
          value={controller.search}
          onChange={(event) => controller.setSearch(event.target.value)}
          className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>
      <select
        aria-label={t("exams.filter_by_term", "Filter by term")}
        value={controller.filterTerm}
        onChange={(event) => controller.setFilterTerm(event.target.value as ReportCardFilterTerm)}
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
  );
}

function ReportCardsTable({ controller, t }: { controller: ReportCardsController; t: TFunction }) {
  return (
    <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
      <table className="w-full text-start">
        <ReportCardsTableHead t={t} />
        <ReportCardsTableBody controller={controller} t={t} />
      </table>
    </div>
  );
}

function ReportCardsTableHead({ t }: { t: TFunction }) {
  const headings = [
    t("common.student", "Student"),
    t("exams.term", "Term"),
    t("exams.year", "Year"),
    t("exams.gpa", "GPA"),
    "%",
    t("exams.rank", "Rank"),
    t("common.status", "Status"),
  ];
  return (
    <thead className="bg-gray-50/50 sticky top-0">
      <tr>
        {headings.map((heading) => (
          <th
            key={heading}
            className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b"
          >
            {heading}
          </th>
        ))}
        <th className="py-3 px-6 text-xs font-semibold text-gray-500 uppercase border-b text-end">
          {t("common.actions", "Actions")}
        </th>
      </tr>
    </thead>
  );
}

function ReportCardsTableBody({
  controller,
  t,
}: {
  controller: ReportCardsController;
  t: TFunction;
}) {
  return (
    <tbody className="divide-y divide-gray-100">
      {controller.filteredCards.map((card) => (
        <ReportCardRow card={card} controller={controller} key={card.id} t={t} />
      ))}
      {controller.filteredCards.length === 0 ? (
        <tr>
          <td colSpan={8} className="py-12 text-center text-gray-400">
            {t("exams.no_report_cards", "No report cards found")}
          </td>
        </tr>
      ) : null}
    </tbody>
  );
}

function ReportCardRow({
  card,
  controller,
  t,
}: {
  card: ReportCard;
  controller: ReportCardsController;
  t: TFunction;
}) {
  return (
    <tr className="hover:bg-gray-50/50 group">
      <td className="py-3 px-6 text-sm font-medium text-gray-900">
        <div>{card.student_name ?? card.student_id}</div>
        {card.student_grade ? (
          <div className="text-xs text-gray-400">{card.student_grade}</div>
        ) : null}
      </td>
      <td className="py-3 px-6 text-sm text-gray-600">{card.term}</td>
      <td className="py-3 px-6 text-sm text-gray-600">{card.academic_year}</td>
      <td className="py-3 px-6 text-sm font-semibold">{card.gpa ?? "-"}</td>
      <td className="py-3 px-6 text-sm font-semibold">
        {card.percentage !== null ? `${card.percentage}%` : "-"}
      </td>
      <td className="py-3 px-6 text-sm">{card.rank ?? "-"}</td>
      <td className="py-3 px-6">
        <ReportCardStatus status={card.status} />
      </td>
      <td className="py-3 px-6 text-end">
        <ReportCardActions card={card} controller={controller} t={t} />
      </td>
    </tr>
  );
}

function ReportCardStatus({ status }: { status: AdminReportCardStatus }) {
  return (
    <span
      className={`px-2 py-0.5 rounded-full text-xs font-medium border capitalize ${statusColors[status]}`}
    >
      {status}
    </span>
  );
}

function ReportCardActions({
  card,
  controller,
  t,
}: {
  card: ReportCard;
  controller: ReportCardsController;
  t: TFunction;
}) {
  const isDownloading = controller.downloadingId === card.id;
  return (
    <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
      <button
        type="button"
        onClick={() => controller.downloadPdf(card)}
        disabled={isDownloading}
        title={t("exams.download_pdf", "Download PDF")}
        className="p-1.5 hover:bg-emerald-50 text-emerald-600 rounded-lg cursor-pointer disabled:opacity-50"
      >
        {isDownloading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Download className="w-3.5 h-3.5" />
        )}
      </button>
      <button
        type="button"
        onClick={() => controller.form.openEdit(card)}
        className="p-1.5 hover:bg-gray-100 rounded-lg cursor-pointer"
        aria-label={t("common.edit", "Edit")}
      >
        <Edit2 className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => controller.deletion.setDeleteTarget(card)}
        disabled={controller.deletion.isDeleting}
        className="p-1.5 hover:bg-red-50 text-red-500 rounded-lg cursor-pointer disabled:opacity-50"
        aria-label={t("common.delete", "Delete")}
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

function ReportCardModal({
  controller,
  studentsQuery,
  t,
}: {
  controller: ReportCardFormController;
  studentsQuery: ReportCardsController["studentsQuery"];
  t: TFunction;
}) {
  if (!controller.showModal) return null;
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <form
        onSubmit={controller.submitReportCard}
        className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
      >
        <ReportCardModalHeader controller={controller} t={t} />
        <ReportCardModalFields controller={controller} studentsQuery={studentsQuery} t={t} />
        <ReportCardModalFooter controller={controller} studentsQuery={studentsQuery} t={t} />
      </form>
    </div>
  );
}

function ReportCardModalHeader({
  controller,
  t,
}: {
  controller: ReportCardFormController;
  t: TFunction;
}) {
  return (
    <div className="flex items-center justify-between p-5 border-b">
      <h3 className="font-bold text-lg">
        {controller.editingCard
          ? t("exams.edit_report_card", "Edit Report Card")
          : t("exams.new_report_card", "New Report Card")}
      </h3>
      <button
        type="button"
        onClick={controller.closeModal}
        disabled={controller.isSaving}
        className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer disabled:opacity-50"
        aria-label={t("common.close", "Close")}
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}

function ReportCardModalFields({
  controller,
  studentsQuery,
  t,
}: {
  controller: ReportCardFormController;
  studentsQuery: ReportCardsController["studentsQuery"];
  t: TFunction;
}) {
  return (
    <div className="p-5 space-y-4">
      <StudentSelector
        id={reportCardFieldIds.student}
        value={controller.form.student_id}
        students={studentsQuery.data ?? []}
        isLoading={studentsQuery.isLoading}
        isError={studentsQuery.isError}
        label={t("common.student", "Student")}
        inputClassName="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
        required
        onChange={(studentId) => controller.setFormField("student_id", studentId)}
        onRetry={retryQuery(studentsQuery.refetch)}
      />
      <ReportCardTermYearFields controller={controller} t={t} />
      <ReportCardScoreFields controller={controller} t={t} />
      <ReportCardRankStatusFields controller={controller} t={t} />
      <TextareaField
        id={reportCardFieldIds.remarks}
        label={t("exams.teacher_remarks", "Teacher Remarks")}
        value={controller.form.remarks}
        onChange={(value) => controller.setFormField("remarks", value)}
      />
    </div>
  );
}

function ReportCardTermYearFields({
  controller,
  t,
}: {
  controller: ReportCardFormController;
  t: TFunction;
}) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <SelectField
        id={reportCardFieldIds.term}
        label={`${t("exams.term", "Term")} *`}
        options={terms}
        required
        value={controller.form.term}
        onChange={(value) => controller.setFormField("term", value)}
      />
      <InputField
        id={reportCardFieldIds.academicYear}
        label={`${t("exams.academic_year", "Academic Year")} *`}
        required
        value={controller.form.academic_year}
        onChange={(value) => controller.setFormField("academic_year", value)}
      />
    </div>
  );
}

function ReportCardScoreFields({
  controller,
  t,
}: {
  controller: ReportCardFormController;
  t: TFunction;
}) {
  return (
    <div className="grid grid-cols-3 gap-4">
      <InputField
        id={reportCardFieldIds.gpa}
        label={t("exams.gpa", "GPA")}
        max={5}
        min={0}
        step="0.01"
        type="number"
        value={controller.form.gpa}
        onChange={(value) => controller.setFormField("gpa", value)}
      />
      <InputField
        id={reportCardFieldIds.totalMarks}
        label={t("exams.total_marks", "Total Marks")}
        min={0}
        type="number"
        value={controller.form.total_marks}
        onChange={(value) => controller.setFormField("total_marks", value)}
      />
      <InputField
        id={reportCardFieldIds.percentage}
        label={t("exams.percentage", "Percentage")}
        max={100}
        min={0}
        step="0.1"
        type="number"
        value={controller.form.percentage}
        onChange={(value) => controller.setFormField("percentage", value)}
      />
    </div>
  );
}

function ReportCardRankStatusFields({
  controller,
  t,
}: {
  controller: ReportCardFormController;
  t: TFunction;
}) {
  return (
    <div className="grid grid-cols-3 gap-4">
      <InputField
        id={reportCardFieldIds.rank}
        label={t("exams.rank", "Rank")}
        min={1}
        type="number"
        value={controller.form.rank}
        onChange={(value) => controller.setFormField("rank", value)}
      />
      <InputField
        id={reportCardFieldIds.attendance}
        label={t("exams.attendance_percentage", "Attendance %")}
        max={100}
        min={0}
        step="0.1"
        type="number"
        value={controller.form.attendance_percentage}
        onChange={(value) => controller.setFormField("attendance_percentage", value)}
      />
      <SelectField
        id={reportCardFieldIds.status}
        label={t("common.status", "Status")}
        options={adminReportCardStatuses}
        value={controller.form.status}
        onChange={(value) => controller.setFormField("status", value)}
      />
    </div>
  );
}

function ReportCardModalFooter({
  controller,
  studentsQuery,
  t,
}: {
  controller: ReportCardFormController;
  studentsQuery: ReportCardsController["studentsQuery"];
  t: TFunction;
}) {
  return (
    <div className="flex justify-end gap-3 p-5 border-t">
      <button
        type="button"
        onClick={controller.closeModal}
        disabled={controller.isSaving}
        className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer disabled:opacity-50"
      >
        {t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={controller.isSaving || studentsQuery.isLoading || studentsQuery.isError}
        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:opacity-50"
      >
        {controller.isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
        {controller.editingCard ? t("common.update", "Update") : t("common.create", "Create")}
      </button>
    </div>
  );
}

function InputField({
  id,
  label,
  value,
  onChange,
  type = "text",
  required,
  min,
  max,
  step,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "text" | "number";
  required?: boolean;
  min?: number;
  max?: number;
  step?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-gray-600 mb-1">
        {label}
      </label>
      <input
        id={id}
        type={type}
        required={required}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
      />
    </div>
  );
}

function SelectField<Value extends string>({
  id,
  label,
  value,
  options,
  onChange,
  required,
}: {
  id: string;
  label: string;
  value: Value;
  options: readonly Value[];
  onChange: (value: Value) => void;
  required?: boolean;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-gray-600 mb-1">
        {label}
      </label>
      <select
        id={id}
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value as Value)}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </div>
  );
}

function TextareaField({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-gray-600 mb-1">
        {label}
      </label>
      <textarea
        id={id}
        rows={2}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none"
      />
    </div>
  );
}

function GenerateReportCardsModal({
  controller,
  t,
}: {
  controller: GenerateReportCardsController;
  t: TFunction;
}) {
  if (!controller.showGenerate) return null;
  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <form
        onSubmit={controller.submitGenerate}
        className="bg-white rounded-2xl shadow-xl w-full max-w-sm"
      >
        <GenerateReportCardsHeader controller={controller} t={t} />
        <GenerateReportCardsFields controller={controller} t={t} />
        <GenerateReportCardsFooter controller={controller} t={t} />
      </form>
    </div>
  );
}

function GenerateReportCardsHeader({
  controller,
  t,
}: {
  controller: GenerateReportCardsController;
  t: TFunction;
}) {
  return (
    <div className="flex items-center justify-between p-5 border-b">
      <h3 className="font-bold text-lg">{t("exams.bulk_generate", "Bulk Generate")}</h3>
      <button
        type="button"
        onClick={controller.closeGenerate}
        disabled={controller.isGenerating}
        className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer disabled:opacity-50"
        aria-label={t("common.close", "Close")}
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}

function GenerateReportCardsFields({
  controller,
  t,
}: {
  controller: GenerateReportCardsController;
  t: TFunction;
}) {
  return (
    <div className="p-5 space-y-4">
      <SelectField
        id={generateFieldIds.term}
        label={`${t("exams.term", "Term")} *`}
        options={terms}
        required
        value={controller.generateTerm}
        onChange={controller.setGenerateTerm}
      />
      <InputField
        id={generateFieldIds.academicYear}
        label={`${t("exams.academic_year", "Academic Year")} *`}
        required
        value={controller.generateYear}
        onChange={controller.setGenerateYear}
      />
      <p className="text-xs text-gray-400">
        {t(
          "exams.bulk_generate_description",
          "This will generate report cards for active students who do not already have one for the selected term and year.",
        )}
      </p>
    </div>
  );
}

function GenerateReportCardsFooter({
  controller,
  t,
}: {
  controller: GenerateReportCardsController;
  t: TFunction;
}) {
  return (
    <div className="flex justify-end gap-3 p-5 border-t">
      <button
        type="button"
        onClick={controller.closeGenerate}
        disabled={controller.isGenerating}
        className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer disabled:opacity-50"
      >
        {t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={controller.isGenerating || !controller.generateYear.trim()}
        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl cursor-pointer disabled:opacity-50"
      >
        {controller.isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
        {t("common.generate", "Generate")}
      </button>
    </div>
  );
}

function DeleteReportCardModal({
  controller,
  t,
}: {
  controller: ReportCardsController["deletion"];
  t: TFunction;
}) {
  return (
    <ConfirmModal
      isOpen={Boolean(controller.deleteTarget)}
      title={t("exams.report_card_delete_title", "Delete report card")}
      message={t(
        "exams.report_card_delete_message",
        "Delete this report card? This removes it from report cards.",
      )}
      confirmLabel={t("exams.report_card_delete_confirm", "Delete report card")}
      loading={controller.isDeleting}
      onConfirm={controller.confirmDeleteReportCard}
      onCancel={controller.closeDeleteModal}
    />
  );
}
