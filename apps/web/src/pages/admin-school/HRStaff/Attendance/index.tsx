import {
  AlertTriangle,
  CheckCircle,
  Loader2,
  type LucideIcon,
  Pencil,
  Plus,
  Search,
  Trash2,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import {
  type Dispatch,
  type FormEvent,
  type ReactNode,
  type SetStateAction,
  useEffect,
  useId,
  useMemo,
  useState,
} from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminAttendanceCreatePayload,
  type AdminAttendanceFilters,
  type AdminAttendanceRecord,
  type AdminAttendanceStatus,
  adminAttendanceStatuses,
} from "../../../../../shared/admin-attendance";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { type SummaryChipItem, SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useAttendance,
  useDeleteAttendance,
  useRecordAttendance,
  useUpdateAttendance,
} from "../../../../hooks/admin-school/useAttendance";
import { useStudentOptions } from "../../../../hooks/admin-school/useStudents";
import { StudentSelector } from "../../StudentPortal/StudentSelector";

type AttTab = "timesheets" | "absences" | "overtime";

interface AttendanceFormState {
  studentId: string;
  date: string;
  status: AdminAttendanceStatus;
  notes: string;
}

interface AttendanceStats {
  total: number;
  present: number;
  absent: number;
  late: number;
}

interface AttendanceController {
  activeTab: AttTab;
  setActiveTab: (tab: AttTab) => void;
  search: string;
  setSearch: (value: string) => void;
  filtered: AdminAttendanceRecord[];
  stats: AttendanceStats;
  isLoading: boolean;
  allAttendanceLoading: boolean;
  allAttendance: AdminAttendanceRecord[] | undefined;
  hasError: boolean;
  retryAttendance: () => void;
  students: ReturnType<typeof useStudentOptions>["data"];
  isStudentsLoading: boolean;
  isStudentsError: boolean;
  retryStudents: () => void;
  formOpen: boolean;
  form: AttendanceFormState;
  fieldIds: AttendanceFieldIds;
  editTarget: AdminAttendanceRecord | null;
  openCreateForm: () => void;
  openEditForm: (record: AdminAttendanceRecord) => void;
  closeForm: () => void;
  setFormField: SetAttendanceFormField;
  submitForm: (event: FormEvent) => void;
  isSaving: boolean;
  deleteTarget: string | null;
  setDeleteTarget: (id: string | null) => void;
  deleteLoading: boolean;
  confirmDelete: () => void;
}

interface AttendanceFieldIds {
  date: string;
  status: string;
  notes: string;
}

type SetAttendanceFormField = <K extends keyof AttendanceFormState>(
  field: K,
  value: AttendanceFormState[K],
) => void;

type AttendancePayloadResult =
  | { status: "success"; payload: AdminAttendanceCreatePayload }
  | { status: "error"; message: string };

interface AttendanceSummaryChipOptions {
  key: string;
  label: string;
  value: number;
  icon: LucideIcon;
  color: keyof typeof SUMMARY_COLORS;
}

const STATUS_OPTIONS: AdminAttendanceStatus[] = [...adminAttendanceStatuses];
const ATTENDANCE_TABS: AttTab[] = ["timesheets", "absences", "overtime"];

const STATUS_STYLE: Record<AdminAttendanceStatus, string> = {
  present: "bg-emerald-50 text-emerald-700 border-emerald-100",
  absent: "bg-rose-50 text-rose-700 border-rose-100",
  late: "bg-amber-50 text-amber-700 border-amber-100",
  excused: "bg-blue-50 text-blue-700 border-blue-100",
};

function isAdminAttendanceStatus(value: string): value is AdminAttendanceStatus {
  return adminAttendanceStatuses.some((status) => status === value);
}

export default function Attendance() {
  const controller = useAttendanceController();
  const { t } = useTranslation();

  if (controller.hasError) {
    return (
      <ErrorState
        message={t("attendance.load_error", {
          defaultValue: "Failed to load attendance records.",
        })}
        onRetry={controller.retryAttendance}
      />
    );
  }

  return <AttendanceView controller={controller} />;
}

function useAttendanceController(): AttendanceController {
  const { t } = useTranslation();
  const data = useAttendanceData();
  const formState = useAttendanceFormState();
  const fieldIds = useAttendanceFieldIds();
  const stats = useAttendanceStats(data.allAttendance);
  const filtered = useFilteredAttendance(data.attendance, data.search);
  const isSaving = data.recordAttendance.isPending || data.updateAttendance.isPending;
  const dataWithTranslations = { ...data, t };

  return {
    ...data,
    ...formState,
    filtered,
    stats,
    fieldIds,
    formOpen: formState.showCreate || formState.editTarget !== null,
    isSaving,
    submitForm: (event) => submitAttendanceForm(event, dataWithTranslations, formState, isSaving),
    confirmDelete: () => confirmDeleteAttendance(dataWithTranslations),
  };
}

function useAttendanceData() {
  const [activeTab, setActiveTab] = useState<AttTab>("timesheets");
  const [search, setSearch] = useState("");
  const activeAttendanceFilters = useMemo<AdminAttendanceFilters | undefined>(
    () => attendanceFiltersForTab(activeTab),
    [activeTab],
  );
  const allQuery = useAttendance();
  const { data: attendance, isLoading, isError, refetch } = useAttendance(activeAttendanceFilters);
  const {
    data: students = [],
    isLoading: isStudentsLoading,
    isError: isStudentsError,
    refetch: refetchStudents,
  } = useStudentOptions();
  const recordAttendance = useRecordAttendance();
  const updateAttendance = useUpdateAttendance();
  const deleteAttendance = useDeleteAttendance();
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  return {
    activeTab,
    setActiveTab,
    search,
    setSearch,
    attendance,
    allAttendance: allQuery.data,
    isLoading,
    allAttendanceLoading: allQuery.isLoading,
    hasError: isError || allQuery.isError,
    retryAttendance: () => {
      refetch();
      allQuery.refetch();
    },
    students,
    isStudentsLoading,
    isStudentsError,
    retryStudents: () => {
      refetchStudents();
    },
    recordAttendance,
    updateAttendance,
    deleteAttendance,
    deleteTarget,
    setDeleteTarget,
    deleteLoading: deleteAttendance.isPending,
  };
}

function attendanceFiltersForTab(activeTab: AttTab): AdminAttendanceFilters | undefined {
  if (activeTab === "absences") return { status: "absent" };
  if (activeTab === "overtime") return { status: "late" };
  return;
}

function useAttendanceFormState() {
  const [showCreate, setShowCreate] = useState(false);
  const [editTarget, setEditTarget] = useState<AdminAttendanceRecord | null>(null);
  const [form, setForm] = useState<AttendanceFormState>(emptyAttendanceForm);

  useEffect(() => {
    if (showCreate) setForm(emptyAttendanceForm());
  }, [showCreate]);

  useEffect(() => {
    if (editTarget) setForm(formFromAttendanceRecord(editTarget));
  }, [editTarget]);

  const closeForm = () => {
    setShowCreate(false);
    setEditTarget(null);
  };

  return {
    showCreate,
    editTarget,
    form,
    setFormField: fieldSetter(setForm),
    openCreateForm: () => {
      setEditTarget(null);
      setShowCreate(true);
    },
    openEditForm: (record: AdminAttendanceRecord) => {
      setShowCreate(false);
      setEditTarget(record);
    },
    closeForm,
  };
}

function useAttendanceFieldIds(): AttendanceFieldIds {
  const uid = useId();

  return {
    date: `${uid}-date`,
    status: `${uid}-status`,
    notes: `${uid}-notes`,
  };
}

function emptyAttendanceForm(): AttendanceFormState {
  return {
    studentId: "",
    date: "",
    status: "present",
    notes: "",
  };
}

function formFromAttendanceRecord(record: AdminAttendanceRecord): AttendanceFormState {
  return {
    studentId: record.student_id,
    date: record.date.slice(0, 10),
    status: record.status,
    notes: record.notes ?? "",
  };
}

function fieldSetter(
  setForm: Dispatch<SetStateAction<AttendanceFormState>>,
): SetAttendanceFormField {
  return (field, value) => setForm((current) => ({ ...current, [field]: value }));
}

function useFilteredAttendance(attendance: AdminAttendanceRecord[] | undefined, search: string) {
  return useMemo(() => {
    if (!attendance) return [];
    const query = search.trim().toLowerCase();
    if (!query) return attendance;
    return attendance.filter((record) => attendanceRecordMatches(record, query));
  }, [attendance, search]);
}

function attendanceRecordMatches(record: AdminAttendanceRecord, query: string): boolean {
  return Boolean(
    record.student_name?.toLowerCase().includes(query) ||
      record.date.includes(query) ||
      record.notes?.toLowerCase().includes(query),
  );
}

function useAttendanceStats(allAttendance: AdminAttendanceRecord[] | undefined): AttendanceStats {
  return useMemo(
    () => ({
      total: allAttendance?.length ?? 0,
      present: allAttendance?.filter((record) => record.status === "present").length ?? 0,
      absent: allAttendance?.filter((record) => record.status === "absent").length ?? 0,
      late: allAttendance?.filter((record) => record.status === "late").length ?? 0,
    }),
    [allAttendance],
  );
}

function AttendanceView({ controller }: { controller: AttendanceController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-3 md:gap-4"
    >
      <AttendanceSummary stats={controller.stats} />
      <AttendanceContent controller={controller} />
      <AttendanceFormModal controller={controller} />
      <AttendanceDeleteModal controller={controller} />
    </motion.div>
  );
}

function AttendanceSummary({ stats }: { stats: AttendanceStats }) {
  const summaryItems = useAttendanceSummaryItems(stats);

  return <SummaryChipStrip items={summaryItems} />;
}

function useAttendanceSummaryItems(stats: AttendanceStats): SummaryChipItem[] {
  const { t } = useTranslation();

  return [
    summaryChip({
      key: "total",
      label: t("common.total"),
      value: stats.total,
      icon: Users,
      color: "indigo",
    }),
    summaryChip({
      key: "present",
      label: t("attendance.present"),
      value: stats.present,
      icon: CheckCircle,
      color: "emerald",
    }),
    summaryChip({
      key: "absent",
      label: t("attendance.absent"),
      value: stats.absent,
      icon: XCircle,
      color: "rose",
    }),
    summaryChip({
      key: "late",
      label: t("attendance.late"),
      value: stats.late,
      icon: AlertTriangle,
      color: "amber",
    }),
  ];
}

function summaryChip(options: AttendanceSummaryChipOptions): SummaryChipItem {
  const colors = SUMMARY_COLORS[options.color];

  return {
    key: options.key,
    label: options.label,
    value: options.value,
    icon: options.icon,
    iconClassName: colors.icon,
    iconContainerClassName: colors.iconContainer,
    surfaceClassName: colors.surface,
  };
}

const SUMMARY_COLORS = {
  indigo: {
    icon: "text-indigo-600",
    iconContainer: "bg-indigo-50",
    surface: "ring-indigo-100",
  },
  emerald: {
    icon: "text-emerald-600",
    iconContainer: "bg-emerald-50",
    surface: "ring-emerald-100",
  },
  rose: {
    icon: "text-rose-600",
    iconContainer: "bg-rose-50",
    surface: "ring-rose-100",
  },
  amber: {
    icon: "text-amber-600",
    iconContainer: "bg-amber-50",
    surface: "ring-amber-100",
  },
} as const;

function AttendanceContent({ controller }: { controller: AttendanceController }) {
  return (
    <div className="flex-1 bg-white rounded-2xl border border-gray-100/80 p-4 md:p-6 xl:p-8 shadow-sm flex flex-col min-h-0 overflow-hidden">
      <AttendanceHeader controller={controller} />
      <AttendanceTabs controller={controller} />
      <AttendanceSearch controller={controller} />
      <AttendanceTableSection controller={controller} />
    </div>
  );
}

function AttendanceHeader({ controller }: { controller: AttendanceController }) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4 shrink-0">
      <div>
        <h1 className="text-xl font-black text-gray-900">{t("subnav.attendance")}</h1>
        <p className="text-sm text-gray-500 mt-0.5">{t("hr.track_attendance")}</p>
      </div>
      <button
        type="button"
        onClick={controller.openCreateForm}
        disabled={controller.isStudentsLoading}
        className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 transition-all flex items-center gap-2 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0"
      >
        <Plus className="w-4 h-4" />
        {t("attendance.mark_attendance")}
      </button>
    </div>
  );
}

function AttendanceTabs({ controller }: { controller: AttendanceController }) {
  const { t } = useTranslation();

  return (
    <div className="flex gap-1.5 mb-4 shrink-0 flex-wrap">
      {ATTENDANCE_TABS.map((tab) => (
        <button
          type="button"
          key={tab}
          onClick={() => controller.setActiveTab(tab)}
          className={`px-4 py-2 rounded-full text-sm font-medium transition-all capitalize ${
            controller.activeTab === tab
              ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
              : "bg-gray-100 text-gray-600 hover:bg-gray-200"
          }`}
        >
          {t(`attendance.${tab}`)}
        </button>
      ))}
    </div>
  );
}

function AttendanceSearch({ controller }: { controller: AttendanceController }) {
  const { t } = useTranslation();

  return (
    <div className="relative mb-4 shrink-0">
      <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
      <input
        type="text"
        value={controller.search}
        onChange={(event) => controller.setSearch(event.target.value)}
        placeholder={t("attendance.search_placeholder")}
        className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
      />
    </div>
  );
}

function AttendanceTableSection({ controller }: { controller: AttendanceController }) {
  const loading =
    controller.isLoading || (controller.allAttendanceLoading && !controller.allAttendance);

  return (
    <div className="flex-1 min-h-0 overflow-auto border border-gray-100/80 rounded-2xl">
      {loading ? <AttendanceLoading /> : <AttendanceTable controller={controller} />}
    </div>
  );
}

function AttendanceLoading() {
  return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
    </div>
  );
}

function AttendanceTable({ controller }: { controller: AttendanceController }) {
  return (
    <table className="w-full text-start border-collapse">
      <AttendanceTableHead />
      <tbody className="divide-y divide-gray-100">
        {controller.filtered.map((record) => (
          <AttendanceTableRow key={record.id} record={record} controller={controller} />
        ))}
        {controller.filtered.length === 0 && <AttendanceEmptyRow />}
      </tbody>
    </table>
  );
}

function AttendanceTableHead() {
  const { t } = useTranslation();

  return (
    <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
      <tr>
        <TableHead>{t("admissions.applicant")}</TableHead>
        <TableHead>{t("credentials.issue_date")}</TableHead>
        <TableHead>{t("credentials.status")}</TableHead>
        <TableHead align="end">{t("common.actions")}</TableHead>
      </tr>
    </thead>
  );
}

function TableHead({ children, align }: { children: ReactNode; align?: "start" | "end" }) {
  return (
    <th
      className={`py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 ${
        align === "end" ? "text-end" : ""
      }`}
    >
      {children}
    </th>
  );
}

function AttendanceTableRow({
  record,
  controller,
}: {
  record: AdminAttendanceRecord;
  controller: AttendanceController;
}) {
  return (
    <tr className="hover:bg-gray-50/50 transition-colors group">
      <td className="py-4 px-6 font-medium text-gray-900">{record.student_name}</td>
      <td className="py-4 px-6 text-sm text-gray-500">
        {new Date(record.date).toLocaleDateString()}
      </td>
      <td className="py-4 px-6">
        <AttendanceStatusBadge status={record.status} />
      </td>
      <td className="py-4 px-6 text-end">
        <AttendanceRowActions record={record} controller={controller} />
      </td>
    </tr>
  );
}

function AttendanceStatusBadge({ status }: { status: AdminAttendanceStatus }) {
  const { t } = useTranslation();
  const Icon = statusIcon(status);

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border capitalize ${STATUS_STYLE[status]}`}
    >
      <Icon className="w-3 h-3" />
      {t(`attendance.status_${status}`)}
    </span>
  );
}

function statusIcon(status: AdminAttendanceStatus): LucideIcon {
  if (status === "present") return CheckCircle;
  if (status === "absent") return XCircle;
  return AlertTriangle;
}

function AttendanceRowActions({
  record,
  controller,
}: {
  record: AdminAttendanceRecord;
  controller: AttendanceController;
}) {
  const { t } = useTranslation();

  return (
    <div className="flex justify-end gap-1">
      <button
        type="button"
        onClick={() => controller.openEditForm(record)}
        disabled={controller.isSaving}
        className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 p-1.5 rounded-lg transition-all disabled:opacity-50"
        aria-label={t("attendance.edit_record", "Edit attendance record")}
      >
        <Pencil className="w-4 h-4" />
      </button>
      <button
        type="button"
        onClick={() => controller.setDeleteTarget(record.id)}
        disabled={controller.deleteLoading}
        className="opacity-0 group-hover:opacity-100 text-gray-400 hover:text-red-600 hover:bg-red-50 p-1.5 rounded-lg transition-all disabled:opacity-50"
        aria-label={t("attendance.delete_record", "Delete attendance record")}
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  );
}

function AttendanceEmptyRow() {
  const { t } = useTranslation();

  return (
    <tr>
      <td colSpan={4} className="py-10 text-center text-gray-500">
        <div className="flex flex-col items-center gap-2">
          <div className="p-3 bg-gray-50 rounded-2xl">
            <Users className="w-8 h-8 text-gray-300" />
          </div>
          <p className="text-sm">{t("hr.no_attendance")}</p>
        </div>
      </td>
    </tr>
  );
}

function AttendanceFormModal({ controller }: { controller: AttendanceController }) {
  const { t } = useTranslation();

  if (!controller.formOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label={t("common.close", "Close")}
        onClick={controller.closeForm}
        className="absolute inset-0 h-full w-full cursor-default bg-black/50 backdrop-blur-sm"
      />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        <AttendanceModalHeader controller={controller} />
        <AttendanceModalForm controller={controller} />
      </div>
    </div>
  );
}

function AttendanceModalHeader({ controller }: { controller: AttendanceController }) {
  const { t } = useTranslation();

  return (
    <div className="flex items-center justify-between p-6 border-b border-gray-100">
      <h2 className="text-lg font-bold text-gray-900">
        {controller.editTarget
          ? t("attendance.edit_attendance", "Edit Attendance Record")
          : t("attendance.mark_attendance")}
      </h2>
      <button
        type="button"
        onClick={controller.closeForm}
        className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
        aria-label={t("common.close", "Close")}
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}

function AttendanceModalForm({ controller }: { controller: AttendanceController }) {
  const { t } = useTranslation();

  return (
    <form onSubmit={controller.submitForm} className="p-6 space-y-4">
      <StudentSelector
        value={controller.form.studentId}
        students={controller.students ?? []}
        isLoading={controller.isStudentsLoading}
        isError={controller.isStudentsError}
        label={t("attendance.student", { defaultValue: "Student" })}
        inputClassName="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
        required
        onChange={(value) => controller.setFormField("studentId", value)}
        onRetry={controller.retryStudents}
      />
      <AttendanceDateStatusFields controller={controller} />
      <AttendanceNotesField controller={controller} />
      <AttendanceFormActions controller={controller} />
    </form>
  );
}

function AttendanceDateStatusFields({ controller }: { controller: AttendanceController }) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-2 gap-3">
      <FormField id={controller.fieldIds.date} label={t("common.date")}>
        <input
          id={controller.fieldIds.date}
          type="date"
          required
          value={controller.form.date}
          onChange={(event) => controller.setFormField("date", event.target.value)}
          className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
        />
      </FormField>
      <AttendanceStatusField controller={controller} />
    </div>
  );
}

function AttendanceStatusField({ controller }: { controller: AttendanceController }) {
  const { t } = useTranslation();

  return (
    <FormField id={controller.fieldIds.status} label={t("credentials.status")}>
      <select
        id={controller.fieldIds.status}
        value={controller.form.status}
        onChange={(event) => {
          if (isAdminAttendanceStatus(event.target.value)) {
            controller.setFormField("status", event.target.value);
          }
        }}
        className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
      >
        {STATUS_OPTIONS.map((status) => (
          <option key={status} value={status}>
            {t(`attendance.status_${status}`)}
          </option>
        ))}
      </select>
    </FormField>
  );
}

function AttendanceNotesField({ controller }: { controller: AttendanceController }) {
  const { t } = useTranslation();

  return (
    <FormField id={controller.fieldIds.notes} label={t("attendance.notes")}>
      <textarea
        id={controller.fieldIds.notes}
        value={controller.form.notes}
        onChange={(event) => controller.setFormField("notes", event.target.value)}
        rows={2}
        placeholder={t("attendance.optional_notes")}
        className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none"
      />
    </FormField>
  );
}

function FormField({ id, label, children }: { id: string; label: ReactNode; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1.5">
        {label}
      </label>
      {children}
    </div>
  );
}

function AttendanceFormActions({ controller }: { controller: AttendanceController }) {
  const { t } = useTranslation();

  return (
    <div className="flex justify-end gap-2 pt-2">
      <button
        type="button"
        onClick={controller.closeForm}
        className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
      >
        {t("common.cancel")}
      </button>
      <button
        type="submit"
        disabled={attendanceSubmitDisabled(controller)}
        className="px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {controller.isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
        {controller.editTarget ? t("common.save", "Save") : t("attendance.save_record")}
      </button>
    </div>
  );
}

function attendanceSubmitDisabled(controller: AttendanceController): boolean {
  return (
    controller.isSaving ||
    controller.isStudentsLoading ||
    controller.isStudentsError ||
    (controller.students ?? []).length === 0 ||
    !controller.form.studentId
  );
}

function AttendanceDeleteModal({ controller }: { controller: AttendanceController }) {
  const { t } = useTranslation();

  return (
    <ConfirmModal
      isOpen={Boolean(controller.deleteTarget)}
      title={t("attendance.delete_record")}
      message={t("attendance.delete_confirm")}
      confirmLabel={t("common.delete")}
      variant="danger"
      loading={controller.deleteLoading}
      onConfirm={controller.confirmDelete}
      onCancel={() => controller.setDeleteTarget(null)}
    />
  );
}

function submitAttendanceForm(
  event: FormEvent,
  data: AttendanceDataState,
  formState: AttendanceFormStateController,
  isSaving: boolean,
) {
  event.preventDefault();
  if (isSaving) return;

  const result = buildAttendancePayload(data, formState);
  if (result.status === "error") {
    toast.error(result.message);
    return;
  }

  if (formState.editTarget) {
    data.updateAttendance.mutate(
      { id: formState.editTarget.id, ...result.payload },
      {
        onSuccess: () => {
          formState.closeForm();
          toast.success(data.t("attendance.record_updated", "Attendance record updated"));
        },
        onError: () =>
          toast.error(data.t("attendance.update_error", "Failed to update attendance record")),
      },
    );
    return;
  }

  data.recordAttendance.mutate(result.payload, {
    onSuccess: () => {
      formState.closeForm();
      toast.success(data.t("attendance.recorded"));
    },
    onError: () => toast.error(data.t("attendance.record_error")),
  });
}

type AttendanceDataState = ReturnType<typeof useAttendanceData> & {
  t: ReturnType<typeof useTranslation>["t"];
};

type AttendanceFormStateController = ReturnType<typeof useAttendanceFormState>;

function buildAttendancePayload(
  data: AttendanceDataState,
  formState: AttendanceFormStateController,
): AttendancePayloadResult {
  const { studentId, date, status, notes } = formState.form;
  const students = data.students ?? [];

  if (data.isStudentsError) {
    return {
      status: "error",
      message: data.t("student_portal.students_load_error", {
        defaultValue: "Failed to load student options.",
      }),
    };
  }
  if (students.length === 0) {
    return {
      status: "error",
      message: data.t("student_portal.no_students_for_selector", {
        defaultValue: "No students are available for selection.",
      }),
    };
  }
  if (!(studentId && date)) {
    return { status: "error", message: data.t("attendance.student_date_required") };
  }

  return {
    status: "success",
    payload: {
      student_id: studentId,
      date,
      status,
      notes: notes || undefined,
    },
  };
}

function confirmDeleteAttendance(data: AttendanceDataState) {
  if (!data.deleteTarget) return;

  data.deleteAttendance.mutate(data.deleteTarget, {
    onSuccess: () => {
      data.setDeleteTarget(null);
      toast.success(data.t("attendance.record_deleted"));
    },
  });
}
