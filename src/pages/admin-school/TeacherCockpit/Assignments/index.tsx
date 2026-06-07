import {
  Archive,
  Book,
  Clock,
  Edit3,
  FileText,
  Loader2,
  MoreVertical,
  Plus,
  RotateCcw,
  Trash2,
  type LucideIcon,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  useAssignments,
  useDeleteAssignment,
  useUpdateAssignment,
} from "../../../../hooks/admin-school/useAssignments";
import type { Assignment, AssignmentStatus } from "../../../../types";
import CreateAssignmentModal from "./CreateAssignmentModal";

type AssignmentTab = "Active" | "Drafts" | "Archived";

const tabs: Array<{
  key: AssignmentTab;
  icon: LucideIcon;
  status: AssignmentStatus;
  labelKey: string;
  fallback: string;
}> = [
  {
    key: "Active",
    icon: Book,
    status: "active",
    labelKey: "common.active",
    fallback: "Active",
  },
  {
    key: "Drafts",
    icon: Edit3,
    status: "draft",
    labelKey: "teacher.drafts",
    fallback: "Drafts",
  },
  {
    key: "Archived",
    icon: Archive,
    status: "closed",
    labelKey: "teacher.archived",
    fallback: "Archived",
  },
];

function assignmentDueLabel(assignment: Assignment, fallback: string) {
  return assignment.due_date
    ? new Date(assignment.due_date).toLocaleDateString()
    : fallback;
}

function assignmentCourseLabel(assignment: Assignment) {
  if (assignment.course_name && assignment.course_code) {
    return `${assignment.course_name} (${assignment.course_code})`;
  }
  return (
    assignment.course_name ||
    assignment.course_code ||
    assignment.course_id.slice(0, 8)
  );
}

export default function Assignments() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<AssignmentTab>("Active");
  const [showModal, setShowModal] = useState(false);
  const [editAssignment, setEditAssignment] = useState<Assignment | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Assignment | null>(null);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  const activeAssignments = useAssignments({ status: "active" });
  const draftAssignments = useAssignments({ status: "draft" });
  const archivedAssignments = useAssignments({ status: "closed" });
  const updateAssignment = useUpdateAssignment();
  const deleteAssignment = useDeleteAssignment();

  const currentTab = tabs.find((tab) => tab.key === activeTab) ?? tabs[0];
  const currentQuery =
    currentTab.key === "Drafts"
      ? draftAssignments
      : currentTab.key === "Archived"
        ? archivedAssignments
        : activeAssignments;
  const assignments = currentQuery.data ?? [];
  const isError =
    activeAssignments.isError ||
    draftAssignments.isError ||
    archivedAssignments.isError;

  const tabCount = (tabKey: AssignmentTab) => {
    if (tabKey === "Drafts") return draftAssignments.data?.length ?? 0;
    if (tabKey === "Archived") return archivedAssignments.data?.length ?? 0;
    return activeAssignments.data?.length ?? 0;
  };

  const openCreate = () => {
    setEditAssignment(null);
    setShowModal(true);
  };

  const openEdit = (assignment: Assignment) => {
    setEditAssignment(assignment);
    setOpenDropdownId(null);
    setShowModal(true);
  };

  const closeModal = () => {
    setShowModal(false);
    setEditAssignment(null);
  };

  const updateStatus = (assignment: Assignment, status: AssignmentStatus) => {
    updateAssignment.mutate(
      { id: assignment.id, status },
      {
        onSuccess: () => {
          toast.success(t("teacher.assignment_updated", "Assignment updated"));
          setOpenDropdownId(null);
        },
        onError: () =>
          toast.error(
            t("teacher.assignment_save_failed", "Failed to save assignment"),
          ),
      },
    );
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    deleteAssignment.mutate(deleteTarget.id, {
      onSuccess: () => {
        toast.success(t("teacher.assignment_deleted", "Assignment deleted"));
        setDeleteTarget(null);
      },
      onError: () =>
        toast.error(
          t("teacher.assignment_delete_failed", "Failed to delete assignment"),
        ),
    });
  };

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      <div className="flex items-center gap-2 shrink-0 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {t(tab.labelKey, tab.fallback)}
            <span
              className={`rounded-full px-2 py-0.5 text-xs ${
                activeTab === tab.key
                  ? "bg-white/20 text-white"
                  : "bg-gray-100 text-gray-500"
              }`}
            >
              {tabCount(tab.key)}
            </span>
          </button>
        ))}
      </div>

      <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden flex-1">
        <div className="flex items-center justify-between mb-6 shrink-0">
          <div>
            <h2 className="text-xl font-bold text-gray-900">
              {currentTab.key === "Drafts"
                ? t("teacher.draft_assignments", "Draft Assignments")
                : currentTab.key === "Archived"
                  ? t("teacher.archived_assignments", "Archived Assignments")
                  : t("teacher.active_assignments", "Active Assignments")}
            </h2>
            <p className="mt-1 text-sm text-gray-500">
              {t(
                "teacher.assignments_status_subtitle",
                "Assignments are filtered by their real school status.",
              )}
            </p>
          </div>
          <button
            onClick={openCreate}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            {t("teacher.create_assignment", "Create Assignment")}
          </button>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 overflow-y-auto pb-4">
          {currentQuery.isLoading ? (
            <div className="col-span-full flex justify-center py-20">
              <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
            </div>
          ) : assignments.length === 0 ? (
            <div className="col-span-full py-12 text-center text-gray-500 italic border border-dashed rounded-2xl">
              {currentTab.key === "Drafts"
                ? t("teacher.no_draft_assignments", "No draft assignments")
                : currentTab.key === "Archived"
                  ? t(
                      "teacher.no_archived_assignments",
                      "No archived assignments",
                    )
                  : t("teacher.no_assignments", "No active assignments found")}
            </div>
          ) : (
            assignments.map((assignment) => (
              <article
                key={assignment.id}
                className="bg-white border border-gray-200 rounded-2xl p-5 hover:border-indigo-300 hover:shadow-md transition-all group"
              >
                <div className="flex justify-between items-start gap-4 mb-4">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                      <FileText className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <h3 className="font-bold text-gray-900 truncate">
                        {assignment.title}
                      </h3>
                      <p className="text-xs font-medium text-indigo-600 truncate">
                        {assignmentCourseLabel(assignment)}
                      </p>
                    </div>
                  </div>

                  <div className="relative shrink-0">
                    <button
                      onClick={() =>
                        setOpenDropdownId(
                          openDropdownId === assignment.id
                            ? null
                            : assignment.id,
                        )
                      }
                      className="p-1.5 text-gray-400 hover:text-indigo-600 rounded-lg transition-colors"
                      aria-label={t("common.actions", "Actions")}
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                    {openDropdownId === assignment.id && (
                      <>
                        <div
                          className="fixed inset-0 z-20"
                          onClick={() => setOpenDropdownId(null)}
                        />
                        <div className="absolute inset-e-0 top-full mt-1 z-30 bg-white border border-gray-200 rounded-xl shadow-lg py-1 w-48">
                          <button
                            onClick={() => openEdit(assignment)}
                            className="w-full text-start px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                          >
                            <Edit3 className="w-4 h-4" />
                            {t("common.edit", "Edit")}
                          </button>
                          {assignment.status !== "closed" ? (
                            <button
                              onClick={() => updateStatus(assignment, "closed")}
                              disabled={updateAssignment.isPending}
                              className="w-full text-start px-4 py-2 text-sm text-amber-700 hover:bg-amber-50 flex items-center gap-2 disabled:opacity-50"
                            >
                              <Archive className="w-4 h-4" />
                              {t("teacher.close_assignment", "Close")}
                            </button>
                          ) : (
                            <button
                              onClick={() => updateStatus(assignment, "active")}
                              disabled={updateAssignment.isPending}
                              className="w-full text-start px-4 py-2 text-sm text-indigo-700 hover:bg-indigo-50 flex items-center gap-2 disabled:opacity-50"
                            >
                              <RotateCcw className="w-4 h-4" />
                              {t("common.restore", "Restore")}
                            </button>
                          )}
                          <button
                            onClick={() => {
                              setDeleteTarget(assignment);
                              setOpenDropdownId(null);
                            }}
                            className="w-full text-start px-4 py-2 text-sm text-rose-700 hover:bg-rose-50 flex items-center gap-2 border-t border-gray-100"
                          >
                            <Trash2 className="w-4 h-4" />
                            {t("common.delete", "Delete")}
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </div>

                {assignment.description && (
                  <p className="mb-4 line-clamp-2 text-sm text-gray-500">
                    {assignment.description}
                  </p>
                )}

                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="flex items-center gap-2 text-gray-600">
                    <Clock className="w-4 h-4 text-gray-400" />
                    <span>
                      {t("teacher.due", "Due")}:{" "}
                      {assignmentDueLabel(
                        assignment,
                        t("teacher.no_due_date", "No due date"),
                      )}
                    </span>
                  </div>
                  <div className="text-end text-gray-600">
                    {t("teacher.max_score", "Max Score")}:{" "}
                    <span className="font-semibold text-gray-900">
                      {assignment.max_score ??
                        t("common.not_available", "N/A")}
                    </span>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      </div>

      <CreateAssignmentModal
        isOpen={showModal}
        onClose={closeModal}
        assignment={editAssignment}
      />
      <ConfirmModal
        isOpen={!!deleteTarget}
        title={t("teacher.delete_assignment", "Delete Assignment")}
        message={t(
          "teacher.delete_assignment_message",
          "This will permanently remove this assignment.",
        )}
        confirmLabel={t("common.delete", "Delete")}
        loading={deleteAssignment.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </motion.div>
  );
}
