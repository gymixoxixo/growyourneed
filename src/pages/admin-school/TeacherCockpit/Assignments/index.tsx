import {
  Archive,
  Book,
  Clock,
  Edit3,
  FileText,
  Filter,
  Loader2,
  MoreVertical,
  Plus,
  Search,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  useAssignments,
  useDeleteAssignment,
  useUpdateAssignment,
} from "../../../../hooks/admin-school/useAssignments";
import type { Assignment } from "../../../../types";
import CreateAssignmentModal from "./CreateAssignmentModal";

export default function Assignments() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("Active");
  const [showModal, setShowModal] = useState(false);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const { data: assignments, isLoading, isError } = useAssignments();
  const updateAssignment = useUpdateAssignment();
  const deleteAssignment = useDeleteAssignment();
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const draftAssignments = useMemo(() => {
    if (!assignments) return [];
    return assignments.filter((a: Assignment) => a.status === "draft");
  }, [assignments]);

  const archivedAssignments = useMemo(() => {
    if (!assignments) return [];
    return assignments.filter((a: Assignment) => a.status === "closed");
  }, [assignments]);

  const renderContent = () => {
    switch (activeTab) {
      case "Drafts":
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h2 className="text-xl font-bold text-gray-900">
                {t("teacher.draft_assignments")}
              </h2>
              <button
                onClick={() => setShowModal(true)}
                className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors flex items-center gap-2"
              >
                <Plus className="w-4 h-4" />
                {t("teacher.new_draft")}
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 overflow-y-auto pb-4">
              {draftAssignments.length === 0 ? (
                <div className="col-span-full py-12 text-center text-gray-500 italic border border-dashed rounded-2xl">
                  No draft assignments
                </div>
              ) : (
                draftAssignments.map((draft: Assignment) => (
                  <div
                    key={draft.id}
                    className="bg-white border border-dashed border-gray-300 rounded-2xl p-5 hover:border-indigo-400 hover:bg-indigo-50/30 transition-all cursor-pointer group"
                  >
                    <div className="flex justify-between items-start mb-4">
                      <div className="w-10 h-10 rounded-xl bg-gray-100 text-gray-500 flex items-center justify-center group-hover:bg-indigo-100 group-hover:text-indigo-600 transition-colors">
                        <Edit3 className="w-5 h-5" />
                      </div>
                      <button
                        onClick={() => {
                          setEditingId(draft.id);
                          setEditTitle(draft.title);
                        }}
                        className="p-1.5 text-gray-400 hover:text-indigo-600 rounded-lg transition-colors"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                    </div>
                    {editingId === draft.id ? (
                      <div className="mb-3">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && editTitle.trim()) {
                              updateAssignment.mutate({
                                id: draft.id,
                                title: editTitle,
                              });
                              setEditingId(null);
                            }
                            if (e.key === "Escape") setEditingId(null);
                          }}
                          autoFocus
                          className="w-full px-3 py-1.5 border border-indigo-300 rounded-lg text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                        />
                        <div className="flex gap-2 mt-2">
                          <button
                            onClick={() => {
                              if (editTitle.trim())
                                updateAssignment.mutate({
                                  id: draft.id,
                                  title: editTitle,
                                });
                              setEditingId(null);
                            }}
                            className="text-xs font-medium text-emerald-600 hover:text-emerald-800"
                          >
                            {t("common.save")}
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            className="text-xs font-medium text-gray-400 hover:text-gray-600"
                          >
                            {t("common.cancel")}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <h3 className="font-bold text-gray-900 mb-1">
                        {draft.title}
                      </h3>
                    )}
                    <p className="text-sm text-indigo-600 font-medium mb-3">
                      {draft.course_id?.slice(0, 8)}
                    </p>
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <Clock className="w-3.5 h-3.5" />
                      {draft.due_date
                        ? new Date(draft.due_date).toLocaleDateString()
                        : "No due date"}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      case "Archived":
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h2 className="text-xl font-bold text-gray-900">
                {t("teacher.archived_assignments")}
              </h2>
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute inset-s-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search archives..."
                  className="ps-9 pe-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 w-64"
                />
              </div>
            </div>

            <div className="flex-1 min-h-0 overflow-auto border border-gray-100 rounded-2xl">
              <table className="w-full text-start border-collapse">
                <thead className="bg-gray-50/50 sticky top-0 z-10 backdrop-blur-sm">
                  <tr>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      Title
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      Course
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100">
                      Term
                    </th>
                    <th className="py-4 px-6 text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-100 text-end">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {archivedAssignments.length === 0 ? (
                    <tr className="hover:bg-gray-50/50 transition-colors group">
                      <td
                        colSpan={4}
                        className="py-12 text-center text-gray-500 italic"
                      >
                        {t("teacher.no_assignments")}
                      </td>
                    </tr>
                  ) : (
                    archivedAssignments.map((a: Assignment) => (
                      <tr
                        key={a.id}
                        className="hover:bg-gray-50/50 transition-colors group"
                      >
                        <td className="py-4 px-6 font-medium text-gray-900">
                          {a.title}
                        </td>
                        <td className="py-4 px-6 text-sm text-gray-500">
                          {a.course_id?.slice(0, 8)}
                        </td>
                        <td className="py-4 px-6 text-sm text-gray-500">
                          {a.due_date
                            ? new Date(a.due_date).toLocaleDateString()
                            : "—"}
                        </td>
                        <td className="py-4 px-6 text-end">
                          <button
                            onClick={() => {
                              updateAssignment.mutate({
                                id: a.id,
                                status: "active",
                              });
                            }}
                            className="text-xs font-medium text-indigo-600 hover:text-indigo-800"
                          >
                            {t("common.restore") || "Restore"}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        );
      case "Active":
      default:
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h2 className="text-xl font-bold text-gray-900">
                {t("teacher.active_assignments")}
              </h2>
              <div className="flex items-center gap-3">
                <button
                  onClick={() =>
                    setFilterStatus(filterStatus === "all" ? "active" : "all")
                  }
                  className={`flex items-center gap-2 px-3 py-2 border rounded-xl text-sm font-medium transition-colors ${filterStatus !== "all" ? "border-indigo-300 bg-indigo-50 text-indigo-700" : "border-gray-200 text-gray-700 hover:bg-gray-50"}`}
                >
                  <Filter className="w-4 h-4" />
                  {t("subnav.filter")}
                </button>
                <button
                  onClick={() => setShowModal(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  {t("teacher.create_assignment")}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 overflow-y-auto pb-4">
              {isLoading ? (
                <div className="col-span-full flex justify-center py-20">
                  <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
                </div>
              ) : assignments?.length === 0 ? (
                <div className="col-span-full py-12 text-center text-gray-500 italic border border-dashed rounded-2xl">
                  {t("teacher.no_assignments")}
                </div>
              ) : (
                assignments?.map((assignment: Assignment, _i: number) => (
                  <div
                    key={assignment.id}
                    className="bg-white border border-gray-200 rounded-2xl p-5 hover:border-indigo-300 hover:shadow-md transition-all group"
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div>
                          {editingId === assignment.id ? (
                            <div>
                              <input
                                type="text"
                                value={editTitle}
                                onChange={(e) => setEditTitle(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" && editTitle.trim()) {
                                    updateAssignment.mutate({
                                      id: assignment.id,
                                      title: editTitle,
                                    });
                                    setEditingId(null);
                                  }
                                  if (e.key === "Escape") setEditingId(null);
                                }}
                                autoFocus
                                className="w-full px-2 py-1 border border-indigo-300 rounded-lg text-sm font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                              />
                              <div className="flex gap-2 mt-1">
                                <button
                                  onClick={() => {
                                    if (editTitle.trim())
                                      updateAssignment.mutate({
                                        id: assignment.id,
                                        title: editTitle,
                                      });
                                    setEditingId(null);
                                  }}
                                  className="text-xs font-medium text-emerald-600 hover:text-emerald-800"
                                >
                                  {t("common.save")}
                                </button>
                                <button
                                  onClick={() => setEditingId(null)}
                                  className="text-xs font-medium text-gray-400 hover:text-gray-600"
                                >
                                  {t("common.cancel")}
                                </button>
                              </div>
                            </div>
                          ) : (
                            <h4 className="font-bold text-gray-900">
                              {assignment.title}
                            </h4>
                          )}
                          <p className="text-xs font-medium text-indigo-600">
                            Course: {assignment.course_id.slice(0, 8)}
                          </p>
                        </div>
                      </div>
                      <div className="relative">
                        <button
                          onClick={() =>
                            setOpenDropdownId(
                              openDropdownId === assignment.id
                                ? null
                                : assignment.id,
                            )
                          }
                          className="p-1.5 text-gray-400 hover:text-indigo-600 rounded-lg transition-colors"
                        >
                          <MoreVertical className="w-4 h-4" />
                        </button>
                        {openDropdownId === assignment.id && (
                          <>
                            <div
                              className="fixed inset-0 z-20"
                              onClick={() => setOpenDropdownId(null)}
                            />
                            <div className="absolute inset-e-0 top-full mt-1 z-30 bg-white border border-gray-200 rounded-xl shadow-lg py-1 w-44">
                              <button
                                onClick={() => {
                                  setEditingId(assignment.id);
                                  setEditTitle(assignment.title);
                                  setOpenDropdownId(null);
                                }}
                                className="w-full text-start px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                              >
                                <Edit3 className="w-4 h-4" /> Edit Title
                              </button>
                              <button
                                onClick={() => {
                                  updateAssignment.mutate({
                                    id: assignment.id,
                                    status: "closed",
                                  });
                                  setOpenDropdownId(null);
                                }}
                                className="w-full text-start px-4 py-2 text-sm text-amber-700 hover:bg-amber-50 flex items-center gap-2"
                              >
                                <Archive className="w-4 h-4" /> Close
                              </button>
                              <button
                                onClick={() => {
                                  setConfirmDeleteId(assignment.id);
                                  setOpenDropdownId(null);
                                }}
                                className="w-full text-start px-4 py-2 text-sm text-rose-700 hover:bg-rose-50 flex items-center gap-2 border-t border-gray-100"
                              >
                                <Archive className="w-4 h-4" /> Delete
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-sm">
                        <Clock className="w-4 h-4 text-gray-400" />
                        <span className="text-gray-600">
                          {t("teacher.due")}:{" "}
                          {assignment.due_date
                            ? new Date(assignment.due_date).toLocaleDateString()
                            : "—"}
                        </span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        );
    }
  };

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      {/* Pill Tabs */}
      <div className="flex items-center gap-2 shrink-0 overflow-x-auto">
        {(
          [
            { key: "Active", icon: Book, label: "Active" },
            { key: "Drafts", icon: Edit3, label: "Drafts" },
            { key: "Archived", icon: Archive, label: "Archived" },
          ] as const
        ).map((tab) => (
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
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Card */}
      <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden flex-1">
        {renderContent()}
      </div>
      <CreateAssignmentModal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
      />
      <ConfirmModal
        isOpen={!!confirmDeleteId}
        title="Delete Assignment"
        message="Are you sure you want to delete this assignment?"
        onConfirm={() => {
          if (confirmDeleteId)
            deleteAssignment.mutate(confirmDeleteId, {
              onSuccess: () => toast.success("Assignment deleted"),
              onError: () => toast.error("Failed to delete assignment"),
            });
          setConfirmDeleteId(null);
        }}
        onCancel={() => setConfirmDeleteId(null)}
      />
    </motion.div>
  );
}
