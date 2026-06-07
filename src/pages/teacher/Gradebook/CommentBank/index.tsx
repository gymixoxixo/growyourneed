import {
  AlertCircle,
  Copy,
  Edit3,
  Loader2,
  MessageSquare,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { v4 as uuidv4 } from "uuid";
import ConfirmModal from "../../../../components/ConfirmModal";
import {
  teacherCommentBankCategories,
  teacherCommentBankPreferenceDefaults,
  type TeacherCommentBankCategory,
  type TeacherCommentBankEntry,
  type TeacherCommentBankPreference,
} from "../../../../../shared/teacher-message-preferences";
import {
  useTeacherCommentBank,
  useUpdateTeacherCommentBank,
} from "../../../../hooks/teacher/useTeacherCommentBank";

type CommentFilter = "all" | TeacherCommentBankCategory;

interface CommentForm {
  text: string;
  category: TeacherCommentBankCategory;
}

const emptyForm: CommentForm = {
  text: "",
  category: "positive",
};

const categoryConfig: Record<
  TeacherCommentBankCategory,
  { badge: string; gradient: string; accent: string }
> = {
  positive: {
    badge: "bg-emerald-100 text-emerald-700",
    gradient: "from-emerald-50",
    accent: "bg-emerald-500",
  },
  neutral: {
    badge: "bg-sky-100 text-sky-700",
    gradient: "from-sky-50",
    accent: "bg-sky-500",
  },
  improvement: {
    badge: "bg-amber-100 text-amber-700",
    gradient: "from-amber-50",
    accent: "bg-amber-500",
  },
  concern: {
    badge: "bg-red-100 text-red-700",
    gradient: "from-red-50",
    accent: "bg-red-500",
  },
};

function cloneCommentBank(
  preference: TeacherCommentBankPreference,
): TeacherCommentBankPreference {
  return {
    comments: preference.comments.map((comment) => ({ ...comment })),
  };
}

export default function CommentBank() {
  const { t } = useTranslation();
  const {
    data: savedCommentBank,
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useTeacherCommentBank();
  const updateCommentBank = useUpdateTeacherCommentBank();
  const [commentBank, setCommentBank] = useState<TeacherCommentBankPreference>(
    cloneCommentBank(teacherCommentBankPreferenceDefaults),
  );
  const [newComment, setNewComment] = useState<CommentForm>(emptyForm);
  const [filter, setFilter] = useState<CommentFilter>("all");
  const [editId, setEditId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<CommentForm>(emptyForm);
  const [commentToDelete, setCommentToDelete] =
    useState<TeacherCommentBankEntry | null>(null);

  useEffect(() => {
    if (savedCommentBank) {
      setCommentBank(cloneCommentBank(savedCommentBank));
    }
  }, [savedCommentBank]);

  const filteredComments = useMemo(
    () =>
      filter === "all"
        ? commentBank.comments
        : commentBank.comments.filter((comment) => comment.category === filter),
    [commentBank.comments, filter],
  );

  function persistCommentBank(
    nextCommentBank: TeacherCommentBankPreference,
    successMessage: string,
    onSuccess?: () => void,
  ) {
    updateCommentBank.mutate(nextCommentBank, {
      onSuccess: (updated) => {
        setCommentBank(cloneCommentBank(updated));
        toast.success(successMessage);
        onSuccess?.();
      },
      onError: () =>
        toast.error(
          t(
            "teacher.gradebook.commentBank.saveError",
            "Failed to save comments",
          ),
        ),
    });
  }

  function addComment() {
    const text = newComment.text.trim();

    if (!text) {
      toast.error(
        t(
          "teacher.gradebook.commentBank.commentRequired",
          "Comment text required",
        ),
      );
      return;
    }

    const nextCommentBank: TeacherCommentBankPreference = {
      comments: [
        ...commentBank.comments,
        {
          id: uuidv4(),
          text,
          category: newComment.category,
        },
      ],
    };

    persistCommentBank(
      nextCommentBank,
      t("teacher.gradebook.commentBank.added", "Comment added"),
      () => setNewComment(emptyForm),
    );
  }

  function deleteComment() {
    if (!commentToDelete) return;

    const nextCommentBank: TeacherCommentBankPreference = {
      comments: commentBank.comments.filter(
        (comment) => comment.id !== commentToDelete.id,
      ),
    };

    persistCommentBank(
      nextCommentBank,
      t("teacher.gradebook.commentBank.deleted", "Comment deleted"),
      () => setCommentToDelete(null),
    );
  }

  function startEdit(comment: TeacherCommentBankEntry) {
    setEditId(comment.id);
    setEditForm({
      text: comment.text,
      category: comment.category,
    });
  }

  function cancelEdit() {
    setEditId(null);
    setEditForm(emptyForm);
  }

  function saveEdit() {
    if (!editId) return;
    const text = editForm.text.trim();

    if (!text) {
      toast.error(
        t(
          "teacher.gradebook.commentBank.commentRequired",
          "Comment text required",
        ),
      );
      return;
    }

    const nextCommentBank: TeacherCommentBankPreference = {
      comments: commentBank.comments.map((comment) =>
        comment.id === editId
          ? {
              ...comment,
              text,
              category: editForm.category,
            }
          : comment,
      ),
    };

    persistCommentBank(
      nextCommentBank,
      t("teacher.gradebook.commentBank.updated", "Comment updated"),
      cancelEdit,
    );
  }

  function copyComment(text: string) {
    if (!navigator.clipboard) {
      toast.error(t("teacher.gradebook.commentBank.copyError", "Copy failed"));
      return;
    }

    navigator.clipboard
      .writeText(text)
      .then(() =>
        toast.success(t("teacher.gradebook.commentBank.copied", "Copied")),
      )
      .catch(() =>
        toast.error(t("teacher.gradebook.commentBank.copyError", "Copy failed")),
      );
  }

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-red-100 bg-white p-6 text-center shadow-sm">
          <AlertCircle className="mx-auto h-8 w-8 text-red-500" />
          <h1 className="mt-3 text-sm font-bold text-gray-900">
            {t(
              "teacher.gradebook.commentBank.errorTitle",
              "Comment bank unavailable",
            )}
          </h1>
          <p className="mt-1 text-xs text-gray-500">
            {t(
              "teacher.gradebook.commentBank.errorDescription",
              "Your reusable grading comments could not be loaded right now.",
            )}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
          >
            {isFetching ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RotateCcw className="h-4 w-4" />
            )}
            {t("common.retry", "Retry")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-purple-500 shadow-sm">
            <MessageSquare className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              {t("teacher.gradebook.commentBank.title", "Comment Bank")}
            </h1>
            <p className="text-xs text-gray-400">
              {t(
                "teacher.gradebook.commentBank.savedCount",
                "{{count}} saved comments",
                { count: commentBank.comments.length },
              )}
            </p>
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-gray-100 bg-linear-to-br from-purple-50/50 to-white p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-gray-700">
            {t(
              "teacher.gradebook.commentBank.addNewComment",
              "Add New Comment",
            )}
          </h2>
          <textarea
            value={newComment.text}
            onChange={(event) =>
              setNewComment((current) => ({
                ...current,
                text: event.target.value,
              }))
            }
            placeholder={t(
              "teacher.gradebook.commentBank.commentPlaceholder",
              "Enter comment text...",
            )}
            rows={3}
            className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={newComment.category}
              onChange={(event) =>
                setNewComment((current) => ({
                  ...current,
                  category: event.target.value as TeacherCommentBankCategory,
                }))
              }
              className="rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {teacherCommentBankCategories.map((category) => (
                <option key={category} value={category}>
                  {category}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={addComment}
              disabled={updateCommentBank.isPending}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
            >
              {updateCommentBank.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Plus className="h-4 w-4" />
              )}
              {t("teacher.gradebook.commentBank.add", "Add")}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(["all", ...teacherCommentBankCategories] as CommentFilter[]).map(
            (item) => (
              <button
                key={item}
                type="button"
                onClick={() => setFilter(item)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold capitalize transition-colors ${filter === item ? "bg-indigo-600 text-white" : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"}`}
              >
                {item}
              </button>
            ),
          )}
        </div>

        <div className="space-y-3">
          {filteredComments.length === 0 && (
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-gray-100 bg-linear-to-br from-purple-50 to-white py-16">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-purple-100">
                <MessageSquare className="h-7 w-7 text-purple-400" />
              </div>
              <p className="text-sm font-medium text-gray-500">
                {t(
                  "teacher.gradebook.commentBank.emptyCategory",
                  "No comments in this category",
                )}
              </p>
            </div>
          )}
          {filteredComments.map((comment) => {
            const cfg = categoryConfig[comment.category];
            const isEditing = editId === comment.id;

            return (
              <div
                key={comment.id}
                className={`overflow-hidden rounded-2xl border border-gray-100 bg-linear-to-br ${cfg.gradient} to-white transition-all duration-200 hover:shadow-md`}
              >
                <div className={`h-1 ${cfg.accent}`} />
                <div className="flex items-start justify-between gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <span
                      className={`mb-2 inline-block rounded-lg px-2.5 py-0.5 text-xs font-bold capitalize ${cfg.badge}`}
                    >
                      {comment.category}
                    </span>
                    {isEditing ? (
                      <div className="mt-1 space-y-2">
                        <textarea
                          value={editForm.text}
                          onChange={(event) =>
                            setEditForm((current) => ({
                              ...current,
                              text: event.target.value,
                            }))
                          }
                          rows={2}
                          className="w-full resize-none rounded-xl border border-indigo-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            value={editForm.category}
                            onChange={(event) =>
                              setEditForm((current) => ({
                                ...current,
                                category: event.target
                                  .value as TeacherCommentBankCategory,
                              }))
                            }
                            className="rounded-xl border border-gray-200 px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-300"
                          >
                            {teacherCommentBankCategories.map((category) => (
                              <option key={category} value={category}>
                                {category}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={saveEdit}
                            disabled={updateCommentBank.isPending}
                            className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                          >
                            {updateCommentBank.isPending ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Save className="h-3.5 w-3.5" />
                            )}
                            {t("common.save", "Save")}
                          </button>
                          <button
                            type="button"
                            onClick={cancelEdit}
                            disabled={updateCommentBank.isPending}
                            className="rounded-lg p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-50"
                            aria-label={t("common.cancel", "Cancel")}
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-gray-700">{comment.text}</p>
                    )}
                  </div>
                  {!isEditing && (
                    <div className="flex shrink-0 gap-1">
                      <button
                        type="button"
                        onClick={() => copyComment(comment.text)}
                        className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-white hover:text-indigo-600"
                        aria-label={t(
                          "teacher.gradebook.commentBank.copyComment",
                          "Copy comment",
                        )}
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => startEdit(comment)}
                        disabled={updateCommentBank.isPending}
                        className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-white hover:text-amber-600 disabled:opacity-50"
                        aria-label={t(
                          "teacher.gradebook.commentBank.editComment",
                          "Edit comment",
                        )}
                      >
                        <Edit3 className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setCommentToDelete(comment)}
                        disabled={updateCommentBank.isPending}
                        className="rounded-lg p-1.5 text-gray-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                        aria-label={t(
                          "teacher.gradebook.commentBank.deleteComment",
                          "Delete comment",
                        )}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <ConfirmModal
        isOpen={Boolean(commentToDelete)}
        title={t(
          "teacher.gradebook.commentBank.deleteTitle",
          "Delete comment",
        )}
        message={t(
          "teacher.gradebook.commentBank.deleteMessage",
          "This removes the selected reusable grading comment.",
        )}
        confirmLabel={t("common.delete", "Delete")}
        loading={updateCommentBank.isPending}
        onConfirm={deleteComment}
        onCancel={() => setCommentToDelete(null)}
      />
    </motion.div>
  );
}
