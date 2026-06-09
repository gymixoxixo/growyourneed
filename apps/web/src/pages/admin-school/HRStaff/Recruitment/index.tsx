import { isAxiosError } from "axios";
import {
  Briefcase,
  Calendar,
  Clock,
  Edit2,
  Eye,
  Filter,
  Loader2,
  MessageSquare,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import {
  type FormEvent,
  type ReactNode,
  type Ref,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { adminRecruitmentStatuses } from "../../../../../shared/admin-recruitment";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  type CreateRecruitmentPayload,
  type RecruitmentFilters,
  type Recruitment as RecruitmentPosting,
  type RecruitmentStatus,
  useCreateRecruitment,
  useDeleteRecruitment,
  useRecruitment,
  useUpdateRecruitment,
} from "../../../../hooks/admin-school/useRecruitment";

type RecruitmentTab = "openings" | "candidates" | "interviews";
type Translation = ReturnType<typeof useTranslation>["t"];

type RecruitmentFormState = {
  job_title: string;
  department: string;
  status: RecruitmentStatus;
  description: string;
  requirements: string;
  salary_range: string;
  deadline: string;
};

type RecruitmentStats = {
  closed: number;
  filled: number;
  onHold: number;
  open: number;
  total: number;
};

type RecruitmentFormUpdate = <Field extends keyof RecruitmentFormState>(
  field: Field,
  value: RecruitmentFormState[Field],
) => void;

const STATUS_OPTIONS = adminRecruitmentStatuses;

const STATUS_STYLE: Record<RecruitmentStatus, string> = {
  open: "bg-emerald-50 text-emerald-700 border-emerald-200",
  closed: "bg-gray-100 text-gray-600 border-gray-200",
  filled: "bg-blue-50 text-blue-700 border-blue-200",
  "on-hold": "bg-amber-50 text-amber-700 border-amber-200",
};

const FIELD_IDS = {
  deadline: "recruitment-deadline",
  department: "recruitment-department",
  description: "recruitment-description",
  jobTitle: "recruitment-job-title",
  requirements: "recruitment-requirements",
  salaryRange: "recruitment-salary-range",
  status: "recruitment-status",
} as const;

const emptyForm: RecruitmentFormState = {
  job_title: "",
  department: "",
  status: "open",
  description: "",
  requirements: "",
  salary_range: "",
  deadline: "",
};

function formFromPosting(posting: RecruitmentPosting): RecruitmentFormState {
  return {
    job_title: posting.job_title,
    department: posting.department ?? "",
    status: posting.status,
    description: posting.description ?? "",
    requirements: posting.requirements ?? "",
    salary_range: posting.salary_range ?? "",
    deadline: posting.deadline ? posting.deadline.slice(0, 10) : "",
  };
}

function formatStatus(status: RecruitmentStatus) {
  return status
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatDate(value: string | null, fallback: string) {
  if (!value) {
    return fallback;
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date.toLocaleDateString();
}

function mutationErrorMessage(error: Error, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }

  return fallback;
}

function buildRecruitmentPayload(form: RecruitmentFormState): CreateRecruitmentPayload | null {
  const title = form.job_title.trim();

  if (!title) {
    return null;
  }

  return {
    job_title: title,
    department: form.department.trim(),
    status: form.status,
    description: form.description.trim(),
    requirements: form.requirements.trim(),
    salary_range: form.salary_range.trim(),
    deadline: form.deadline.trim(),
  };
}

function getSaveErrorMessage(
  error: unknown,
  editTarget: RecruitmentPosting | null,
  t: Translation,
) {
  if (!(error instanceof Error)) {
    return t("hr.position_save_failed", "Failed to save position.");
  }

  const fallback = editTarget
    ? t("hr.position_update_failed", "Failed to update position.")
    : t("hr.position_create_failed", "Failed to create position.");
  return mutationErrorMessage(error, fallback);
}

function getDeleteErrorMessage(error: unknown, t: Translation) {
  const fallback = t("hr.position_delete_failed", "Failed to delete position.");
  return error instanceof Error ? mutationErrorMessage(error, fallback) : fallback;
}

function calculateStats(openings: RecruitmentPosting[]): RecruitmentStats {
  return {
    total: openings.length,
    open: openings.filter((posting) => posting.status === "open").length,
    filled: openings.filter((posting) => posting.status === "filled").length,
    closed: openings.filter((posting) => posting.status === "closed").length,
    onHold: openings.filter((posting) => posting.status === "on-hold").length,
  };
}

function getSummaryItems(stats: RecruitmentStats, t: Translation) {
  return [
    {
      key: "positions",
      label: t("hr.positions", "Positions"),
      value: stats.total,
      icon: Briefcase,
      iconClassName: "text-indigo-600",
      iconContainerClassName: "bg-indigo-50",
      surfaceClassName: "ring-indigo-100",
    },
    {
      key: "open",
      label: t("hr.status.open", "Open"),
      value: stats.open,
      icon: Search,
      iconClassName: "text-emerald-600",
      iconContainerClassName: "bg-emerald-50",
      surfaceClassName: "ring-emerald-100",
    },
    {
      key: "filled",
      label: t("hr.status.filled", "Filled"),
      value: stats.filled,
      icon: Users,
      iconClassName: "text-blue-600",
      iconContainerClassName: "bg-blue-50",
      surfaceClassName: "ring-blue-100",
    },
    {
      key: "on-hold",
      label: t("hr.status.on-hold", "On Hold"),
      value: stats.onHold,
      icon: Clock,
      iconClassName: "text-amber-600",
      iconContainerClassName: "bg-amber-50",
      surfaceClassName: "ring-amber-100",
    },
  ];
}

function getRecruitmentTabs(t: Translation) {
  return [
    { key: "openings", label: t("hr.openings", "Openings"), icon: Search },
    { key: "candidates", label: t("hr.candidates", "Candidates"), icon: UserPlus },
    { key: "interviews", label: t("hr.interviews", "Interviews"), icon: MessageSquare },
  ] satisfies Array<{
    key: RecruitmentTab;
    label: string;
    icon: typeof Search;
  }>;
}

function useRecruitmentNavigation() {
  const [activeTab, setActiveTab] = useState<RecruitmentTab>("openings");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<RecruitmentStatus | "all">("all");

  const recruitmentFilters = useMemo<RecruitmentFilters>(
    () => ({
      status: statusFilter === "all" ? undefined : statusFilter,
      search: search.trim().length > 0 ? search.trim() : undefined,
    }),
    [search, statusFilter],
  );

  return {
    activeTab,
    recruitmentFilters,
    search,
    setActiveTab,
    setSearch,
    setStatusFilter,
    statusFilter,
  };
}

function useRecruitmentData(recruitmentFilters: RecruitmentFilters) {
  const openingsQuery = useRecruitment(recruitmentFilters);
  const statsQuery = useRecruitment();
  const openings = openingsQuery.data ?? [];
  const allOpenings = statsQuery.data ?? [];
  const stats = useMemo(() => calculateStats(allOpenings), [allOpenings]);

  return {
    allOpenings,
    isError: openingsQuery.isError || statsQuery.isError,
    isLoading: openingsQuery.isLoading || statsQuery.isLoading,
    openings,
    openingsQuery,
    stats,
    statsQuery,
  };
}

function useRecruitmentDialogState() {
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<RecruitmentPosting | null>(null);
  const [detailTarget, setDetailTarget] = useState<RecruitmentPosting | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RecruitmentPosting | null>(null);
  const [form, setForm] = useState<RecruitmentFormState>(emptyForm);

  const updateForm: RecruitmentFormUpdate = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const openCreate = () => {
    setEditTarget(null);
    setForm(emptyForm);
    setShowModal(true);
  };

  const openEdit = (posting: RecruitmentPosting) => {
    setEditTarget(posting);
    setForm(formFromPosting(posting));
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditTarget(null);
    setForm(emptyForm);
  };

  return {
    closeModal,
    deleteTarget,
    detailTarget,
    editTarget,
    form,
    openCreate,
    openEdit,
    setDeleteTarget,
    setDetailTarget,
    showModal,
    updateForm,
  };
}

type RecruitmentMutationParams = {
  closeModal: () => void;
  createJob: ReturnType<typeof useCreateRecruitment>;
  deleteJob: ReturnType<typeof useDeleteRecruitment>;
  deleteTarget: RecruitmentPosting | null;
  detailTarget: RecruitmentPosting | null;
  editTarget: RecruitmentPosting | null;
  form: RecruitmentFormState;
  setDeleteTarget: (posting: RecruitmentPosting | null) => void;
  setDetailTarget: (posting: RecruitmentPosting | null) => void;
  t: Translation;
  updateJob: ReturnType<typeof useUpdateRecruitment>;
};

function useRecruitmentMutations({
  closeModal,
  createJob,
  deleteJob,
  deleteTarget,
  detailTarget,
  editTarget,
  form,
  setDeleteTarget,
  setDetailTarget,
  t,
  updateJob,
}: RecruitmentMutationParams) {
  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const payload = buildRecruitmentPayload(form);

    if (!payload) {
      toast.error(t("hr.job_title_required", "Job title is required."));
      return;
    }

    try {
      if (editTarget) {
        await updateJob.mutateAsync({ id: editTarget.id, ...payload });
        toast.success(t("hr.position_updated", "Position updated."));
      } else {
        await createJob.mutateAsync(payload);
        toast.success(t("hr.position_created", "Position created."));
      }
      closeModal();
    } catch (error) {
      toast.error(getSaveErrorMessage(error, editTarget, t));
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) {
      return;
    }

    try {
      const deletedId = await deleteJob.mutateAsync(deleteTarget.id);
      toast.success(t("hr.position_deleted", "Position deleted."));
      setDeleteTarget(null);
      if (detailTarget?.id === deletedId) {
        setDetailTarget(null);
      }
    } catch (error) {
      toast.error(getDeleteErrorMessage(error, t));
    }
  };

  return { handleDelete, handleSubmit };
}

function useRecruitmentController() {
  const { t } = useTranslation();
  const navigation = useRecruitmentNavigation();
  const data = useRecruitmentData(navigation.recruitmentFilters);
  const dialog = useRecruitmentDialogState();
  const createJob = useCreateRecruitment();
  const updateJob = useUpdateRecruitment();
  const deleteJob = useDeleteRecruitment();
  const mutations = useRecruitmentMutations({
    closeModal: dialog.closeModal,
    createJob,
    deleteJob,
    deleteTarget: dialog.deleteTarget,
    detailTarget: dialog.detailTarget,
    editTarget: dialog.editTarget,
    form: dialog.form,
    setDeleteTarget: dialog.setDeleteTarget,
    setDetailTarget: dialog.setDetailTarget,
    t,
    updateJob,
  });

  return {
    ...data,
    ...dialog,
    ...mutations,
    ...navigation,
    deleteJob,
    isPending: createJob.isPending || updateJob.isPending,
    t,
  };
}

type RecruitmentController = ReturnType<typeof useRecruitmentController>;

export default function Recruitment() {
  const controller = useRecruitmentController();

  if (controller.isError) {
    return <RecruitmentError controller={controller} />;
  }

  return <RecruitmentLayout controller={controller} />;
}

function RecruitmentError({ controller }: { controller: RecruitmentController }) {
  return (
    <ErrorState
      message={controller.t("hr.recruitment_load_failed", "Failed to load recruitment.")}
      onRetry={() => {
        controller.openingsQuery.refetch();
        controller.statsQuery.refetch();
      }}
    />
  );
}

function RecruitmentLayout({ controller }: { controller: RecruitmentController }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-3 md:gap-4"
    >
      <SummaryChipStrip items={getSummaryItems(controller.stats, controller.t)} />
      <RecruitmentTabs
        activeTab={controller.activeTab}
        setActiveTab={controller.setActiveTab}
        t={controller.t}
      />
      <RecruitmentWorkspace controller={controller} />
      <RecruitmentDetailDrawer controller={controller} />
      <RecruitmentPositionModal controller={controller} />
      <RecruitmentDeleteConfirm controller={controller} />
    </motion.div>
  );
}

function RecruitmentTabs({
  activeTab,
  setActiveTab,
  t,
}: {
  activeTab: RecruitmentTab;
  setActiveTab: (tab: RecruitmentTab) => void;
  t: Translation;
}) {
  return (
    <div className="flex items-center gap-2 shrink-0 flex-wrap">
      {getRecruitmentTabs(t).map((tab) => {
        const Icon = tab.icon;
        return (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${
              activeTab === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "bg-white text-gray-600 hover:bg-gray-50 border border-gray-200"
            }`}
          >
            <Icon className="w-4 h-4" />
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}

function RecruitmentWorkspace({ controller }: { controller: RecruitmentController }) {
  return (
    <div className="flex-1 bg-white rounded-2xl border border-gray-100/80 p-4 md:p-6 xl:p-8 shadow-sm flex flex-col min-h-0 overflow-y-auto">
      <RecruitmentWorkspaceContent controller={controller} />
    </div>
  );
}

function RecruitmentWorkspaceContent({ controller }: { controller: RecruitmentController }) {
  if (controller.isLoading) {
    return <RecruitmentLoading />;
  }

  if (controller.activeTab === "openings") {
    return <RecruitmentOpenings controller={controller} />;
  }

  if (controller.activeTab === "candidates") {
    return (
      <RecruitmentUnavailablePanel kind="candidates" stats={controller.stats} t={controller.t} />
    );
  }

  return (
    <RecruitmentUnavailablePanel kind="interviews" stats={controller.stats} t={controller.t} />
  );
}

function RecruitmentLoading() {
  return (
    <div className="flex items-center justify-center py-20">
      <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
    </div>
  );
}

function RecruitmentOpenings({ controller }: { controller: RecruitmentController }) {
  return (
    <>
      <RecruitmentOpeningsHeader onCreate={controller.openCreate} t={controller.t} />
      <RecruitmentFiltersBar
        search={controller.search}
        setSearch={controller.setSearch}
        setStatusFilter={controller.setStatusFilter}
        statusFilter={controller.statusFilter}
        t={controller.t}
      />
      <RecruitmentOpeningsList controller={controller} />
    </>
  );
}

function RecruitmentOpeningsHeader({ onCreate, t }: { onCreate: () => void; t: Translation }) {
  return (
    <div className="flex items-center justify-between gap-3 mb-4 shrink-0">
      <div>
        <h1 className="text-xl font-black text-gray-900">{t("hr.recruitment", "Recruitment")}</h1>
        <p className="text-gray-500 mt-1 text-sm">
          {t("hr.manage_openings", "Manage job openings")}
        </p>
      </div>
      <button
        type="button"
        onClick={onCreate}
        className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
      >
        <Plus className="w-4 h-4" />
        {t("hr.new_position", "New Position")}
      </button>
    </div>
  );
}

function RecruitmentFiltersBar({
  search,
  setSearch,
  setStatusFilter,
  statusFilter,
  t,
}: {
  search: string;
  setSearch: (value: string) => void;
  setStatusFilter: (status: RecruitmentStatus | "all") => void;
  statusFilter: RecruitmentStatus | "all";
  t: Translation;
}) {
  return (
    <div className="flex gap-2 mb-5 shrink-0 flex-wrap">
      <RecruitmentSearchInput search={search} setSearch={setSearch} t={t} />
      <div className="flex items-center gap-1.5 flex-wrap">
        <RecruitmentStatusFilterButton
          active={statusFilter === "all"}
          label={t("common.all", "All")}
          onClick={() => setStatusFilter("all")}
        />
        {STATUS_OPTIONS.map((status) => (
          <RecruitmentStatusFilterButton
            key={status}
            active={statusFilter === status}
            label={t(`hr.status.${status}`, formatStatus(status))}
            onClick={() => setStatusFilter(status)}
          />
        ))}
      </div>
    </div>
  );
}

function RecruitmentSearchInput({
  search,
  setSearch,
  t,
}: {
  search: string;
  setSearch: (value: string) => void;
  t: Translation;
}) {
  return (
    <div className="relative flex-1 min-w-50">
      <Filter className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
      <input
        type="text"
        aria-label={t("hr.search_positions", "Search positions...")}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder={t("hr.search_positions", "Search positions...")}
        className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
      />
    </div>
  );
}

function RecruitmentStatusFilterButton({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`px-3 py-2 rounded-full text-xs font-medium transition-all ${
        active
          ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
          : "bg-gray-100 text-gray-600 hover:bg-gray-200"
      }`}
    >
      {label}
    </button>
  );
}

function RecruitmentOpeningsList({ controller }: { controller: RecruitmentController }) {
  if (controller.openings.length === 0) {
    return <RecruitmentEmptyOpenings t={controller.t} />;
  }

  return (
    <div className="space-y-4">
      {controller.openings.map((job) => (
        <RecruitmentPostingCard
          key={job.id}
          job={job}
          openEdit={controller.openEdit}
          setDeleteTarget={controller.setDeleteTarget}
          setDetailTarget={controller.setDetailTarget}
          t={controller.t}
        />
      ))}
    </div>
  );
}

function RecruitmentEmptyOpenings({ t }: { t: Translation }) {
  return (
    <div className="py-20 text-center text-gray-500 border border-dashed rounded-3xl">
      <Briefcase className="w-12 h-12 mx-auto mb-4 opacity-20" />
      <p>{t("hr.no_openings", "No openings found")}</p>
    </div>
  );
}

function RecruitmentPostingCard({
  job,
  openEdit,
  setDeleteTarget,
  setDetailTarget,
  t,
}: {
  job: RecruitmentPosting;
  openEdit: (posting: RecruitmentPosting) => void;
  setDeleteTarget: (posting: RecruitmentPosting | null) => void;
  setDetailTarget: (posting: RecruitmentPosting | null) => void;
  t: Translation;
}) {
  return (
    <div className="p-6 bg-gray-50 rounded-2xl border border-gray-100 hover:border-indigo-200 transition-colors group">
      <div className="flex items-start justify-between gap-3 mb-3">
        <RecruitmentPostingIdentity job={job} t={t} />
        <RecruitmentPostingActions
          job={job}
          openEdit={openEdit}
          setDeleteTarget={setDeleteTarget}
          setDetailTarget={setDetailTarget}
          t={t}
        />
      </div>
      {job.description && (
        <p className="text-sm text-gray-600 mb-3 line-clamp-2">{job.description}</p>
      )}
      <RecruitmentPostingMeta job={job} t={t} />
    </div>
  );
}

function RecruitmentPostingIdentity({ job, t }: { job: RecruitmentPosting; t: Translation }) {
  return (
    <div className="flex items-start gap-4 min-w-0">
      <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-sm shrink-0">
        <Briefcase className="w-6 h-6 text-indigo-600" />
      </div>
      <div className="min-w-0">
        <h3 className="font-bold text-gray-900 truncate">{job.job_title}</h3>
        <p className="text-sm text-gray-500">
          {job.department || t("common.empty_dash", "-")}
          {job.salary_range ? ` ${t("common.separator", "-")} ${job.salary_range}` : ""}
        </p>
      </div>
    </div>
  );
}

function RecruitmentPostingActions({
  job,
  openEdit,
  setDeleteTarget,
  setDetailTarget,
  t,
}: {
  job: RecruitmentPosting;
  openEdit: (posting: RecruitmentPosting) => void;
  setDeleteTarget: (posting: RecruitmentPosting | null) => void;
  setDetailTarget: (posting: RecruitmentPosting | null) => void;
  t: Translation;
}) {
  return (
    <div className="flex items-center gap-2 shrink-0">
      <RecruitmentStatusBadge status={job.status} t={t} />
      <IconButton label={t("common.view", "View")} onClick={() => setDetailTarget(job)}>
        <Eye className="w-4 h-4" />
      </IconButton>
      <IconButton label={t("common.edit", "Edit")} onClick={() => openEdit(job)}>
        <Edit2 className="w-4 h-4" />
      </IconButton>
      <IconButton label={t("common.delete", "Delete")} onClick={() => setDeleteTarget(job)}>
        <Trash2 className="w-4 h-4" />
      </IconButton>
    </div>
  );
}

function IconButton({
  children,
  label,
  onClick,
}: {
  children: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-all"
      aria-label={label}
    >
      {children}
    </button>
  );
}

function RecruitmentStatusBadge({ status, t }: { status: RecruitmentStatus; t: Translation }) {
  return (
    <span className={`px-3 py-1 rounded-full text-xs font-medium border ${STATUS_STYLE[status]}`}>
      {t(`hr.status.${status}`, formatStatus(status))}
    </span>
  );
}

function RecruitmentPostingMeta({ job, t }: { job: RecruitmentPosting; t: Translation }) {
  return (
    <div className="flex items-center gap-4 text-xs text-gray-500 flex-wrap">
      <span className="flex items-center gap-1">
        <Calendar className="w-3 h-3" />
        {t("hr.posted", "Posted")} {formatDate(job.created_at, t("common.empty_dash", "-"))}
      </span>
      {job.deadline && (
        <span className="flex items-center gap-1">
          <Clock className="w-3 h-3" />
          {t("hr.deadline", "Deadline")}: {formatDate(job.deadline, t("common.empty_dash", "-"))}
        </span>
      )}
      {job.requirements && (
        <span className="flex items-center gap-1">
          <Users className="w-3 h-3" />
          {job.requirements.slice(0, 60)}
          {job.requirements.length > 60 ? "..." : ""}
        </span>
      )}
    </div>
  );
}

function RecruitmentUnavailablePanel({
  kind,
  stats,
  t,
}: {
  kind: "candidates" | "interviews";
  stats: RecruitmentStats;
  t: Translation;
}) {
  if (kind === "candidates") {
    return <RecruitmentCandidatesPanel stats={stats} t={t} />;
  }

  return <RecruitmentInterviewsPanel t={t} />;
}

function RecruitmentCandidatesPanel({ stats, t }: { stats: RecruitmentStats; t: Translation }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center py-20 text-center">
      <UserPlus className="w-16 h-16 text-gray-200 mb-6" />
      <h2 className="text-xl font-bold text-gray-900 mb-2">
        {t("hr.candidate_pipeline", "Candidate Pipeline")}
      </h2>
      <p className="text-gray-500 text-sm max-w-md mb-4">
        {t(
          "hr.candidate_pipeline_unavailable",
          "Candidate records are not configured in the current recruitment API.",
        )}
      </p>
      <span className="text-sm text-gray-400">
        {t("hr.open_positions", "Open Positions")}:{" "}
        <strong className="text-indigo-600">{stats.open}</strong>
      </span>
    </div>
  );
}

function RecruitmentInterviewsPanel({ t }: { t: Translation }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center py-20 text-center">
      <MessageSquare className="w-16 h-16 text-gray-200 mb-6" />
      <h2 className="text-xl font-bold text-gray-900 mb-2">
        {t("hr.interview_schedule", "Interview Schedule")}
      </h2>
      <p className="text-gray-500 text-sm max-w-md">
        {t(
          "hr.interviews_unavailable",
          "Interview records are not configured in the current recruitment API.",
        )}
      </p>
    </div>
  );
}

function RecruitmentDetailDrawer({ controller }: { controller: RecruitmentController }) {
  const posting = controller.detailTarget;

  if (!posting) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label={controller.t("common.close", "Close")}
        className="absolute inset-0 bg-black/30 cursor-default"
        onClick={() => controller.setDetailTarget(null)}
      />
      <aside className="relative w-full max-w-md bg-white h-full shadow-2xl overflow-y-auto">
        <RecruitmentDetailHeader
          posting={posting}
          setDetailTarget={controller.setDetailTarget}
          t={controller.t}
        />
        <div className="p-6 space-y-5">
          <RecruitmentDetailFacts posting={posting} t={controller.t} />
          <RecruitmentDetailBody posting={posting} t={controller.t} />
          <RecruitmentDetailActions controller={controller} posting={posting} />
        </div>
      </aside>
    </div>
  );
}

function RecruitmentDetailHeader({
  posting,
  setDetailTarget,
  t,
}: {
  posting: RecruitmentPosting;
  setDetailTarget: (posting: RecruitmentPosting | null) => void;
  t: Translation;
}) {
  return (
    <div className="p-6 border-b bg-linear-to-r from-indigo-600 to-purple-600 text-white">
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-lg font-bold">{t("hr.position_details", "Position Details")}</h2>
        <button
          type="button"
          onClick={() => setDetailTarget(null)}
          className="p-2 hover:bg-white/10 rounded-xl"
          aria-label={t("common.close", "Close")}
        >
          <X className="w-5 h-5" />
        </button>
      </div>
      <div className="text-xl font-bold">{posting.job_title}</div>
      <div className="text-white/70 text-sm mt-1">
        {posting.department || t("common.empty_dash", "-")}
      </div>
    </div>
  );
}

function RecruitmentDetailFacts({ posting, t }: { posting: RecruitmentPosting; t: Translation }) {
  return (
    <div className="grid grid-cols-2 gap-4 text-sm">
      <RecruitmentDetailFact label={t("common.status", "Status")}>
        <RecruitmentStatusBadge status={posting.status} t={t} />
      </RecruitmentDetailFact>
      <RecruitmentDetailFact label={t("hr.deadline", "Deadline")}>
        <span className="font-medium">
          {formatDate(posting.deadline, t("common.empty_dash", "-"))}
        </span>
      </RecruitmentDetailFact>
      <RecruitmentDetailFact label={t("hr.salary_range", "Salary Range")}>
        <span className="font-medium">{posting.salary_range || t("common.empty_dash", "-")}</span>
      </RecruitmentDetailFact>
      <RecruitmentDetailFact label={t("hr.posted", "Posted")}>
        <span className="font-medium">
          {formatDate(posting.created_at, t("common.empty_dash", "-"))}
        </span>
      </RecruitmentDetailFact>
    </div>
  );
}

function RecruitmentDetailFact({ children, label }: { children: ReactNode; label: string }) {
  return (
    <div>
      <span className="text-gray-400 text-xs uppercase block mb-1">{label}</span>
      {children}
    </div>
  );
}

function RecruitmentDetailBody({ posting, t }: { posting: RecruitmentPosting; t: Translation }) {
  return (
    <>
      {posting.description && (
        <RecruitmentDetailText
          label={t("hr.description", "Description")}
          text={posting.description}
        />
      )}
      {posting.requirements && (
        <RecruitmentDetailText
          label={t("hr.requirements", "Requirements")}
          text={posting.requirements}
        />
      )}
    </>
  );
}

function RecruitmentDetailText({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <span className="text-gray-400 text-xs uppercase block mb-1">{label}</span>
      <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded-xl whitespace-pre-wrap">{text}</p>
    </div>
  );
}

function RecruitmentDetailActions({
  controller,
  posting,
}: {
  controller: RecruitmentController;
  posting: RecruitmentPosting;
}) {
  return (
    <div className="flex gap-2 pt-2">
      <RecruitmentDetailActionButton
        className="bg-indigo-50 hover:bg-indigo-100 text-indigo-600"
        icon={<Edit2 className="w-4 h-4" />}
        label={controller.t("common.edit", "Edit")}
        onClick={() => {
          controller.openEdit(posting);
          controller.setDetailTarget(null);
        }}
      />
      <RecruitmentDetailActionButton
        className="bg-red-50 hover:bg-red-100 text-red-600"
        icon={<Trash2 className="w-4 h-4" />}
        label={controller.t("common.delete", "Delete")}
        onClick={() => {
          controller.setDeleteTarget(posting);
          controller.setDetailTarget(null);
        }}
      />
    </div>
  );
}

function RecruitmentDetailActionButton({
  className,
  icon,
  label,
  onClick,
}: {
  className: string;
  icon: ReactNode;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2 ${className}`}
    >
      {icon}
      {label}
    </button>
  );
}

function RecruitmentPositionModal({ controller }: { controller: RecruitmentController }) {
  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (controller.showModal) {
      titleInputRef.current?.focus();
    }
  }, [controller.showModal]);

  if (!controller.showModal) {
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label={controller.t("common.close", "Close")}
        className="absolute inset-0 bg-black/50 backdrop-blur-sm cursor-default"
        onClick={controller.closeModal}
      />
      <div className="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden max-h-[90vh] flex flex-col">
        <RecruitmentModalHeader controller={controller} />
        <form onSubmit={controller.handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          <RecruitmentFormFields controller={controller} titleInputRef={titleInputRef} />
          <RecruitmentModalFooter controller={controller} />
        </form>
      </div>
    </div>
  );
}

function RecruitmentModalHeader({ controller }: { controller: RecruitmentController }) {
  return (
    <div className="flex items-center justify-between p-6 border-b border-gray-100 shrink-0">
      <h2 className="text-lg font-bold text-gray-900">
        {controller.editTarget
          ? controller.t("hr.edit_position", "Edit Position")
          : controller.t("hr.new_position", "New Position")}
      </h2>
      <button
        type="button"
        onClick={controller.closeModal}
        className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
        aria-label={controller.t("common.close", "Close")}
      >
        <X className="w-5 h-5" />
      </button>
    </div>
  );
}

function RecruitmentFormFields({
  controller,
  titleInputRef,
}: {
  controller: RecruitmentController;
  titleInputRef: Ref<HTMLInputElement>;
}) {
  return (
    <>
      <RecruitmentTextInput
        id={FIELD_IDS.jobTitle}
        inputRef={titleInputRef}
        label={`${controller.t("hr.job_title", "Job Title")} *`}
        onChange={(value) => controller.updateForm("job_title", value)}
        placeholder={controller.t("hr.job_title_placeholder", "e.g. Math Teacher")}
        required
        value={controller.form.job_title}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <RecruitmentTextInput
          id={FIELD_IDS.department}
          label={controller.t("hr.department", "Department")}
          onChange={(value) => controller.updateForm("department", value)}
          placeholder={controller.t("hr.department_placeholder", "e.g. Science")}
          value={controller.form.department}
        />
        <RecruitmentStatusSelect controller={controller} />
      </div>
      <RecruitmentCompensationFields controller={controller} />
      <RecruitmentLongTextFields controller={controller} />
    </>
  );
}

function RecruitmentCompensationFields({ controller }: { controller: RecruitmentController }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      <RecruitmentTextInput
        id={FIELD_IDS.salaryRange}
        label={controller.t("hr.salary_range", "Salary Range")}
        onChange={(value) => controller.updateForm("salary_range", value)}
        placeholder={controller.t("hr.salary_placeholder", "e.g. 50000-70000")}
        value={controller.form.salary_range}
      />
      <RecruitmentTextInput
        id={FIELD_IDS.deadline}
        label={controller.t("hr.deadline", "Deadline")}
        onChange={(value) => controller.updateForm("deadline", value)}
        type="date"
        value={controller.form.deadline}
      />
    </div>
  );
}

function RecruitmentLongTextFields({ controller }: { controller: RecruitmentController }) {
  return (
    <>
      <RecruitmentTextarea
        id={FIELD_IDS.description}
        label={controller.t("hr.description", "Description")}
        onChange={(value) => controller.updateForm("description", value)}
        placeholder={controller.t("hr.description_placeholder", "Job description")}
        rows={3}
        value={controller.form.description}
      />
      <RecruitmentTextarea
        id={FIELD_IDS.requirements}
        label={controller.t("hr.requirements", "Requirements")}
        onChange={(value) => controller.updateForm("requirements", value)}
        placeholder={controller.t("hr.requirements_placeholder", "Qualifications")}
        rows={2}
        value={controller.form.requirements}
      />
    </>
  );
}

function RecruitmentTextInput({
  id,
  inputRef,
  label,
  onChange,
  placeholder,
  required,
  type = "text",
  value,
}: {
  id: string;
  inputRef?: Ref<HTMLInputElement>;
  label: string;
  onChange: (value: string) => void;
  placeholder?: string;
  required?: boolean;
  type?: "date" | "text";
  value: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1.5">
        {label}
      </label>
      <input
        id={id}
        ref={inputRef}
        type={type}
        required={required}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
      />
    </div>
  );
}

function RecruitmentStatusSelect({ controller }: { controller: RecruitmentController }) {
  const handleStatusChange = (value: string) => {
    const nextStatus = STATUS_OPTIONS.find((status) => status === value);

    if (nextStatus) {
      controller.updateForm("status", nextStatus);
    }
  };

  return (
    <div>
      <label htmlFor={FIELD_IDS.status} className="block text-sm font-medium text-gray-700 mb-1.5">
        {controller.t("common.status", "Status")}
      </label>
      <select
        id={FIELD_IDS.status}
        value={controller.form.status}
        onChange={(event) => handleStatusChange(event.target.value)}
        className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
      >
        {STATUS_OPTIONS.map((status) => (
          <option key={status} value={status}>
            {controller.t(`hr.status.${status}`, formatStatus(status))}
          </option>
        ))}
      </select>
    </div>
  );
}

function RecruitmentTextarea({
  id,
  label,
  onChange,
  placeholder,
  rows,
  value,
}: {
  id: string;
  label: string;
  onChange: (value: string) => void;
  placeholder: string;
  rows: number;
  value: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1.5">
        {label}
      </label>
      <textarea
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        rows={rows}
        placeholder={placeholder}
        className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none"
      />
    </div>
  );
}

function RecruitmentModalFooter({ controller }: { controller: RecruitmentController }) {
  return (
    <div className="flex justify-end gap-2 pt-2">
      <button
        type="button"
        onClick={controller.closeModal}
        className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
      >
        {controller.t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={controller.isPending}
        className="px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50"
      >
        {controller.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
        {controller.editTarget
          ? controller.t("common.update", "Update")
          : controller.t("common.create", "Create")}
      </button>
    </div>
  );
}

function RecruitmentDeleteConfirm({ controller }: { controller: RecruitmentController }) {
  const { deleteJob, deleteTarget, handleDelete, setDeleteTarget, t } = controller;

  return (
    <ConfirmModal
      isOpen={Boolean(deleteTarget)}
      title={t("hr.delete_position", "Delete Position")}
      message={t("hr.delete_position_confirm", "Are you sure you want to delete {{title}}?", {
        title: deleteTarget?.job_title ?? t("hr.position", "this position"),
      })}
      confirmLabel={t("common.delete", "Delete")}
      variant="danger"
      onConfirm={handleDelete}
      onCancel={() => setDeleteTarget(null)}
      loading={deleteJob.isPending}
    />
  );
}
