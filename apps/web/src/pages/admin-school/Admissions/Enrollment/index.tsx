import { isAxiosError } from "axios";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle,
  Eye,
  GraduationCap,
  Loader2,
  type LucideIcon,
  Pause,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import {
  type Dispatch,
  type FormEvent,
  type ReactNode,
  type SetStateAction,
  useMemo,
  useState,
} from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { adminEnrollmentStatuses } from "../../../../../shared/admin-enrollment";
import type { AdminStudent } from "../../../../../shared/admin-students";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import { type Course, useCourses } from "../../../../hooks/admin-school/useCourses";
import {
  type CreateEnrollmentPayload,
  type EnrollmentStatus,
  type EnrollmentWithDetails,
  useCreateEnrollment,
  useDeleteEnrollment,
  useEnrollments,
  useUpdateEnrollmentStatus,
} from "../../../../hooks/admin-school/useEnrollments";
import { useStudentOptions } from "../../../../hooks/admin-school/useStudents";

const STATUS_COLORS: Record<EnrollmentStatus, string> = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200",
  completed: "bg-blue-50 text-blue-700 border-blue-200",
  dropped: "bg-rose-50 text-rose-700 border-rose-200",
  suspended: "bg-amber-50 text-amber-700 border-amber-200",
};

const FORM_IDS = {
  student: "enrollment-student",
  course: "enrollment-course",
  date: "enrollment-date",
} as const;

type TranslationFn = ReturnType<typeof useTranslation>["t"];
type EnrollmentTab = "all" | EnrollmentStatus;

const TABS: Array<{ key: EnrollmentTab; icon: LucideIcon }> = [
  { key: "all", icon: Users },
  { key: "active", icon: CheckCircle },
  { key: "completed", icon: BookOpen },
  { key: "dropped", icon: AlertTriangle },
  { key: "suspended", icon: Pause },
];

interface EnrollmentForm {
  student_id: string;
  course_id: string;
  enrollment_date: string;
}

interface EnrollmentUiState {
  activeTab: EnrollmentTab;
  search: string;
  showCreate: boolean;
  form: EnrollmentForm;
  detailItem: EnrollmentWithDetails | null;
  deleteTarget: string | null;
}

const initialUiState: EnrollmentUiState = {
  activeTab: "all",
  search: "",
  showCreate: false,
  form: initialForm(),
  detailItem: null,
  deleteTarget: null,
};

export default function Enrollment() {
  const { t } = useTranslation();
  const controller = useEnrollmentController(t);

  if (controller.isLoading) return <EnrollmentLoadingState />;
  if (controller.isError) {
    return <EnrollmentErrorState t={t} onRetry={controller.handleRetry} />;
  }

  return <EnrollmentShell t={t} controller={controller} />;
}

function initialForm(): EnrollmentForm {
  return {
    student_id: "",
    course_id: "",
    enrollment_date: new Date().toISOString().split("T")[0],
  };
}

function errorMessage(error: Error, fallback: string): string {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message || fallback;
  }
  return fallback;
}

function buildEnrollmentPayload(form: EnrollmentForm): CreateEnrollmentPayload {
  return {
    student_id: form.student_id,
    course_id: form.course_id,
    enrollment_date: form.enrollment_date || undefined,
  };
}

function useEnrollmentController(t: TranslationFn): EnrollmentController {
  const [ui, setUi] = useState<EnrollmentUiState>(initialUiState);
  const statsQuery = useEnrollments();
  const listQuery = useEnrollments({ status: ui.activeTab === "all" ? undefined : ui.activeTab });
  const studentsQuery = useStudentOptions();
  const coursesQuery = useCourses();
  const mutations = useEnrollmentMutations();
  const enrollments = statsQuery.data ?? [];
  const visibleRows = listQuery.data ?? [];
  const students = studentsQuery.data ?? [];
  const courses = coursesQuery.data ?? [];
  const stats = useEnrollmentStats(enrollments);
  const filteredRows = useFilteredEnrollments(visibleRows, ui.search);
  const summaryItems = useEnrollmentSummaryItems(t, stats);
  const optionState = getEnrollmentOptionState(studentsQuery, coursesQuery, students, courses);
  const uiActions = useEnrollmentUiActions(setUi, mutations.createEnrollment.isPending);
  const mutationActions = useEnrollmentMutationActions(t, ui, uiActions, mutations);

  return {
    ui,
    enrollments,
    filteredRows,
    students,
    courses,
    stats,
    summaryItems,
    optionState,
    isLoading: statsQuery.isLoading || listQuery.isLoading,
    isError: statsQuery.isError || listQuery.isError,
    isCreatingEnrollment: mutations.createEnrollment.isPending,
    isUpdatingStatus: mutations.updateStatus.isPending,
    isDeletingEnrollment: mutations.deleteEnrollment.isPending,
    handleRetry: () => {
      statsQuery.refetch();
      listQuery.refetch();
    },
    ...uiActions,
    ...mutationActions,
  };
}

function useEnrollmentMutations() {
  return {
    createEnrollment: useCreateEnrollment(),
    updateStatus: useUpdateEnrollmentStatus(),
    deleteEnrollment: useDeleteEnrollment(),
  };
}

function useEnrollmentStats(enrollments: EnrollmentWithDetails[]) {
  return useMemo(
    () => ({
      total: enrollments.length,
      active: countEnrollmentsByStatus(enrollments, "active"),
      completed: countEnrollmentsByStatus(enrollments, "completed"),
      dropped: countEnrollmentsByStatus(enrollments, "dropped"),
      suspended: countEnrollmentsByStatus(enrollments, "suspended"),
    }),
    [enrollments],
  );
}

function countEnrollmentsByStatus(enrollments: EnrollmentWithDetails[], status: EnrollmentStatus) {
  return enrollments.filter((enrollment) => enrollment.status === status).length;
}

function useFilteredEnrollments(rows: EnrollmentWithDetails[], search: string) {
  return useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return rows;
    return rows.filter((enrollment) => enrollmentMatchesQuery(enrollment, query));
  }, [search, rows]);
}

function enrollmentMatchesQuery(enrollment: EnrollmentWithDetails, query: string) {
  return (
    enrollment.student_name?.toLowerCase().includes(query) ||
    enrollment.course_name?.toLowerCase().includes(query)
  );
}

function useEnrollmentSummaryItems(t: TranslationFn, stats: EnrollmentStats) {
  return useMemo(
    () => [
      summaryItem(
        "enrollments",
        t("admissions.enrollment_summary", "Enrollments"),
        stats.total,
        GraduationCap,
      ),
      summaryItem("active", statusLabel(t, "active"), stats.active, CheckCircle),
      summaryItem("completed", statusLabel(t, "completed"), stats.completed, BookOpen),
      summaryItem("dropped", statusLabel(t, "dropped"), stats.dropped, AlertTriangle),
      summaryItem("suspended", statusLabel(t, "suspended"), stats.suspended, Pause),
    ],
    [t, stats],
  );
}

function summaryItem(key: string, label: string, value: number, icon: LucideIcon) {
  return { key, label, value, icon, ...summaryPalette(key) };
}

function summaryPalette(key: string) {
  if (key === "active") return chipPalette("text-emerald-600", "bg-emerald-50", "ring-emerald-100");
  if (key === "completed") return chipPalette("text-blue-600", "bg-blue-50", "ring-blue-100");
  if (key === "dropped") return chipPalette("text-rose-600", "bg-rose-50", "ring-rose-100");
  if (key === "suspended") return chipPalette("text-amber-600", "bg-amber-50", "ring-amber-100");
  return chipPalette("text-indigo-600", "bg-indigo-50", "ring-indigo-100");
}

function chipPalette(
  iconClassName: string,
  iconContainerClassName: string,
  surfaceClassName: string,
) {
  return { iconClassName, iconContainerClassName, surfaceClassName };
}

function getEnrollmentOptionState(
  studentsQuery: OptionQueryState,
  coursesQuery: OptionQueryState,
  students: AdminStudent[],
  courses: Course[],
) {
  const noStudents = !(studentsQuery.isLoading || studentsQuery.isError) && students.length === 0;
  const noCourses = !(coursesQuery.isLoading || coursesQuery.isError) && courses.length === 0;

  return {
    studentsLoading: studentsQuery.isLoading,
    coursesLoading: coursesQuery.isLoading,
    studentsError: studentsQuery.isError,
    coursesError: coursesQuery.isError,
    noStudents,
    noCourses,
    createDisabled:
      studentsQuery.isLoading ||
      coursesQuery.isLoading ||
      studentsQuery.isError ||
      coursesQuery.isError ||
      noStudents ||
      noCourses,
  };
}

interface OptionQueryState {
  isLoading: boolean;
  isError: boolean;
}

function useEnrollmentUiActions(
  setUi: Dispatch<SetStateAction<EnrollmentUiState>>,
  isCreating: boolean,
) {
  const updateUi = (patch: Partial<EnrollmentUiState>) =>
    setUi((current) => ({ ...current, ...patch }));

  return {
    setActiveTab: (activeTab: EnrollmentTab) => updateUi({ activeTab }),
    setSearch: (search: string) => updateUi({ search }),
    setDetailItem: (detailItem: SetStateAction<EnrollmentWithDetails | null>) =>
      setUi((current) => ({
        ...current,
        detailItem: typeof detailItem === "function" ? detailItem(current.detailItem) : detailItem,
      })),
    setDeleteTarget: (deleteTarget: string | null) => updateUi({ deleteTarget }),
    setForm: (form: SetStateAction<EnrollmentForm>) =>
      setUi((current) => ({
        ...current,
        form: typeof form === "function" ? form(current.form) : form,
      })),
    openCreate: () => updateUi({ form: initialForm(), showCreate: true }),
    closeCreate: (force = false) => {
      if (!force && isCreating) return;
      updateUi({ showCreate: false, form: initialForm() });
    },
  };
}

function useEnrollmentMutationActions(
  t: TranslationFn,
  ui: EnrollmentUiState,
  uiActions: EnrollmentUiActions,
  mutations: EnrollmentMutations,
) {
  return {
    handleCreate: createEnrollmentHandler(t, ui, uiActions, mutations.createEnrollment),
    handleStatusChange: createStatusChangeHandler(t, uiActions, mutations.updateStatus),
    handleDelete: createDeleteHandler(t, ui, uiActions, mutations.deleteEnrollment),
  };
}

function createEnrollmentHandler(
  t: TranslationFn,
  ui: EnrollmentUiState,
  uiActions: EnrollmentUiActions,
  createEnrollment: EnrollmentMutations["createEnrollment"],
) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    createEnrollment.mutate(buildEnrollmentPayload(ui.form), {
      onSuccess: () => {
        uiActions.closeCreate(true);
        toast.success(t("admissions.enrollment_created", "Enrollment created"));
      },
      onError: (error) =>
        toast.error(
          errorMessage(
            error,
            t("admissions.enrollment_create_failed", "Failed to create enrollment"),
          ),
        ),
    });
  };
}

function createStatusChangeHandler(
  t: TranslationFn,
  uiActions: EnrollmentUiActions,
  updateStatus: EnrollmentMutations["updateStatus"],
) {
  return (id: string, status: EnrollmentStatus) => {
    updateStatus.mutate(
      { id, status },
      {
        onSuccess: (updated) => {
          uiActions.setDetailItem((current) => (current?.id === updated.id ? updated : current));
          toast.success(
            t("admissions.enrollment_status_updated", "Enrollment status updated to {{status}}", {
              status: statusLabel(t, status),
            }),
          );
        },
        onError: (error) =>
          toast.error(
            errorMessage(
              error,
              t("admissions.enrollment_status_failed", "Failed to update enrollment status"),
            ),
          ),
      },
    );
  };
}

function createDeleteHandler(
  t: TranslationFn,
  ui: EnrollmentUiState,
  uiActions: EnrollmentUiActions,
  deleteEnrollment: EnrollmentMutations["deleteEnrollment"],
) {
  return () => {
    if (!ui.deleteTarget) return;
    deleteEnrollment.mutate(ui.deleteTarget, {
      onSuccess: (deletedId) => {
        uiActions.setDeleteTarget(null);
        if (ui.detailItem?.id === deletedId) uiActions.setDetailItem(null);
        toast.success(t("admissions.enrollment_deleted", "Enrollment removed"));
      },
      onError: (error) =>
        toast.error(
          errorMessage(
            error,
            t("admissions.enrollment_delete_failed", "Failed to delete enrollment"),
          ),
        ),
    });
  };
}

type EnrollmentStats = ReturnType<typeof useEnrollmentStats>;
type EnrollmentMutations = ReturnType<typeof useEnrollmentMutations>;
type EnrollmentUiActions = ReturnType<typeof useEnrollmentUiActions>;
type EnrollmentMutationActions = ReturnType<typeof useEnrollmentMutationActions>;

interface EnrollmentController extends EnrollmentUiActions, EnrollmentMutationActions {
  ui: EnrollmentUiState;
  enrollments: EnrollmentWithDetails[];
  filteredRows: EnrollmentWithDetails[];
  students: AdminStudent[];
  courses: Course[];
  stats: EnrollmentStats;
  summaryItems: ReturnType<typeof useEnrollmentSummaryItems>;
  optionState: EnrollmentOptionState;
  isLoading: boolean;
  isError: boolean;
  isCreatingEnrollment: boolean;
  isUpdatingStatus: boolean;
  isDeletingEnrollment: boolean;
  handleRetry: () => void;
}

type EnrollmentOptionState = ReturnType<typeof getEnrollmentOptionState>;

function EnrollmentLoadingState() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
    </div>
  );
}

function EnrollmentErrorState({ t, onRetry }: { t: TranslationFn; onRetry: () => void }) {
  return (
    <ErrorState
      message={t("admissions.enrollment_load_failed", "Failed to load enrollments.")}
      onRetry={onRetry}
    />
  );
}

function EnrollmentShell({ t, controller }: EnrollmentControllerProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex min-h-0 flex-1 flex-col gap-4 px-1 sm:px-2 md:gap-6 md:px-4"
    >
      <SummaryChipStrip items={controller.summaryItems.map((item) => ({ ...item }))} />
      <EnrollmentTabs t={t} controller={controller} />
      <EnrollmentCard t={t} controller={controller} />
      <EnrollmentDetailDrawer t={t} controller={controller} />
      <EnrollmentCreateModal t={t} controller={controller} />
      <EnrollmentDeleteConfirm t={t} controller={controller} />
    </motion.div>
  );
}

interface EnrollmentControllerProps {
  t: TranslationFn;
  controller: EnrollmentController;
}

function EnrollmentTabs({ t, controller }: EnrollmentControllerProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {TABS.map((tab) => (
        <EnrollmentTabButton
          key={tab.key}
          t={t}
          tab={tab}
          activeTab={controller.ui.activeTab}
          onSelect={controller.setActiveTab}
        />
      ))}
    </div>
  );
}

function EnrollmentTabButton({ t, tab, activeTab, onSelect }: EnrollmentTabButtonProps) {
  const active = activeTab === tab.key;
  return (
    <button
      type="button"
      onClick={() => onSelect(tab.key)}
      className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-sm font-medium transition-all ${
        active
          ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
          : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
      }`}
    >
      <tab.icon className="h-4 w-4" />
      {tabLabel(t, tab.key)}
    </button>
  );
}

interface EnrollmentTabButtonProps {
  t: TranslationFn;
  tab: (typeof TABS)[number];
  activeTab: EnrollmentTab;
  onSelect: (tab: EnrollmentTab) => void;
}

function EnrollmentCard({ t, controller }: EnrollmentControllerProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white p-4 shadow-sm md:p-6 xl:p-8">
      <EnrollmentHeader t={t} controller={controller} />
      <EnrollmentSearch t={t} controller={controller} />
      <EnrollmentTable t={t} controller={controller} />
    </div>
  );
}

function EnrollmentHeader({ t, controller }: EnrollmentControllerProps) {
  return (
    <div className="mb-5 flex shrink-0 flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div>
        <h2 className="text-xl font-bold text-gray-900">
          {t("admissions.enrollment", "Enrollment")}
        </h2>
        <p className="mt-0.5 text-sm text-gray-500">
          {t(
            "admissions.enrollment_summary_line",
            "{{total}} enrollments / {{active}} active / {{completed}} completed",
            {
              total: controller.stats.total,
              active: controller.stats.active,
              completed: controller.stats.completed,
            },
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={controller.openCreate}
        className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-indigo-700"
      >
        <UserPlus className="h-4 w-4" />
        {t("admissions.new_enrollment", "New Enrollment")}
      </button>
    </div>
  );
}

function EnrollmentSearch({ t, controller }: EnrollmentControllerProps) {
  return (
    <div className="relative mb-4 shrink-0">
      <Search className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
      <input
        type="text"
        aria-label={t("admissions.search_enrollment", "Search by student or course...")}
        placeholder={t("admissions.search_enrollment", "Search by student or course...")}
        value={controller.ui.search}
        onChange={(event) => controller.setSearch(event.target.value)}
        className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 ps-10 pe-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function EnrollmentTable({ t, controller }: EnrollmentControllerProps) {
  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-2xl border border-gray-100">
      <table className="w-full border-collapse text-start">
        <EnrollmentTableHead t={t} />
        <tbody className="divide-y divide-gray-100">
          {controller.filteredRows.length > 0 ? (
            controller.filteredRows.map((enrollment) => (
              <EnrollmentRow
                key={enrollment.id}
                t={t}
                enrollment={enrollment}
                controller={controller}
              />
            ))
          ) : (
            <EmptyEnrollmentRow t={t} />
          )}
        </tbody>
      </table>
    </div>
  );
}

function EnrollmentTableHead({ t }: { t: TranslationFn }) {
  return (
    <thead className="sticky top-0 z-10 bg-gray-50/50 backdrop-blur-sm">
      <tr>
        <TableHeader>{t("common.student", "Student")}</TableHeader>
        <TableHeader className="hidden md:table-cell">{t("common.course", "Course")}</TableHeader>
        <TableHeader>{t("common.status", "Status")}</TableHeader>
        <TableHeader className="hidden lg:table-cell">{t("common.date", "Date")}</TableHeader>
        <TableHeader>{t("common.actions", "Actions")}</TableHeader>
      </tr>
    </thead>
  );
}

function TableHeader({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <th
      className={`border-b border-gray-100 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 ${className}`}
    >
      {children}
    </th>
  );
}

function EnrollmentRow({ t, enrollment, controller }: EnrollmentRowProps) {
  return (
    <tr className="transition-colors hover:bg-gray-50/50">
      <td className="px-4 py-3">
        <EnrollmentIdentity enrollment={enrollment} />
      </td>
      <td className="hidden px-4 py-3 text-sm text-gray-500 md:table-cell">
        {enrollment.course_name || "-"}
      </td>
      <td className="px-4 py-3">
        <StatusBadge t={t} status={enrollment.status} />
      </td>
      <td className="hidden px-4 py-3 text-xs text-gray-400 lg:table-cell">
        {formatDate(enrollment.enrollment_date)}
      </td>
      <td className="px-4 py-3">
        <EnrollmentActions t={t} enrollment={enrollment} controller={controller} />
      </td>
    </tr>
  );
}

interface EnrollmentRowProps {
  t: TranslationFn;
  enrollment: EnrollmentWithDetails;
  controller: EnrollmentController;
}

function EnrollmentIdentity({ enrollment }: { enrollment: EnrollmentWithDetails }) {
  return (
    <div className="flex items-center gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
        <GraduationCap className="h-4 w-4" />
      </div>
      <div className="text-sm font-medium text-gray-900">
        {enrollment.student_name || enrollment.student_id}
      </div>
    </div>
  );
}

function StatusBadge({ t, status }: { t: TranslationFn; status: EnrollmentStatus }) {
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-xs font-medium ${STATUS_COLORS[status]}`}
    >
      {statusLabel(t, status)}
    </span>
  );
}

function EnrollmentActions({ t, enrollment, controller }: EnrollmentRowProps) {
  return (
    <div className="flex gap-1">
      <IconActionButton
        label={t("common.view", "View")}
        icon={Eye}
        onClick={() => controller.setDetailItem(enrollment)}
      />
      <IconActionButton
        label={t("common.delete", "Delete")}
        icon={Trash2}
        onClick={() => controller.setDeleteTarget(enrollment.id)}
        className="hover:bg-red-50"
        iconClassName="text-red-400"
      />
    </div>
  );
}

function IconActionButton({
  label,
  icon: Icon,
  onClick,
  className = "hover:bg-gray-100",
  iconClassName = "text-gray-500",
}: IconActionButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-lg p-1.5 ${className}`}
      aria-label={label}
    >
      <Icon className={`h-4 w-4 ${iconClassName}`} />
    </button>
  );
}

interface IconActionButtonProps {
  label: string;
  icon: LucideIcon;
  onClick: () => void;
  className?: string;
  iconClassName?: string;
}

function EmptyEnrollmentRow({ t }: { t: TranslationFn }) {
  return (
    <tr>
      <td colSpan={5} className="py-12 text-center text-gray-400">
        {t("admissions.no_enrollments_found", "No enrollments found")}
      </td>
    </tr>
  );
}

function EnrollmentDetailDrawer({ t, controller }: EnrollmentControllerProps) {
  const enrollment = controller.ui.detailItem;
  if (!enrollment) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        tabIndex={-1}
        aria-label={t("common.close", "Close")}
        onClick={() => controller.setDetailItem(null)}
        className="absolute inset-0 bg-black/30"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="enrollment-detail-title"
        className="relative z-10 h-full w-full max-w-md overflow-y-auto bg-white shadow-2xl"
      >
        <EnrollmentDetailHeader
          t={t}
          enrollment={enrollment}
          onClose={() => controller.setDetailItem(null)}
        />
        <EnrollmentDetailBody t={t} enrollment={enrollment} controller={controller} />
      </aside>
    </div>
  );
}

function EnrollmentDetailHeader({ t, enrollment, onClose }: DetailHeaderProps) {
  return (
    <div className="border-b bg-linear-to-r from-indigo-600 to-purple-600 p-6 text-white">
      <div className="mb-2 flex items-center justify-between">
        <h2 id="enrollment-detail-title" className="text-lg font-bold">
          {t("admissions.enrollment_details", "Enrollment Details")}
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="rounded-xl p-2 hover:bg-white/10"
          aria-label={t("common.close", "Close")}
        >
          <X className="h-5 w-5" />
        </button>
      </div>
      <div className="text-xl font-bold">{enrollment.student_name || enrollment.student_id}</div>
      <div className="mt-1 text-sm text-white/80">
        {enrollment.course_name || enrollment.course_id}
      </div>
    </div>
  );
}

interface DetailHeaderProps {
  t: TranslationFn;
  enrollment: EnrollmentWithDetails;
  onClose: () => void;
}

function EnrollmentDetailBody({ t, enrollment, controller }: EnrollmentRowProps) {
  return (
    <div className="space-y-5 p-6">
      <div className="grid grid-cols-2 gap-4 text-sm">
        <div>
          <DetailLabel>{t("common.status", "Status")}</DetailLabel>
          <StatusBadge t={t} status={enrollment.status} />
        </div>
        <DetailField
          label={t("common.date", "Date")}
          value={formatDate(enrollment.enrollment_date)}
        />
      </div>
      <StatusChangePanel t={t} enrollment={enrollment} controller={controller} />
    </div>
  );
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <DetailLabel>{label}</DetailLabel>
      <span className="font-medium">{value}</span>
    </div>
  );
}

function DetailLabel({ children }: { children: string }) {
  return <div className="mb-1 block text-xs uppercase text-gray-400">{children}</div>;
}

function StatusChangePanel({ t, enrollment, controller }: EnrollmentRowProps) {
  const statusOptions = adminEnrollmentStatuses.filter((status) => status !== enrollment.status);
  return (
    <div>
      <div className="mb-2 block text-xs uppercase text-gray-400">
        {t("admissions.change_status", "Change Status")}
      </div>
      <div className="flex flex-wrap gap-2">
        {statusOptions.map((status) => (
          <button
            key={status}
            type="button"
            onClick={() => controller.handleStatusChange(enrollment.id, status)}
            disabled={controller.isUpdatingStatus}
            className={`cursor-pointer rounded-lg border px-3 py-1.5 text-xs font-medium capitalize hover:opacity-80 disabled:opacity-50 ${STATUS_COLORS[status]}`}
          >
            {statusLabel(t, status)}
          </button>
        ))}
      </div>
    </div>
  );
}

function EnrollmentCreateModal({ t, controller }: EnrollmentControllerProps) {
  if (!controller.ui.showCreate) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={controller.handleCreate}
        className="w-full max-w-lg rounded-2xl bg-white shadow-xl"
      >
        <CreateModalHeader t={t} controller={controller} />
        <CreateEnrollmentFields t={t} controller={controller} />
        <CreateModalFooter t={t} controller={controller} />
      </form>
    </div>
  );
}

function CreateModalHeader({ t, controller }: EnrollmentControllerProps) {
  return (
    <div className="flex items-center justify-between border-b p-5">
      <h3 className="text-lg font-bold">{t("admissions.new_enrollment", "New Enrollment")}</h3>
      <button
        type="button"
        onClick={() => controller.closeCreate()}
        disabled={controller.isCreatingEnrollment}
        className="rounded-lg p-1 hover:bg-gray-100 disabled:opacity-50"
        aria-label={t("common.close", "Close")}
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function CreateEnrollmentFields({ t, controller }: EnrollmentControllerProps) {
  return (
    <div className="space-y-4 p-5">
      <StudentSelectField t={t} controller={controller} />
      <CourseSelectField t={t} controller={controller} />
      <EnrollmentDateField t={t} controller={controller} />
    </div>
  );
}

function StudentSelectField({ t, controller }: EnrollmentControllerProps) {
  const state = controller.optionState;
  return (
    <SelectField
      id={FORM_IDS.student}
      label={`${t("common.student", "Student")} *`}
      value={controller.ui.form.student_id}
      disabled={state.studentsLoading || state.studentsError || state.noStudents}
      placeholder={getStudentPlaceholder(t, state)}
      onChange={(studentId) =>
        controller.setForm((current) => ({ ...current, student_id: studentId }))
      }
      error={
        state.studentsError
          ? t("admissions.students_load_failed", "Students could not be loaded.")
          : undefined
      }
    >
      {controller.students.map((student) => (
        <option key={student.id} value={student.id}>
          {student.name}
        </option>
      ))}
    </SelectField>
  );
}

function CourseSelectField({ t, controller }: EnrollmentControllerProps) {
  const state = controller.optionState;
  return (
    <SelectField
      id={FORM_IDS.course}
      label={`${t("common.course", "Course")} *`}
      value={controller.ui.form.course_id}
      disabled={state.coursesLoading || state.coursesError || state.noCourses}
      placeholder={getCoursePlaceholder(t, state)}
      onChange={(courseId) =>
        controller.setForm((current) => ({ ...current, course_id: courseId }))
      }
      error={
        state.coursesError
          ? t("admissions.courses_load_failed", "Courses could not be loaded.")
          : undefined
      }
    >
      {controller.courses.map((course) => (
        <option key={course.id} value={course.id}>
          {course.code ? `${course.name} (${course.code})` : course.name}
        </option>
      ))}
    </SelectField>
  );
}

function SelectField({
  id,
  label,
  value,
  disabled,
  placeholder,
  onChange,
  error,
  children,
}: SelectFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-gray-600">
        {label}
      </label>
      <select
        id={id}
        required
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60"
      >
        <option value="">{placeholder}</option>
        {children}
      </select>
      {error ? <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p> : null}
    </div>
  );
}

interface SelectFieldProps {
  id: string;
  label: string;
  value: string;
  disabled: boolean;
  placeholder: string;
  onChange: (value: string) => void;
  error?: string;
  children: ReactNode;
}

function EnrollmentDateField({ t, controller }: EnrollmentControllerProps) {
  return (
    <div>
      <label htmlFor={FORM_IDS.date} className="mb-1 block text-xs font-medium text-gray-600">
        {t("admissions.enrollment_date", "Enrollment Date")}
      </label>
      <input
        id={FORM_IDS.date}
        type="date"
        value={controller.ui.form.enrollment_date}
        onChange={(event) =>
          controller.setForm((current) => ({
            ...current,
            enrollment_date: event.target.value,
          }))
        }
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function CreateModalFooter({ t, controller }: EnrollmentControllerProps) {
  return (
    <div className="flex justify-end gap-3 border-t p-5">
      <button
        type="button"
        onClick={() => controller.closeCreate()}
        disabled={controller.isCreatingEnrollment}
        className="rounded-xl px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
      >
        {t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={controller.isCreatingEnrollment || controller.optionState.createDisabled}
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {controller.isCreatingEnrollment ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {t("common.create", "Create")}
      </button>
    </div>
  );
}

function EnrollmentDeleteConfirm({ t, controller }: EnrollmentControllerProps) {
  return (
    <ConfirmModal
      isOpen={Boolean(controller.ui.deleteTarget)}
      title={t("admissions.delete_enrollment", "Delete Enrollment")}
      message={t(
        "admissions.delete_enrollment_message",
        "This will permanently remove this enrollment record.",
      )}
      onConfirm={controller.handleDelete}
      onCancel={() => controller.setDeleteTarget(null)}
      loading={controller.isDeletingEnrollment}
    />
  );
}

function getStudentPlaceholder(t: TranslationFn, state: EnrollmentOptionState) {
  if (state.studentsLoading) return t("common.loading", "Loading...");
  if (state.noStudents) return t("admissions.no_students_available", "No students available");
  return t("admissions.select_student", "Select a student");
}

function getCoursePlaceholder(t: TranslationFn, state: EnrollmentOptionState) {
  if (state.coursesLoading) return t("common.loading", "Loading...");
  if (state.noCourses) return t("admissions.no_courses_available", "No courses available");
  return t("admissions.select_course", "Select a course");
}

function statusLabel(t: TranslationFn, status: EnrollmentStatus) {
  return t(`admissions.enrollment_status.${status}`, humanizeStatus(status));
}

function tabLabel(t: TranslationFn, tab: EnrollmentTab) {
  return tab === "all" ? t("common.all", "All") : statusLabel(t, tab);
}

function humanizeStatus(status: EnrollmentStatus) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleDateString() : "-";
}
