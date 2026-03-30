import {
  Briefcase,
  Calendar,
  Clock,
  Edit2,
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
import { useEffect, useMemo, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  useCreateRecruitment,
  useDeleteRecruitment,
  useRecruitment,
  useUpdateRecruitment,
} from "../../../../hooks/admin-school/useRecruitment";
import type { Recruitment as RecruitmentRecord } from "../../../../types";

type RecTab = "openings" | "candidates" | "interviews";
const STATUS_OPTIONS = ["open", "closed", "filled", "draft"] as const;
const STATUS_STYLE: Record<string, string> = {
  open: "bg-emerald-50 text-emerald-700",
  closed: "bg-gray-100 text-gray-600",
  filled: "bg-blue-50 text-blue-700",
  draft: "bg-amber-50 text-amber-700",
};

export default function Recruitment() {
  const { t } = useTranslation();
  const { data: openings, isLoading, isError } = useRecruitment();
  const createJob = useCreateRecruitment();
  const updateJob = useUpdateRecruitment();
  const deleteJob = useDeleteRecruitment();

  const [activeTab, setActiveTab] = useState<RecTab>("openings");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editTarget, setEditTarget] = useState<RecruitmentRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const [formTitle, setFormTitle] = useState("");
  const [formDept, setFormDept] = useState("");
  const [formStatus, setFormStatus] = useState("open");
  const [formDesc, setFormDesc] = useState("");
  const [formReqs, setFormReqs] = useState("");
  const [formSalary, setFormSalary] = useState("");
  const [formDeadline, setFormDeadline] = useState("");

  const overlayRef = useRef<HTMLDivElement>(null);
  const firstInputRef = useRef<HTMLInputElement>(null);

  const openCreate = () => {
    setEditTarget(null);
    setFormTitle("");
    setFormDept("");
    setFormStatus("open");
    setFormDesc("");
    setFormReqs("");
    setFormSalary("");
    setFormDeadline("");
    setShowModal(true);
  };
  const openEdit = (job: RecruitmentRecord) => {
    setEditTarget(job);
    setFormTitle(job.job_title);
    setFormDept(job.department || "");
    setFormStatus(job.status || "open");
    setFormDesc(job.description || "");
    setFormReqs(job.requirements || "");
    setFormSalary(job.salary_range || "");
    setFormDeadline(job.deadline || "");
    setShowModal(true);
  };

  useEffect(() => {
    if (showModal) setTimeout(() => firstInputRef.current?.focus(), 100);
  }, [showModal]);

  const filtered = (openings ?? []).filter((j: RecruitmentRecord) => {
    if (statusFilter && j.status !== statusFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        j.job_title.toLowerCase().includes(q) ||
        j.department?.toLowerCase().includes(q) ||
        j.description?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const stats = useMemo(
    () => ({
      total: openings?.length ?? 0,
      open:
        openings?.filter((j: RecruitmentRecord) => j.status === "open")
          .length ?? 0,
      filled:
        openings?.filter((j: RecruitmentRecord) => j.status === "filled")
          .length ?? 0,
      closed:
        openings?.filter((j: RecruitmentRecord) => j.status === "closed")
          .length ?? 0,
    }),
    [openings],
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      toast.error("Job title is required");
      return;
    }
    const payload = {
      job_title: formTitle,
      department: formDept || undefined,
      status: (formStatus || undefined) as
        | RecruitmentRecord["status"]
        | undefined,
      description: formDesc || undefined,
      requirements: formReqs || undefined,
      salary_range: formSalary || undefined,
      deadline: formDeadline || undefined,
    };
    if (editTarget) {
      updateJob.mutate(
        { id: editTarget.id, ...payload },
        {
          onSuccess: () => {
            setShowModal(false);
            toast.success("Position updated");
          },
          onError: () => toast.error("Failed to update"),
        },
      );
    } else {
      createJob.mutate(payload, {
        onSuccess: () => {
          setShowModal(false);
          toast.success("Position created");
        },
        onError: () => toast.error("Failed to create"),
      });
    }
  };

  const isPending = createJob.isPending || updateJob.isPending;
  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 gap-3 md:gap-4"
    >
      {/* Gradient Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 shrink-0">
        {[
          {
            label: "Positions",
            value: stats.total,
            icon: Briefcase,
            gradient: "from-indigo-500 to-indigo-600",
            shadow: "shadow-indigo-500/20",
          },
          {
            label: "Open",
            value: stats.open,
            icon: Search,
            gradient: "from-emerald-500 to-emerald-600",
            shadow: "shadow-emerald-500/20",
          },
          {
            label: "Filled",
            value: stats.filled,
            icon: Users,
            gradient: "from-blue-500 to-blue-600",
            shadow: "shadow-blue-500/20",
          },
          {
            label: "Closed",
            value: stats.closed,
            icon: Clock,
            gradient: "from-rose-500 to-rose-600",
            shadow: "shadow-rose-500/20",
          },
        ].map((card, i) => (
          <motion.div
            key={card.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
            className={`relative overflow-hidden rounded-2xl bg-linear-to-br ${card.gradient} p-4 md:p-5 text-white shadow-lg ${card.shadow} hover:-translate-y-0.5 transition-transform`}
          >
            <div className="absolute -top-4 -inset-e-4 w-20 h-20 rounded-full bg-white/10 blur-2xl" />
            <div className="relative flex items-center justify-between">
              <div>
                <p className="text-xs font-medium text-white/70 uppercase tracking-wider">
                  {card.label}
                </p>
                <p className="text-2xl md:text-3xl font-bold mt-1">
                  {card.value}
                </p>
              </div>
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
                <card.icon className="w-5 h-5" />
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Inline Tab Pills */}
      <div className="flex items-center gap-2 shrink-0">
        {[
          { key: "openings" as RecTab, label: t("hr.openings"), icon: Search },
          {
            key: "candidates" as RecTab,
            label: t("hr.candidates"),
            icon: UserPlus,
          },
          {
            key: "interviews" as RecTab,
            label: t("hr.interviews"),
            icon: MessageSquare,
          },
        ].map((tab) => (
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

      {/* Main Content Card */}
      <div className="flex-1 bg-white rounded-2xl border border-gray-100/80 p-4 md:p-6 xl:p-8 shadow-sm flex flex-col min-h-0 overflow-y-auto">
        {isLoading ? (
          <div className="flex items-center justify-center py-20">
            <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
          </div>
        ) : activeTab === "openings" ? (
          <>
            <div className="flex items-center justify-between mb-4 shrink-0">
              <h1 className="text-xl font-black text-gray-900">
                {t("hr.recruitment")}
              </h1>
              <button
                onClick={openCreate}
                className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 shadow-lg shadow-indigo-500/25 hover:-translate-y-0.5 transition-all"
              >
                <Plus className="w-4 h-4" /> New Position
              </button>
            </div>
            <p className="text-gray-500 mb-5 text-sm shrink-0">
              {t("hr.manage_openings")}
            </p>

            <div className="flex gap-2 mb-5 shrink-0 flex-wrap">
              <div className="relative flex-1 min-w-50">
                <Filter className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search positions..."
                  className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
                />
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setStatusFilter("")}
                  className={`px-3 py-2 rounded-full text-xs font-medium transition-all ${!statusFilter ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
                >
                  All
                </button>
                {STATUS_OPTIONS.map((s) => (
                  <button
                    key={s}
                    onClick={() => setStatusFilter(s)}
                    className={`px-3 py-2 rounded-full text-xs font-medium transition-all capitalize ${statusFilter === s ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              {filtered.map((job: RecruitmentRecord) => (
                <div
                  key={job.id}
                  className="p-6 bg-gray-50 rounded-2xl border border-gray-100 hover:border-indigo-200 transition-colors group"
                >
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-sm">
                        <Briefcase className="w-6 h-6 text-indigo-600" />
                      </div>
                      <div>
                        <h3 className="font-bold text-gray-900">
                          {job.job_title}
                        </h3>
                        <p className="text-sm text-gray-500">
                          {job.department}{" "}
                          {job.salary_range ? `• ${job.salary_range}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-3 py-1 rounded-full text-xs font-medium ${STATUS_STYLE[job.status] || "bg-gray-100 text-gray-600"}`}
                      >
                        {job.status.toUpperCase()}
                      </span>
                      <button
                        onClick={() => openEdit(job)}
                        className="opacity-0 group-hover:opacity-100 p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(job.id)}
                        className="opacity-0 group-hover:opacity-100 p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-all"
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
                  <div className="flex items-center gap-4 text-xs text-gray-500">
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3 h-3" />
                      Posted {new Date(job.created_at).toLocaleDateString()}
                    </span>
                    {job.deadline && (
                      <span className="flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Deadline: {new Date(job.deadline).toLocaleDateString()}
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
              {filtered.length === 0 && (
                <div className="py-20 text-center text-gray-500 italic border border-dashed rounded-3xl">
                  <Briefcase className="w-12 h-12 mx-auto mb-4 opacity-20" />
                  <p>{t("hr.no_openings")}</p>
                </div>
              )}
            </div>
          </>
        ) : activeTab === "candidates" ? (
          <div className="flex-1 flex flex-col items-center justify-center py-20 text-center">
            <UserPlus className="w-16 h-16 text-gray-200 mb-6" />
            <h2 className="text-xl font-bold text-gray-900 mb-2">
              Candidate Pipeline
            </h2>
            <p className="text-gray-500 text-sm max-w-md mb-4">
              Track candidates through the hiring process. Candidate tracking
              requires the Applicant Tracking module to be configured.
            </p>
            <span className="text-sm text-gray-400">
              Open Positions:{" "}
              <strong className="text-indigo-600">{stats.open}</strong>
            </span>
          </div>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center py-20 text-center">
            <MessageSquare className="w-16 h-16 text-gray-200 mb-6" />
            <h2 className="text-xl font-bold text-gray-900 mb-2">
              Interview Schedule
            </h2>
            <p className="text-gray-500 text-sm max-w-md">
              Upcoming interviews will appear here once candidates are advanced
              through the pipeline.
            </p>
          </div>
        )}
      </div>

      {showModal && (
        <div
          ref={overlayRef}
          onClick={(e) =>
            e.target === overlayRef.current && setShowModal(false)
          }
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm"
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-gray-100 shrink-0">
              <h2 className="text-lg font-bold text-gray-900">
                {editTarget ? "Edit Position" : "New Position"}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-full transition-colors"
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
                  Job Title *
                </label>
                <input
                  ref={firstInputRef}
                  type="text"
                  required
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Math Teacher"
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Department
                  </label>
                  <input
                    type="text"
                    value={formDept}
                    onChange={(e) => setFormDept(e.target.value)}
                    placeholder="e.g. Science"
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Status
                  </label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value)}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {s.charAt(0).toUpperCase() + s.slice(1)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Salary Range
                  </label>
                  <input
                    type="text"
                    value={formSalary}
                    onChange={(e) => setFormSalary(e.target.value)}
                    placeholder="e.g. $50k-$70k"
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1.5">
                    Deadline
                  </label>
                  <input
                    type="date"
                    value={formDeadline}
                    onChange={(e) => setFormDeadline(e.target.value)}
                    className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Description
                </label>
                <textarea
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  rows={3}
                  placeholder="Job description..."
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Requirements
                </label>
                <textarea
                  value={formReqs}
                  onChange={(e) => setFormReqs(e.target.value)}
                  rows={2}
                  placeholder="Qualifications..."
                  className="w-full px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all resize-none"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 rounded-xl hover:bg-gray-200 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isPending}
                  className="px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 rounded-xl hover:bg-indigo-700 transition-colors flex items-center gap-2 disabled:opacity-50"
                >
                  {isPending && <Loader2 className="w-4 h-4 animate-spin" />}{" "}
                  {editTarget ? "Update" : "Create"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Position"
        message="Are you sure you want to delete this job posting?"
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => {
          if (deleteTarget)
            deleteJob.mutate(deleteTarget, {
              onSuccess: () => {
                setDeleteTarget(null);
                toast.success("Position deleted");
              },
            });
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
