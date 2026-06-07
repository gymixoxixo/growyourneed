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
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import { SummaryChipStrip } from "../../../../components/SummaryChipStrip";
import {
  useCreateRecruitment,
  useDeleteRecruitment,
  useRecruitment,
  useUpdateRecruitment,
  type CreateRecruitmentPayload,
  type Recruitment,
  type RecruitmentFilters,
  type RecruitmentStatus,
} from "../../../../hooks/admin-school/useRecruitment";
import { adminRecruitmentStatuses } from "../../../../../shared/admin-recruitment";

type RecruitmentTab = "openings" | "candidates" | "interviews";

interface RecruitmentFormState {
  job_title: string;
  department: string;
  status: RecruitmentStatus;
  description: string;
  requirements: string;
  salary_range: string;
  deadline: string;
}

const STATUS_OPTIONS = adminRecruitmentStatuses;

const STATUS_STYLE: Record<RecruitmentStatus, string> = {
  open: "bg-emerald-50 text-emerald-700 border-emerald-200",
  closed: "bg-gray-100 text-gray-600 border-gray-200",
  filled: "bg-blue-50 text-blue-700 border-blue-200",
  "on-hold": "bg-amber-50 text-amber-700 border-amber-200",
};

const emptyForm: RecruitmentFormState = {
  job_title: "",
  department: "",
  status: "open",
  description: "",
  requirements: "",
  salary_range: "",
  deadline: "",
};

function formFromPosting(posting: Recruitment): RecruitmentFormState {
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
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return date.toLocaleDateString();
}

function mutationErrorMessage(error: Error, fallback: string) {
  if (isAxiosError<{ message?: string }>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return fallback;
}

export default function Recruitment() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<RecruitmentTab>("openings");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<RecruitmentStatus | "all">(
    "all",
  );
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<Recruitment | null>(null);
  const [detailTarget, setDetailTarget] = useState<Recruitment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Recruitment | null>(null);
  const [form, setForm] = useState<RecruitmentFormState>(emptyForm);

  const overlayRef = useRef<HTMLDivElement>(null);
  const firstInputRef = useRef<HTMLInputElement>(null);

  const recruitmentFilters = useMemo<RecruitmentFilters>(
    () => ({
      status: statusFilter === "all" ? undefined : statusFilter,
      search: search.trim().length > 0 ? search.trim() : undefined,
    }),
    [search, statusFilter],
  );

  const openingsQuery = useRecruitment(recruitmentFilters);
  const statsQuery = useRecruitment();
  const createJob = useCreateRecruitment();
  const updateJob = useUpdateRecruitment();
  const deleteJob = useDeleteRecruitment();

  const openings = openingsQuery.data ?? [];
  const allOpenings = statsQuery.data ?? [];
  const isLoading = openingsQuery.isLoading || statsQuery.isLoading;
  const isError = openingsQuery.isError || statsQuery.isError;
  const isPending = createJob.isPending || updateJob.isPending;

  useEffect(() => {
    if (showModal) {
      firstInputRef.current?.focus();
    }
  }, [showModal]);

  const stats = useMemo(
    () => ({
      total: allOpenings.length,
      open: allOpenings.filter((posting) => posting.status === "open").length,
      filled: allOpenings.filter((posting) => posting.status === "filled").length,
      closed: allOpenings.filter((posting) => posting.status === "closed").length,
      onHold: allOpenings.filter((posting) => posting.status === "on-hold").length,
    }),
    [allOpenings],
  );

  const summaryItems = [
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

  const tabs = [
    { key: "openings", label: t("hr.openings", "Openings"), icon: Search },
    {
      key: "candidates",
      label: t("hr.candidates", "Candidates"),
      icon: UserPlus,
    },
    {
      key: "interviews",
      label: t("hr.interviews", "Interviews"),
      icon: MessageSquare,
    },
  ] satisfies Array<{
    key: RecruitmentTab;
    label: string;
    icon: typeof Search;
  }>;

  const openCreate = () => {
    setEditTarget(null);
    setForm(emptyForm);
    setShowModal(true);
  };

  const openEdit = (posting: Recruitment) => {
    setEditTarget(posting);
    setForm(formFromPosting(posting));
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditTarget(null);
    setForm(emptyForm);
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const title = form.job_title.trim();
    if (!title) {
      toast.error(t("hr.job_title_required", "Job title is required."));
      return;
    }

    const payload: CreateRecruitmentPayload = {
      job_title: title,
      department: form.department.trim(),
      status: form.status,
      description: form.description.trim(),
      requirements: form.requirements.trim(),
      salary_range: form.salary_range.trim(),
      deadline: form.deadline.trim(),
    };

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
      toast.error(
        error instanceof Error
          ? mutationErrorMessage(
              error,
              editTarget
                ? t("hr.position_update_failed", "Failed to update position.")
                : t("hr.position_create_failed", "Failed to create position."),
            )
          : t("hr.position_save_failed", "Failed to save position."),
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const deletedId = await deleteJob.mutateAsync(deleteTarget.id);
      toast.success(t("hr.position_deleted", "Position deleted."));
      if (detailTarget?.id === deletedId) {
        setDetailTarget(null);
      }
      setDeleteTarget(null);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? mutationErrorMessage(
              error,
              t("hr.position_delete_failed", "Failed to delete position."),
            )
          : t("hr.position_delete_failed", "Failed to delete position."),
      );
    }
  };

  if (isError) {
    return (
      <ErrorState
        message={t("hr.recruitment_load_failed", "Failed to load recruitment.")}
        onRetry={() => {
          void openingsQuery.refetch();
          void statsQuery.refetch();
        }}
      />
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-3 md:gap-4"
    >
      <SummaryChipStrip items={summaryItems} />

      <div className="flex items-center gap-2 shrink-0 flex-wrap">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-medium transition-all ${
              activeTab === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "bg-white text-gray-600 hover:bg-gray-50 border border-gray-200"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex-1 bg-white rounded-2xl border border-gray-100/80 p-4 md:p-6 xl:p-8 shadow-sm flex flex-col min-h-0 overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
          </div>
        ) : activeTab === "openings" ? (
          <>
            <div className="flex items-center justify-between gap-3 mb-4 shrink-0">
              <div>
                <h1 className="text-xl font-black text-gray-900">
                  {t("hr.recruitment", "Recruitment")}
                </h1>
                <p className="text-gray-500 mt-1 text-sm">
                  {t("hr.manage_openings", "Manage job openings")}
                </p>
              </div>
              <button
                onClick={openCreate}
                className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
              >
                <Plus className="w-4 h-4" />
                {t("hr.new_position", "New Position")}
              </button>
            </div>

            <div className="flex gap-2 mb-5 shrink-0 flex-wrap">
              <div className="relative flex-1 min-w-50">
                <Filter className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder={t("hr.search_positions", "Search positions...")}
                  className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                />
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={() => setStatusFilter("all")}
                  className={`px-3 py-2 rounded-full text-xs font-medium transition-all ${
                    statusFilter === "all"
                      ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                      : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                  }`}
                >
                  {t("common.all", "All")}
                </button>
                {STATUS_OPTIONS.map((status) => (
                  <button
                    key={status}
                    onClick={() => setStatusFilter(status)}
                    className={`px-3 py-2 rounded-full text-xs font-medium transition-all ${
                      statusFilter === status
                        ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                        : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                    }`}
                  >
                    {t(`hr.status.${status}`, formatStatus(status))}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              {openings.map((job) => (
                <div
                  key={job.id}
                  className="p-6 bg-gray-50 rounded-2xl border border-gray-100 hover:border-indigo-200 transition-colors group"
                >
                  <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-start gap-4 min-w-0">
                      <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-sm shrink-0">
                        <Briefcase className="w-6 h-6 text-indigo-600" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-gray-900 truncate">
                          {job.job_title}
                        </h3>
                        <p className="text-sm text-gray-500">
                          {job.department || t("common.empty_dash", "-")}
                          {job.salary_range
                            ? ` ${t("common.separator", "-")} ${job.salary_range}`
                            : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-medium border ${STATUS_STYLE[job.status]}`}
                      >
                        {t(`hr.status.${job.status}`, formatStatus(job.status))}
                      </span>
                      <button
                        onClick={() => setDetailTarget(job)}
                        className="p-1.5 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-all"
                        aria-label={t("common.view", "View")}
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => openEdit(job)}
                        className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                        aria-label={t("common.edit", "Edit")}
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(job)}
                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
                        aria-label={t("common.delete", "Delete")}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  {job.description && (
                    <p className="text-sm text-gray-600 mb-3 line-clamp-2">
                      {job.description}
                    </p>
                  )}
                  <div className="flex items-center gap-4 text-xs text-gray-500 flex-wrap">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      {t("hr.posted", "Posted")}{" "}
                      {formatDate(job.created_at, t("common.empty_dash", "-"))}
                    </span>
                    {job.deadline && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {t("hr.deadline", "Deadline")}:{" "}
                        {formatDate(job.deadline, t("common.empty_dash", "-"))}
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
                </div>
              ))}
              {openings.length === 0 && (
                <div className="py-20 text-center text-gray-500 border border-dashed rounded-3xl">
                  <Briefcase className="w-12 h-12 mx-auto mb-4 opacity-20" />
                  <p>{t("hr.no_openings", "No openings found")}</p>
                </div>
              )}
            </div>
          </>
        ) : activeTab === "candidates" ? (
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
        ) : (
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
        )}
      </div>

      {detailTarget && (
        <div
          className="fixed inset-0 bg-black/30 z-50 flex justify-end"
          onClick={() => setDetailTarget(null)}
        >
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl overflow-y-auto"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="p-6 border-b bg-linear-to-r from-indigo-600 to-purple-600 text-white">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-bold">
                  {t("hr.position_details", "Position Details")}
                </h2>
                <button
                  onClick={() => setDetailTarget(null)}
                  className="p-2 hover:bg-white/10 rounded-xl"
                  aria-label={t("common.close", "Close")}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="text-xl font-bold">{detailTarget.job_title}</div>
              <div className="text-white/70 text-sm mt-1">
                {detailTarget.department || t("common.empty_dash", "-")}
              </div>
            </div>
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    {t("common.status", "Status")}
                  </span>
                  <span
                    className={`inline-flex px-2.5 py-1 rounded-full text-xs font-medium border ${STATUS_STYLE[detailTarget.status]}`}
                  >
                    {t(
                      `hr.status.${detailTarget.status}`,
                      formatStatus(detailTarget.status),
                    )}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    {t("hr.deadline", "Deadline")}
                  </span>
                  <span className="font-medium">
                    {formatDate(detailTarget.deadline, t("common.empty_dash", "-"))}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    {t("hr.salary_range", "Salary Range")}
                  </span>
                  <span className="font-medium">
                    {detailTarget.salary_range || t("common.empty_dash", "-")}
                  </span>
                </div>
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    {t("hr.posted", "Posted")}
                  </span>
                  <span className="font-medium">
                    {formatDate(detailTarget.created_at, t("common.empty_dash", "-"))}
                  </span>
                </div>
              </div>
              {detailTarget.description && (
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    {t("hr.description", "Description")}
                  </span>
                  <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded-xl whitespace-pre-wrap">
                    {detailTarget.description}
                  </p>
                </div>
              )}
              {detailTarget.requirements && (
                <div>
                  <span className="text-gray-400 text-xs uppercase block mb-1">
                    {t("hr.requirements", "Requirements")}
                  </span>
                  <p className="text-sm text-gray-700 bg-gray-50 p-3 rounded-xl whitespace-pre-wrap">
                    {detailTarget.requirements}
                  </p>
                </div>
              )}
              <div className="flex gap-2 pt-2">
                <button
                  onClick={() => {
                    openEdit(detailTarget);
                    setDetailTarget(null);
                  }}
                  className="flex-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-600 py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <Edit2 className="w-4 h-4" />
                  {t("common.edit", "Edit")}
                </button>
                <button
                  onClick={() => {
                    setDeleteTarget(detailTarget);
                    setDetailTarget(null);
                  }}
                  className="flex-1 bg-red-50 hover:bg-red-100 text-red-600 py-2.5 rounded-xl text-sm font-medium transition-colors flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  {t("common.delete", "Delete")}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showModal && (
        <div
          ref={overlayRef}
          onClick={(event) =>
            event.target === overlayRef.current && closeModal()
          }
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 shrink-0">
              <h2 className="text-lg font-bold text-gray-900">
                {editTarget
                  ? t("hr.edit_position", "Edit Position")
                  : t("hr.new_position", "New Position")}
              </h2>
              <button
                onClick={closeModal}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form
              onSubmit={handleSubmit}
              className="p-6 space-y-4 overflow-y-auto"
            >
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  {t("hr.job_title", "Job Title")} *
                </label>
                <input
                  ref={firstInputRef}
                  type="text"
                  required
                  value={form.job_title}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      job_title: event.target.value,
                    }))
                  }
                  placeholder={t("hr.job_title_placeholder", "e.g. Math Teacher")}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    {t("hr.department", "Department")}
                  </label>
                  <input
                    type="text"
                    value={form.department}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        department: event.target.value,
                      }))
                    }
                    placeholder={t("hr.department_placeholder", "e.g. Science")}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    {t("common.status", "Status")}
                  </label>
                  <select
                    value={form.status}
                    onChange={(event) => {
                      const nextStatus = STATUS_OPTIONS.find(
                        (status) => status === event.target.value,
                      );
                      if (!nextStatus) {
                        return;
                      }
                      setForm((current) => ({
                        ...current,
                        status: nextStatus,
                      }));
                    }}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  >
                    {STATUS_OPTIONS.map((status) => (
                      <option key={status} value={status}>
                        {t(`hr.status.${status}`, formatStatus(status))}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    {t("hr.salary_range", "Salary Range")}
                  </label>
                  <input
                    type="text"
                    value={form.salary_range}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        salary_range: event.target.value,
                      }))
                    }
                    placeholder={t("hr.salary_placeholder", "e.g. 50000-70000")}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    {t("hr.deadline", "Deadline")}
                  </label>
                  <input
                    type="date"
                    value={form.deadline}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        deadline: event.target.value,
                      }))
                    }
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  {t("hr.description", "Description")}
                </label>
                <textarea
                  value={form.description}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  rows={3}
                  placeholder={t("hr.description_placeholder", "Job description")}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  {t("hr.requirements", "Requirements")}
                </label>
                <textarea
                  value={form.requirements}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      requirements: event.target.value,
                    }))
                  }
                  rows={2}
                  placeholder={t("hr.requirements_placeholder", "Qualifications")}
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
                >
                  {t("common.cancel", "Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50"
                >
                  {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
                  {editTarget ? t("common.update", "Update") : t("common.create", "Create")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("hr.delete_position", "Delete Position")}
        message={t(
          "hr.delete_position_confirm",
          "Are you sure you want to delete {{title}}?",
          {
            title: deleteTarget?.job_title ?? t("hr.position", "this position"),
          },
        )}
        confirmLabel={t("common.delete", "Delete")}
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteJob.isPending}
      />
    </motion.div>
  );
}
