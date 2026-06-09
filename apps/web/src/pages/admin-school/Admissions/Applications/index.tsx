import { isAxiosError } from "axios";
import {
  AlertCircle,
  CheckCircle,
  ChevronDown,
  Clock,
  Edit2,
  Eye,
  GraduationCap,
  Loader2,
  type LucideIcon,
  Mail,
  Phone,
  Plus,
  Search,
  Trash2,
  UserPlus,
  X,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import {
  type Dispatch,
  type ElementType,
  type FormEvent,
  type SetStateAction,
  useMemo,
  useState,
} from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { adminApplicationStatuses } from "../../../../../shared/admin-applications";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  type Application,
  type ApplicationStatus,
  type CreateApplicationPayload,
  type UpdateApplicationPayload,
  useApplications,
  useCreateApplication,
  useDeleteApplication,
  useUpdateApplication,
  useUpdateApplicationStatus,
} from "../../../../hooks/admin-school/useApplications";

const STATUSES = adminApplicationStatuses;
const APPLICATION_FORM_IDS = {
  studentName: "application-student-name",
  parentName: "application-parent-name",
  email: "application-email",
  phone: "application-phone",
  grade: "application-grade",
  notes: "application-notes",
} as const;

type TranslationFn = ReturnType<typeof useTranslation>["t"];
type ApplicationTab = "all" | ApplicationStatus;

const STATUS_CONFIG: Record<ApplicationStatus, StatusConfig> = {
  submitted: statusConfig({
    label: "Submitted",
    color: "text-amber-700",
    bg: "bg-amber-50",
    border: "border-amber-200",
    icon: Clock,
  }),
  reviewing: statusConfig({
    label: "Reviewing",
    color: "text-blue-700",
    bg: "bg-blue-50",
    border: "border-blue-200",
    icon: AlertCircle,
  }),
  interview: statusConfig({
    label: "Interview",
    color: "text-violet-700",
    bg: "bg-violet-50",
    border: "border-violet-200",
    icon: UserPlus,
  }),
  accepted: statusConfig({
    label: "Accepted",
    color: "text-emerald-700",
    bg: "bg-emerald-50",
    border: "border-emerald-200",
    icon: CheckCircle,
  }),
  rejected: statusConfig({
    label: "Rejected",
    color: "text-rose-700",
    bg: "bg-rose-50",
    border: "border-rose-200",
    icon: XCircle,
  }),
  waitlisted: statusConfig({
    label: "Waitlisted",
    color: "text-slate-700",
    bg: "bg-slate-50",
    border: "border-slate-200",
    icon: Clock,
  }),
};

const TABS: ReadonlyArray<{ key: ApplicationTab; icon: ElementType }> = [
  { key: "all", icon: UserPlus },
  { key: "submitted", icon: Clock },
  { key: "reviewing", icon: AlertCircle },
  { key: "interview", icon: UserPlus },
  { key: "accepted", icon: CheckCircle },
  { key: "rejected", icon: XCircle },
  { key: "waitlisted", icon: Clock },
];

interface StatusConfig {
  label: string;
  color: string;
  bg: string;
  border: string;
  icon: ElementType;
}

interface ApplicationFormData {
  student_name: string;
  parent_name: string;
  email: string;
  phone: string;
  grade_applying_for: string;
  notes: string;
}

interface ApplicationsUiState {
  activeTab: ApplicationTab;
  search: string;
  showModal: boolean;
  editingApp: Application | null;
  detailApp: Application | null;
  form: ApplicationFormData;
  deleteTarget: string | null;
}

const emptyForm: ApplicationFormData = {
  student_name: "",
  parent_name: "",
  email: "",
  phone: "",
  grade_applying_for: "",
  notes: "",
};

const initialUiState: ApplicationsUiState = {
  activeTab: "all",
  search: "",
  showModal: false,
  editingApp: null,
  detailApp: null,
  form: createEmptyForm(),
  deleteTarget: null,
};

export default function Applications() {
  const { t } = useTranslation();
  const controller = useApplicationsController(t);

  if (controller.isLoading) return <ApplicationsLoadingState />;
  if (controller.isError) {
    return <ApplicationsErrorState t={t} onRetry={controller.handleRetry} />;
  }

  return <ApplicationsShell t={t} controller={controller} />;
}

function statusConfig(config: StatusConfig): StatusConfig {
  return config;
}

function createEmptyForm(): ApplicationFormData {
  return { ...emptyForm };
}

function getErrorMessage(error: Error, fallback: string): string {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return error.message || fallback;
}

function buildApplicationPayload(form: ApplicationFormData): CreateApplicationPayload {
  return {
    student_name: form.student_name.trim(),
    parent_name: form.parent_name.trim(),
    email: form.email.trim(),
    phone: form.phone.trim(),
    grade_applying_for: form.grade_applying_for.trim(),
    notes: form.notes.trim(),
  };
}

function buildUpdateApplicationPayload(
  id: string,
  form: ApplicationFormData,
): UpdateApplicationPayload {
  return { id, ...buildApplicationPayload(form) };
}

function useApplicationsController(t: TranslationFn): ApplicationsController {
  const [ui, setUi] = useState<ApplicationsUiState>(initialUiState);
  const filters = useApplicationFilters(ui.activeTab, ui.search);
  const statsQuery = useApplications();
  const listQuery = useApplications(filters);
  const mutations = useApplicationMutations();
  const applications = statsQuery.data ?? [];
  const visibleApplications = listQuery.data ?? [];
  const stats = useApplicationStats(applications);
  const summaryItems = useApplicationSummaryItems(t, stats);
  const uiActions = useApplicationUiActions(setUi);
  const mutationActions = useApplicationMutationActions(t, ui, uiActions, mutations);

  return {
    ui,
    applications,
    visibleApplications,
    stats,
    summaryItems,
    isLoading: statsQuery.isLoading || listQuery.isLoading,
    isError: statsQuery.isError || listQuery.isError,
    isSavingApplication: mutations.createApp.isPending || mutations.updateApp.isPending,
    isUpdatingStatus: mutations.updateStatus.isPending,
    isDeletingApplication: mutations.deleteApp.isPending,
    handleRetry: () => {
      statsQuery.refetch();
      listQuery.refetch();
    },
    ...uiActions,
    ...mutationActions,
  };
}

function useApplicationFilters(activeTab: ApplicationTab, search: string) {
  return useMemo(
    () => ({
      status: activeTab === "all" ? undefined : activeTab,
      search: search.trim().length > 0 ? search.trim() : undefined,
    }),
    [activeTab, search],
  );
}

function useApplicationMutations() {
  return {
    createApp: useCreateApplication(),
    updateApp: useUpdateApplication(),
    updateStatus: useUpdateApplicationStatus(),
    deleteApp: useDeleteApplication(),
  };
}

function useApplicationStats(applications: Application[]) {
  return useMemo(
    () => ({
      total: applications.length,
      submitted: countApplicationsByStatus(applications, "submitted"),
      reviewing: countApplicationsByStatus(applications, "reviewing"),
      interview: countApplicationsByStatus(applications, "interview"),
      accepted: countApplicationsByStatus(applications, "accepted"),
      rejected: countApplicationsByStatus(applications, "rejected"),
      waitlisted: countApplicationsByStatus(applications, "waitlisted"),
    }),
    [applications],
  );
}

function countApplicationsByStatus(applications: Application[], status: ApplicationStatus) {
  return applications.filter((application) => application.status === status).length;
}

function useApplicationSummaryItems(t: TranslationFn, stats: ApplicationStats) {
  return useMemo(
    () => [
      summaryItem(
        "applications",
        t("admissions.applications", "Applications"),
        stats.total,
        UserPlus,
      ),
      summaryItem(
        "submitted",
        t("admissions.application_status.submitted", "Submitted"),
        stats.submitted,
        Clock,
      ),
      summaryItem(
        "accepted",
        t("admissions.application_status.accepted", "Accepted"),
        stats.accepted,
        CheckCircle,
      ),
      summaryItem(
        "waitlisted",
        t("admissions.application_status.waitlisted", "Waitlisted"),
        stats.waitlisted,
        Clock,
      ),
      summaryItem(
        "rejected",
        t("admissions.application_status.rejected", "Rejected"),
        stats.rejected,
        XCircle,
      ),
    ],
    [t, stats],
  );
}

function summaryItem(key: string, label: string, value: number, icon: LucideIcon) {
  return { key, label, value, icon, ...summaryPalette(key) };
}

function summaryPalette(key: string) {
  if (key === "submitted") return chipPalette("text-amber-600", "bg-amber-50", "ring-amber-100");
  if (key === "accepted")
    return chipPalette("text-emerald-600", "bg-emerald-50", "ring-emerald-100");
  if (key === "waitlisted") return chipPalette("text-slate-600", "bg-slate-50", "ring-slate-100");
  if (key === "rejected") return chipPalette("text-rose-600", "bg-rose-50", "ring-rose-100");
  return chipPalette("text-indigo-600", "bg-indigo-50", "ring-indigo-100");
}

function chipPalette(
  iconClassName: string,
  iconContainerClassName: string,
  surfaceClassName: string,
) {
  return { iconClassName, iconContainerClassName, surfaceClassName };
}

function useApplicationUiActions(setUi: Dispatch<SetStateAction<ApplicationsUiState>>) {
  const updateUi = (patch: Partial<ApplicationsUiState>) =>
    setUi((current) => ({ ...current, ...patch }));

  return {
    setActiveTab: (activeTab: ApplicationTab) => updateUi({ activeTab }),
    setSearch: (search: string) => updateUi({ search }),
    setDetailApp: (detailApp: SetStateAction<Application | null>) =>
      setUi((current) => ({
        ...current,
        detailApp: typeof detailApp === "function" ? detailApp(current.detailApp) : detailApp,
      })),
    setDeleteTarget: (deleteTarget: string | null) => updateUi({ deleteTarget }),
    setForm: (form: SetStateAction<ApplicationFormData>) =>
      setUi((current) => ({
        ...current,
        form: typeof form === "function" ? form(current.form) : form,
      })),
    openCreate: () => updateUi({ editingApp: null, form: createEmptyForm(), showModal: true }),
    openEdit: (application: Application) =>
      updateUi({
        editingApp: application,
        form: formFromApplication(application),
        showModal: true,
      }),
    closeModal: () => updateUi({ showModal: false, editingApp: null, form: createEmptyForm() }),
  };
}

function formFromApplication(application: Application): ApplicationFormData {
  return {
    student_name: application.student_name || "",
    parent_name: application.parent_name || "",
    email: application.email || "",
    phone: application.phone || "",
    grade_applying_for: application.grade_applying_for || "",
    notes: application.notes || "",
  };
}

function useApplicationMutationActions(
  t: TranslationFn,
  ui: ApplicationsUiState,
  uiActions: ApplicationUiActions,
  mutations: ApplicationMutations,
) {
  return {
    handleSubmit: createSubmitHandler(t, ui, uiActions, mutations),
    handleStatusChange: createStatusChangeHandler(t, uiActions, mutations.updateStatus),
    handleDelete: createDeleteHandler(t, ui, uiActions, mutations.deleteApp),
  };
}

function createSubmitHandler(
  t: TranslationFn,
  ui: ApplicationsUiState,
  uiActions: ApplicationUiActions,
  mutations: ApplicationMutations,
) {
  return async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    try {
      await saveApplication(ui, mutations);
      toast.success(getSaveSuccessMessage(t, Boolean(ui.editingApp)));
      uiActions.closeModal();
    } catch (error) {
      showApplicationError(
        t,
        error,
        "admissions.application_save_error",
        "Failed to save application",
      );
    }
  };
}

async function saveApplication(ui: ApplicationsUiState, mutations: ApplicationMutations) {
  if (ui.editingApp) {
    await mutations.updateApp.mutateAsync(buildUpdateApplicationPayload(ui.editingApp.id, ui.form));
    return;
  }
  await mutations.createApp.mutateAsync(buildApplicationPayload(ui.form));
}

function getSaveSuccessMessage(t: TranslationFn, isEditing: boolean) {
  return isEditing
    ? t("admissions.application_updated", "Application updated")
    : t("admissions.application_created", "Application created");
}

function createStatusChangeHandler(
  t: TranslationFn,
  uiActions: ApplicationUiActions,
  updateStatus: ApplicationMutations["updateStatus"],
) {
  return async (id: string, status: ApplicationStatus) => {
    try {
      const updated = await updateStatus.mutateAsync({ id, status });
      uiActions.setDetailApp((current) => (current?.id === id ? updated : current));
      toast.success(
        t("admissions.application_status_updated", "Status updated to {{status}}", { status }),
      );
    } catch (error) {
      showApplicationError(
        t,
        error,
        "admissions.application_status_error",
        "Failed to update status",
      );
    }
  };
}

function createDeleteHandler(
  t: TranslationFn,
  ui: ApplicationsUiState,
  uiActions: ApplicationUiActions,
  deleteApp: ApplicationMutations["deleteApp"],
) {
  return async () => {
    if (!ui.deleteTarget) return;
    try {
      await deleteApp.mutateAsync(ui.deleteTarget);
      toast.success(t("admissions.application_deleted", "Application deleted"));
      closeDeletedApplication(ui, uiActions);
    } catch (error) {
      showApplicationError(
        t,
        error,
        "admissions.application_delete_error",
        "Failed to delete application",
      );
    }
  };
}

function closeDeletedApplication(ui: ApplicationsUiState, uiActions: ApplicationUiActions) {
  const deletedId = ui.deleteTarget;
  uiActions.setDeleteTarget(null);
  if (ui.detailApp?.id === deletedId) uiActions.setDetailApp(null);
}

function showApplicationError(t: TranslationFn, error: unknown, key: string, fallback: string) {
  const message =
    error instanceof Error ? getErrorMessage(error, t(key, fallback)) : t(key, fallback);
  toast.error(message);
}

type ApplicationStats = ReturnType<typeof useApplicationStats>;
type ApplicationMutations = ReturnType<typeof useApplicationMutations>;
type ApplicationUiActions = ReturnType<typeof useApplicationUiActions>;
type ApplicationMutationActions = ReturnType<typeof useApplicationMutationActions>;

interface ApplicationsController extends ApplicationUiActions, ApplicationMutationActions {
  ui: ApplicationsUiState;
  applications: Application[];
  visibleApplications: Application[];
  stats: ApplicationStats;
  summaryItems: ReturnType<typeof useApplicationSummaryItems>;
  isLoading: boolean;
  isError: boolean;
  isSavingApplication: boolean;
  isUpdatingStatus: boolean;
  isDeletingApplication: boolean;
  handleRetry: () => void;
}

function ApplicationsLoadingState() {
  return (
    <div className="flex flex-1 items-center justify-center">
      <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
    </div>
  );
}

function ApplicationsErrorState({ t, onRetry }: { t: TranslationFn; onRetry: () => void }) {
  return (
    <ErrorState
      message={t("admissions.applications_load_error", "Failed to load applications.")}
      onRetry={onRetry}
    />
  );
}

function ApplicationsShell({ t, controller }: ApplicationsControllerProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex min-h-0 flex-1 flex-col gap-4 px-1 sm:px-2 md:gap-6 md:px-4"
    >
      <SummaryChipStrip items={controller.summaryItems.map((item) => ({ ...item }))} />
      <ApplicationTabs t={t} controller={controller} />
      <ApplicationsCard t={t} controller={controller} />
      <ApplicationDetailDrawer t={t} controller={controller} />
      <ApplicationFormModal t={t} controller={controller} />
      <ApplicationDeleteConfirm t={t} controller={controller} />
    </motion.div>
  );
}

interface ApplicationsControllerProps {
  t: TranslationFn;
  controller: ApplicationsController;
}

function ApplicationTabs({ t, controller }: ApplicationsControllerProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {TABS.map((tab) => (
        <ApplicationTabButton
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

function ApplicationTabButton({ t, tab, activeTab, onSelect }: ApplicationTabButtonProps) {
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

interface ApplicationTabButtonProps {
  t: TranslationFn;
  tab: (typeof TABS)[number];
  activeTab: ApplicationTab;
  onSelect: (tab: ApplicationTab) => void;
}

function ApplicationsCard({ t, controller }: ApplicationsControllerProps) {
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-gray-100 bg-white p-4 shadow-sm md:p-6 xl:p-8">
      <ApplicationsCardHeader t={t} controller={controller} />
      <ApplicationsSearch t={t} controller={controller} />
      <ApplicationsTable t={t} controller={controller} />
    </div>
  );
}

function ApplicationsCardHeader({ t, controller }: ApplicationsControllerProps) {
  return (
    <div className="mb-5 flex shrink-0 flex-col justify-between gap-3 sm:flex-row sm:items-center">
      <div>
        <h2 className="text-xl font-bold text-gray-900">
          {t("admissions.applications", "Applications")}
        </h2>
        <p className="mt-0.5 text-sm text-gray-500">
          {t(
            "admissions.applications_summary",
            "{{total}} total - {{submitted}} submitted for review",
            {
              total: controller.stats.total,
              submitted: controller.stats.submitted,
            },
          )}
        </p>
      </div>
      <button
        type="button"
        onClick={controller.openCreate}
        className="flex shrink-0 cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-lg shadow-indigo-500/25 transition-all hover:-translate-y-0.5 hover:bg-indigo-700"
      >
        <Plus className="h-4 w-4" />
        {t("admissions.new_application", "New Application")}
      </button>
    </div>
  );
}

function ApplicationsSearch({ t, controller }: ApplicationsControllerProps) {
  return (
    <div className="relative mb-4 shrink-0">
      <Search className="absolute inset-s-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
      <input
        type="text"
        aria-label={t(
          "admissions.search_applications_placeholder",
          "Search by name, email, or parent...",
        )}
        placeholder={t(
          "admissions.search_applications_placeholder",
          "Search by name, email, or parent...",
        )}
        value={controller.ui.search}
        onChange={(event) => controller.setSearch(event.target.value)}
        className="w-full rounded-xl border border-gray-200 bg-gray-50 py-2.5 ps-10 pe-4 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

function ApplicationsTable({ t, controller }: ApplicationsControllerProps) {
  return (
    <div className="min-h-0 flex-1 overflow-auto rounded-2xl border border-gray-100">
      <table className="w-full border-collapse text-start">
        <ApplicationsTableHead t={t} />
        <tbody className="divide-y divide-gray-100">
          {controller.visibleApplications.length > 0 ? (
            controller.visibleApplications.map((application) => (
              <ApplicationRow
                key={application.id}
                t={t}
                application={application}
                controller={controller}
              />
            ))
          ) : (
            <EmptyApplicationsRow t={t} />
          )}
        </tbody>
      </table>
    </div>
  );
}

function ApplicationsTableHead({ t }: { t: TranslationFn }) {
  return (
    <thead className="sticky top-0 z-10 bg-gray-50/50 backdrop-blur-sm">
      <tr>
        <TableHeader>{t("common.student", "Student")}</TableHeader>
        <TableHeader className="hidden md:table-cell">{t("common.parent", "Parent")}</TableHeader>
        <TableHeader className="hidden lg:table-cell">{t("common.contact", "Contact")}</TableHeader>
        <TableHeader>{t("common.grade", "Grade")}</TableHeader>
        <TableHeader>{t("common.status", "Status")}</TableHeader>
        <TableHeader>{t("common.actions", "Actions")}</TableHeader>
      </tr>
    </thead>
  );
}

function TableHeader({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      className={`border-b border-gray-100 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-gray-500 ${className}`}
    >
      {children}
    </th>
  );
}

function ApplicationRow({ t, application, controller }: ApplicationRowProps) {
  return (
    <tr className="transition-colors hover:bg-gray-50/50">
      <td className="px-4 py-3">
        <ApplicationIdentity application={application} />
      </td>
      <td className="hidden px-4 py-3 text-sm text-gray-600 md:table-cell">
        {application.parent_name || "-"}
      </td>
      <td className="hidden px-4 py-3 lg:table-cell">
        <ApplicationContact application={application} />
      </td>
      <td className="px-4 py-3">
        <GradeBadge grade={application.grade_applying_for} />
      </td>
      <td className="px-4 py-3">
        <ApplicationStatusMenu t={t} application={application} controller={controller} />
      </td>
      <td className="px-4 py-3">
        <ApplicationRowActions t={t} application={application} controller={controller} />
      </td>
    </tr>
  );
}

interface ApplicationRowProps {
  t: TranslationFn;
  application: Application;
  controller: ApplicationsController;
}

function ApplicationIdentity({ application }: { application: Application }) {
  return (
    <div>
      <div className="text-sm font-medium text-gray-900">{application.student_name}</div>
      <div className="text-xs text-gray-400 md:hidden">{application.parent_name}</div>
    </div>
  );
}

function ApplicationContact({ application }: { application: Application }) {
  return (
    <>
      <div className="flex items-center gap-1 text-sm text-gray-600">
        <Mail className="h-3 w-3" />
        {application.email}
      </div>
      {application.phone ? (
        <div className="mt-0.5 flex items-center gap-1 text-xs text-gray-400">
          <Phone className="h-3 w-3" />
          {application.phone}
        </div>
      ) : null}
    </>
  );
}

function GradeBadge({ grade }: { grade: string | null }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
      <GraduationCap className="h-3 w-3" />
      {grade ?? "-"}
    </span>
  );
}

function ApplicationStatusMenu({ t, application, controller }: ApplicationRowProps) {
  return (
    <div className="group relative">
      <ApplicationStatusBadge t={t} status={application.status} interactive />
      <div className="absolute top-full start-0 z-20 mt-1 hidden min-w-35 rounded-xl border border-gray-200 bg-white py-1 shadow-lg group-hover:block">
        {STATUSES.map((status) => (
          <StatusMenuButton
            key={status}
            t={t}
            status={status}
            active={application.status === status}
            disabled={controller.isUpdatingStatus}
            onClick={() => {
              controller.handleStatusChange(application.id, status);
            }}
          />
        ))}
      </div>
    </div>
  );
}

function ApplicationStatusBadge({ t, status, interactive = false }: StatusBadgeProps) {
  const cfg = STATUS_CONFIG[status] || STATUS_CONFIG.submitted;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${cfg.bg} ${cfg.color} ${cfg.border} ${
        interactive ? "cursor-pointer" : ""
      }`}
    >
      <cfg.icon className="h-3 w-3" />
      {statusLabel(t, status)}
      {interactive ? <ChevronDown className="h-3 w-3 opacity-50" /> : null}
    </span>
  );
}

interface StatusBadgeProps {
  t: TranslationFn;
  status: ApplicationStatus;
  interactive?: boolean;
}

function StatusMenuButton({ t, status, active, disabled, onClick }: StatusMenuButtonProps) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`flex w-full items-center gap-2 px-3 py-1.5 text-start text-xs hover:bg-gray-50 ${
        active ? "font-bold" : ""
      }`}
    >
      {statusLabel(t, status)}
    </button>
  );
}

interface StatusMenuButtonProps {
  t: TranslationFn;
  status: ApplicationStatus;
  active: boolean;
  disabled: boolean;
  onClick: () => void;
}

function ApplicationRowActions({ t, application, controller }: ApplicationRowProps) {
  return (
    <div className="flex items-center gap-1">
      <IconActionButton
        label={t("common.view", "View")}
        icon={Eye}
        onClick={() => controller.setDetailApp(application)}
      />
      <IconActionButton
        label={t("common.edit", "Edit")}
        icon={Edit2}
        onClick={() => controller.openEdit(application)}
      />
      <IconActionButton
        label={t("common.delete", "Delete")}
        icon={Trash2}
        onClick={() => controller.setDeleteTarget(application.id)}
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
      className={`rounded-lg p-1.5 transition-colors ${className}`}
      title={label}
      aria-label={label}
    >
      <Icon className={`h-4 w-4 ${iconClassName}`} />
    </button>
  );
}

interface IconActionButtonProps {
  label: string;
  icon: ElementType;
  onClick: () => void;
  className?: string;
  iconClassName?: string;
}

function EmptyApplicationsRow({ t }: { t: TranslationFn }) {
  return (
    <tr>
      <td colSpan={6} className="py-12 text-center text-gray-400">
        {t("admissions.no_applications", "No applications found")}
      </td>
    </tr>
  );
}

function ApplicationDetailDrawer({ t, controller }: ApplicationsControllerProps) {
  const application = controller.ui.detailApp;
  if (!application) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        tabIndex={-1}
        aria-label={t("common.close", "Close")}
        onClick={() => controller.setDetailApp(null)}
        className="absolute inset-0 bg-black/30"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby="application-detail-title"
        className="relative z-10 h-full w-full max-w-md overflow-y-auto bg-white shadow-2xl"
      >
        <ApplicationDetailHeader
          t={t}
          application={application}
          onClose={() => controller.setDetailApp(null)}
        />
        <ApplicationDetailBody t={t} application={application} controller={controller} />
      </aside>
    </div>
  );
}

function ApplicationDetailHeader({ t, application, onClose }: DetailHeaderProps) {
  return (
    <div className="border-b bg-linear-to-r from-indigo-600 to-purple-600 p-6 text-white">
      <div className="mb-4 flex items-center justify-between">
        <h2 id="application-detail-title" className="text-lg font-bold">
          {t("admissions.application_details", "Application Details")}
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
      <div className="text-xl font-bold">{application.student_name}</div>
      <div className="mt-1 text-sm text-white/70">{application.email}</div>
    </div>
  );
}

interface DetailHeaderProps {
  t: TranslationFn;
  application: Application;
  onClose: () => void;
}

function ApplicationDetailBody({ t, application, controller }: ApplicationRowProps) {
  return (
    <div className="space-y-5 p-6">
      <ApplicationDetailGrid t={t} application={application} />
      <ApplicationNotes t={t} notes={application.notes} />
      <div className="text-xs text-gray-400">
        {t("admissions.applied", "Applied")}: {formatDate(application.created_at)}
      </div>
      <ApplicationDetailActions t={t} application={application} controller={controller} />
      <QuickStatusChange t={t} application={application} controller={controller} />
    </div>
  );
}

function ApplicationDetailGrid({ t, application }: { t: TranslationFn; application: Application }) {
  return (
    <div className="grid grid-cols-2 gap-4">
      <DetailField
        label={t("admissions.parent_guardian", "Parent / Guardian")}
        value={application.parent_name || "-"}
      />
      <DetailField label={t("common.phone", "Phone")} value={application.phone || "-"} />
      <DetailField
        label={t("admissions.grade_applying_for", "Grade Applying For")}
        value={application.grade_applying_for ?? "-"}
      />
      <div>
        <DetailLabel>{t("common.status", "Status")}</DetailLabel>
        <ApplicationStatusBadge t={t} status={application.status} />
      </div>
    </div>
  );
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <DetailLabel>{label}</DetailLabel>
      <div className="text-sm font-medium text-gray-900">{value}</div>
    </div>
  );
}

function DetailLabel({ children }: { children: string }) {
  return <div className="mb-1 text-xs font-medium uppercase text-gray-400">{children}</div>;
}

function ApplicationNotes({ t, notes }: { t: TranslationFn; notes: string | null }) {
  if (!notes) return null;
  return (
    <div>
      <DetailLabel>{t("common.notes", "Notes")}</DetailLabel>
      <p className="rounded-xl bg-gray-50 p-3 text-sm text-gray-700">{notes}</p>
    </div>
  );
}

function ApplicationDetailActions({ t, application, controller }: ApplicationRowProps) {
  return (
    <div className="flex gap-2 pt-2">
      <DetailActionButton
        label={t("common.edit", "Edit")}
        icon={Edit2}
        onClick={() => {
          controller.openEdit(application);
          controller.setDetailApp(null);
        }}
        className="flex-1 bg-gray-100 text-gray-700 hover:bg-gray-200"
      />
      <DetailActionButton
        label={t("common.delete", "Delete")}
        icon={Trash2}
        onClick={() => {
          controller.setDeleteTarget(application.id);
          controller.setDetailApp(null);
        }}
        className="bg-red-50 px-4 text-red-600 hover:bg-red-100"
      />
    </div>
  );
}

function DetailActionButton({ label, icon: Icon, onClick, className }: DetailActionButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`flex items-center justify-center gap-2 rounded-xl py-2.5 text-sm font-medium transition-colors ${className}`}
    >
      <Icon className="h-4 w-4" />
      {label}
    </button>
  );
}

interface DetailActionButtonProps {
  label: string;
  icon: ElementType;
  onClick: () => void;
  className: string;
}

function QuickStatusChange({ t, application, controller }: ApplicationRowProps) {
  return (
    <div className="border-t pt-4">
      <div className="mb-2 text-xs font-medium uppercase text-gray-400">
        {t("admissions.quick_status_change", "Quick Status Change")}
      </div>
      <div className="grid grid-cols-2 gap-2">
        {STATUSES.map((status) => (
          <QuickStatusButton
            key={status}
            t={t}
            status={status}
            active={application.status === status}
            disabled={controller.isUpdatingStatus}
            onClick={() => {
              controller.handleStatusChange(application.id, status);
            }}
          />
        ))}
      </div>
    </div>
  );
}

function QuickStatusButton({ t, status, active, disabled, onClick }: StatusMenuButtonProps) {
  const cfg = STATUS_CONFIG[status];
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`rounded-xl border py-2 text-xs font-medium transition-colors ${
        active
          ? `${cfg.bg} ${cfg.color} ${cfg.border}`
          : "border-gray-200 bg-gray-50 text-gray-600 hover:bg-gray-100"
      }`}
    >
      {statusLabel(t, status)}
    </button>
  );
}

function ApplicationFormModal({ t, controller }: ApplicationsControllerProps) {
  if (!controller.ui.showModal) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <form
        onSubmit={controller.handleSubmit}
        className="max-h-[90vh] w-full max-w-lg overflow-auto rounded-2xl bg-white shadow-xl"
      >
        <ApplicationFormHeader t={t} controller={controller} />
        <ApplicationFormFields t={t} controller={controller} />
        <ApplicationFormFooter t={t} controller={controller} />
      </form>
    </div>
  );
}

function ApplicationFormHeader({ t, controller }: ApplicationsControllerProps) {
  return (
    <div className="flex items-center justify-between border-b p-5">
      <h3 className="text-lg font-bold">
        {controller.ui.editingApp
          ? t("admissions.edit_application", "Edit Application")
          : t("admissions.new_application", "New Application")}
      </h3>
      <button
        type="button"
        onClick={controller.closeModal}
        className="cursor-pointer rounded-lg p-1 hover:bg-gray-100"
        aria-label={t("common.close", "Close")}
      >
        <X className="h-5 w-5" />
      </button>
    </div>
  );
}

function ApplicationFormFields({ t, controller }: ApplicationsControllerProps) {
  const updateField = (field: keyof ApplicationFormData, value: string) => {
    controller.setForm((current) => ({ ...current, [field]: value }));
  };

  return (
    <div className="space-y-4 p-5">
      <TextInputField
        id={APPLICATION_FORM_IDS.studentName}
        label={t("admissions.student_name", "Student Name")}
        required
        value={controller.ui.form.student_name}
        onChange={(value) => updateField("student_name", value)}
      />
      <TextInputField
        id={APPLICATION_FORM_IDS.parentName}
        label={t("admissions.parent_guardian_name", "Parent / Guardian Name")}
        required
        value={controller.ui.form.parent_name}
        onChange={(value) => updateField("parent_name", value)}
      />
      <div className="grid grid-cols-2 gap-4">
        <TextInputField
          id={APPLICATION_FORM_IDS.email}
          label={t("common.email", "Email")}
          required
          type="email"
          value={controller.ui.form.email}
          onChange={(value) => updateField("email", value)}
        />
        <TextInputField
          id={APPLICATION_FORM_IDS.phone}
          label={t("common.phone", "Phone")}
          value={controller.ui.form.phone}
          onChange={(value) => updateField("phone", value)}
        />
      </div>
      <TextInputField
        id={APPLICATION_FORM_IDS.grade}
        label={t("admissions.grade_applying_for", "Grade Applying For")}
        required
        value={controller.ui.form.grade_applying_for}
        placeholder={t("admissions.grade_placeholder", "e.g. Grade 5, KG-2")}
        onChange={(value) => updateField("grade_applying_for", value)}
      />
      <TextAreaField
        id={APPLICATION_FORM_IDS.notes}
        label={t("common.notes", "Notes")}
        value={controller.ui.form.notes}
        onChange={(value) => updateField("notes", value)}
      />
    </div>
  );
}

function TextInputField({
  id,
  label,
  value,
  onChange,
  type = "text",
  required = false,
  placeholder,
}: TextInputFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-gray-600">
        {label} {required ? "*" : null}
      </label>
      <input
        id={id}
        type={type}
        required={required}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

interface TextInputFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: "email" | "text";
  required?: boolean;
  placeholder?: string;
}

function TextAreaField({ id, label, value, onChange }: TextAreaFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-gray-600">
        {label}
      </label>
      <textarea
        id={id}
        rows={3}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
      />
    </div>
  );
}

interface TextAreaFieldProps {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
}

function ApplicationFormFooter({ t, controller }: ApplicationsControllerProps) {
  return (
    <div className="flex justify-end gap-3 border-t p-5">
      <button
        type="button"
        onClick={controller.closeModal}
        className="rounded-xl px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100"
      >
        {t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={controller.isSavingApplication}
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        {controller.isSavingApplication ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
        {controller.ui.editingApp ? t("common.update", "Update") : t("common.create", "Create")}
      </button>
    </div>
  );
}

function ApplicationDeleteConfirm({ t, controller }: ApplicationsControllerProps) {
  return (
    <ConfirmModal
      isOpen={Boolean(controller.ui.deleteTarget)}
      title={t("admissions.delete_application", "Delete Application")}
      message={t(
        "admissions.delete_application_message",
        "Are you sure you want to delete this application? This action cannot be undone.",
      )}
      onConfirm={controller.handleDelete}
      onCancel={() => controller.setDeleteTarget(null)}
      loading={controller.isDeletingApplication}
    />
  );
}

function statusLabel(t: TranslationFn, status: ApplicationStatus) {
  return t(`admissions.application_status.${status}`, STATUS_CONFIG[status].label);
}

function tabLabel(t: TranslationFn, tab: ApplicationTab) {
  return tab === "all" ? t("common.all", "All") : statusLabel(t, tab);
}

function formatDate(value: string | null) {
  return value ? new Date(value).toLocaleDateString() : "-";
}
