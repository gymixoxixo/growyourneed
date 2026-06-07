import { zodResolver } from "@hookform/resolvers/zod";
import {
  Edit3,
  Loader2,
  MessageCircle,
  Pencil,
  Plus,
  RefreshCw,
  Send,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { z } from "zod";
import ConfirmModal from "../../../components/ConfirmModal";
import {
  useCreateStudentDiscussionPost,
  useCreateStudentDiscussionReply,
  useDeleteStudentDiscussionPost,
  useStudentDiscussionPosts,
  useStudentDiscussionReplies,
  useStudentMyDiscussionPosts,
  useUpdateStudentDiscussionPost,
} from "../../../hooks/student/useStudentDiscussions";
import type {
  StudentDiscussionPost,
  StudentDiscussionPostUpdatePayload,
} from "../../../hooks/student/useStudentDiscussions";
import {
  useStudentCourses,
  type StudentCourse,
} from "../../../hooks/student/useStudentCourses";
import {
  studentDiscussionBodyMaxLength,
  studentDiscussionReplyBodyMaxLength,
  studentDiscussionTitleMaxLength,
} from "../../../../shared/student-discussions";

const createPostFormSchema = z.object({
  course_id: z.string().uuid(),
  title: z.string().trim().min(1).max(studentDiscussionTitleMaxLength),
  body: z.string().trim().min(1).max(studentDiscussionBodyMaxLength),
});

const replyFormSchema = z.object({
  body: z.string().trim().min(1).max(studentDiscussionReplyBodyMaxLength),
});

type CreatePostFormValues = z.infer<typeof createPostFormSchema>;
type ReplyFormValues = z.infer<typeof replyFormSchema>;
interface EditPostFormValues {
  title: string;
  body: string;
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function initialsFor(name: string) {
  const initials = name
    .trim()
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return initials || "?";
}

function courseLabel(course: StudentCourse) {
  return course.code ? `${course.name} (${course.code})` : course.name;
}

function activeStudentCourses(courses: StudentCourse[]) {
  return courses.filter(
    (course) =>
      course.status === "active" && course.enrollment_status === "active",
  );
}

function emptyCreatePostDefaults(courseId: string): CreatePostFormValues {
  return {
    course_id: courseId,
    title: "",
    body: "",
  };
}

function emptyReplyDefaults(): ReplyFormValues {
  return {
    body: "",
  };
}

function editPostDefaults(post: StudentDiscussionPost): EditPostFormValues {
  return {
    title: post.title,
    body: post.body,
  };
}

function toUpdatePostPayload(
  post: StudentDiscussionPost,
  values: EditPostFormValues,
): StudentDiscussionPostUpdatePayload {
  const body = values.body.trim();
  if (post.parent_id !== null) {
    return { body };
  }

  return {
    title: values.title.trim(),
    body,
  };
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs font-semibold text-red-600">{message}</p>;
}

function LoadingBlock() {
  return (
    <div className="flex justify-center py-16">
      <Loader2 className="h-7 w-7 animate-spin text-indigo-500" />
    </div>
  );
}

function ErrorState({
  title,
  onRetry,
}: {
  title: string;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-red-100 bg-red-50 px-6 py-14 text-center">
      <MessageCircle className="h-10 w-10 text-red-300" />
      <p className="text-sm font-semibold text-red-800">{title}</p>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-red-700 shadow-sm hover:bg-red-100"
      >
        <RefreshCw className="h-4 w-4" />
        {t("common.retry", "Retry")}
      </button>
    </div>
  );
}

function EmptyState({
  icon,
  title,
  hint,
}: {
  icon: "all" | "mine";
  title: string;
  hint: string;
}) {
  const Icon = icon === "mine" ? Edit3 : MessageCircle;
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-gray-100 bg-white px-6 py-16 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50">
        <Icon className="h-7 w-7 text-indigo-400" />
      </div>
      <p className="text-sm font-semibold text-gray-700">{title}</p>
      <p className="max-w-sm text-xs text-gray-500">{hint}</p>
    </div>
  );
}

function ThreadPanel({ postId }: { postId: string }) {
  const { t } = useTranslation();
  const {
    data: replies = [],
    isLoading,
    isError,
    refetch,
  } = useStudentDiscussionReplies(postId);
  const createReply = useCreateStudentDiscussionReply();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ReplyFormValues>({
    resolver: zodResolver(replyFormSchema),
    defaultValues: emptyReplyDefaults(),
  });
  const isSaving = createReply.isPending || isSubmitting;

  const onSubmit = handleSubmit(async (values) => {
    try {
      await createReply.mutateAsync({
        parentId: postId,
        body: values.body.trim(),
      });
      reset(emptyReplyDefaults());
      toast.success(t("student.discussions.reply_posted", "Reply posted"));
    } catch {
      toast.error(
        t("student.discussions.reply_failed", "Could not post reply"),
      );
    }
  });

  return (
    <div className="mt-4 rounded-2xl border border-indigo-100 bg-indigo-50/50 p-3">
      {isLoading && (
        <div className="flex justify-center py-6">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-500" />
        </div>
      )}

      {isError && (
        <div className="rounded-xl border border-red-100 bg-white p-4">
          <p className="text-sm font-semibold text-red-700">
            {t("student.discussions.replies_load_failed", "Could not load replies")}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="mt-3 inline-flex items-center gap-2 rounded-xl bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
          >
            <RefreshCw className="h-4 w-4" />
            {t("common.retry", "Retry")}
          </button>
        </div>
      )}

      {!isLoading && !isError && replies.length === 0 && (
        <p className="rounded-xl bg-white px-3 py-4 text-sm text-gray-500">
          {t("student.discussions.no_replies", "No replies yet")}
        </p>
      )}

      {!isLoading && !isError && replies.length > 0 && (
        <div className="space-y-3">
          {replies.map((reply) => (
            <div key={reply.id} className="rounded-xl bg-white p-3">
              <div className="flex items-center justify-between gap-3">
                <p className="text-xs font-bold text-indigo-700">
                  {reply.author_name}
                </p>
                <p className="text-[11px] text-gray-400">
                  {formatDate(reply.created_at)}
                </p>
              </div>
              <p className="mt-2 whitespace-pre-line text-sm text-gray-700">
                {reply.body}
              </p>
            </div>
          ))}
        </div>
      )}

      <form onSubmit={onSubmit} className="mt-3">
        <label
          htmlFor={`reply-${postId}`}
          className="text-xs font-semibold text-gray-600"
        >
          {t("student.discussions.reply_label", "Reply")}
        </label>
        <div className="mt-2 flex gap-2">
          <textarea
            id={`reply-${postId}`}
            rows={2}
            {...register("body")}
            className="min-h-16 flex-1 resize-none rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
          />
          <button
            type="submit"
            disabled={isSaving}
            className="inline-flex h-16 items-center gap-2 rounded-xl bg-indigo-600 px-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
          >
            {isSaving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {t("student.discussions.reply", "Reply")}
          </button>
        </div>
        <FieldError
          message={
            errors.body
              ? t("student.discussions.form.reply_error", "Enter a reply")
              : undefined
          }
        />
      </form>
    </div>
  );
}

function PostCard({
  post,
  canEdit,
  canDelete,
  editing,
  deleting,
  onEdit,
  onDelete,
}: {
  post: StudentDiscussionPost;
  canEdit?: boolean;
  canDelete?: boolean;
  editing?: boolean;
  deleting?: boolean;
  onEdit?: (post: StudentDiscussionPost) => void;
  onDelete?: (post: StudentDiscussionPost) => void;
}) {
  const { t } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const showReplies = post.parent_id === null;

  return (
    <article className="overflow-hidden rounded-2xl border border-gray-100 bg-white shadow-sm">
      <div className="h-1 bg-indigo-500" />
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-1 gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
              {initialsFor(post.author_name)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                {post.course_name && (
                  <span className="rounded-full bg-indigo-50 px-2 py-1 text-[11px] font-semibold text-indigo-700">
                    {post.course_name}
                  </span>
                )}
                {post.parent_id !== null && (
                  <span className="rounded-full bg-gray-100 px-2 py-1 text-[11px] font-semibold text-gray-600">
                    {t("student.discussions.reply_badge", "Reply")}
                  </span>
                )}
              </div>
              <h3 className="mt-2 text-sm font-bold text-gray-900">
                {post.title}
              </h3>
              <p className="mt-1 text-xs text-gray-400">
                {t("student.discussions.byline", "{{author}} - {{date}}", {
                  author: post.author_name,
                  date: formatDate(post.created_at),
                })}
              </p>
              <p className="mt-3 whitespace-pre-line text-sm text-gray-700">
                {post.body}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            {showReplies && (
              <button
                type="button"
                onClick={() => setExpanded((value) => !value)}
                className={`rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
                  expanded
                    ? "bg-indigo-100 text-indigo-700"
                    : "bg-gray-100 text-gray-600 hover:bg-indigo-50 hover:text-indigo-700"
                }`}
              >
                {expanded
                  ? t("student.discussions.hide_replies", "Hide")
                  : t("student.discussions.show_replies", "Replies")}
              </button>
            )}
            {canEdit && onEdit && (
              <button
                type="button"
                onClick={() => onEdit(post)}
                disabled={editing}
                aria-label={t("student.discussions.edit_post", "Edit post")}
                className="rounded-xl p-2 text-indigo-400 hover:bg-indigo-50 hover:text-indigo-600 disabled:opacity-60"
              >
                {editing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Pencil className="h-4 w-4" />
                )}
              </button>
            )}
            {canDelete && onDelete && (
              <button
                type="button"
                onClick={() => onDelete(post)}
                disabled={deleting}
                aria-label={t(
                  "student.discussions.delete_post",
                  "Delete post",
                )}
                className="rounded-xl p-2 text-red-400 hover:bg-red-50 hover:text-red-600 disabled:opacity-60"
              >
                {deleting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="h-4 w-4" />
                )}
              </button>
            )}
          </div>
        </div>
        {expanded && <ThreadPanel postId={post.id} />}
      </div>
    </article>
  );
}

function EditPostModal({
  post,
  onClose,
}: {
  post: StudentDiscussionPost;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const updatePost = useUpdateStudentDiscussionPost();
  const isReply = post.parent_id !== null;
  const editPostFormSchema = useMemo(
    () =>
      z.object({
        title: isReply
          ? z.string()
          : z
              .string()
              .trim()
              .min(1)
              .max(studentDiscussionTitleMaxLength),
        body: z
          .string()
          .trim()
          .min(1)
          .max(
            isReply
              ? studentDiscussionReplyBodyMaxLength
              : studentDiscussionBodyMaxLength,
          ),
      }),
    [isReply],
  );
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<EditPostFormValues>({
    resolver: zodResolver(editPostFormSchema),
    defaultValues: editPostDefaults(post),
  });
  const isSaving = updatePost.isPending || isSubmitting;

  useEffect(() => {
    reset(editPostDefaults(post));
  }, [post, reset]);

  const submit = handleSubmit(async (values) => {
    try {
      await updatePost.mutateAsync({
        postId: post.id,
        ...toUpdatePostPayload(post, values),
      });
      toast.success(t("student.discussions.post_updated", "Post updated"));
      onClose();
    } catch {
      toast.error(
        t("student.discussions.post_update_failed", "Could not update post"),
      );
    }
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h3 className="font-semibold text-gray-800">
              {isReply
                ? t("student.discussions.edit_reply", "Edit reply")
                : t("student.discussions.edit_post", "Edit post")}
            </h3>
            <p className="mt-1 text-xs text-gray-500">
              {post.course_name ??
                t("student.discussions.course", "Course discussion")}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            aria-label={t("common.close", "Close")}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-60"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-4">
          {!isReply && (
            <div>
              <label
                htmlFor="discussion-edit-title"
                className="text-sm font-semibold text-gray-700"
              >
                {t("student.discussions.form.title", "Title")}
              </label>
              <input
                id="discussion-edit-title"
                type="text"
                maxLength={studentDiscussionTitleMaxLength}
                {...register("title")}
                className="mt-2 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
              />
              <FieldError
                message={
                  errors.title
                    ? t(
                        "student.discussions.form.title_error",
                        "Enter a title",
                      )
                    : undefined
                }
              />
            </div>
          )}

          <div>
            <label
              htmlFor="discussion-edit-body"
              className="text-sm font-semibold text-gray-700"
            >
              {isReply
                ? t("student.discussions.form.reply_body", "Reply")
                : t("student.discussions.form.body", "Post")}
            </label>
            <textarea
              id="discussion-edit-body"
              rows={5}
              maxLength={
                isReply
                  ? studentDiscussionReplyBodyMaxLength
                  : studentDiscussionBodyMaxLength
              }
              {...register("body")}
              className="mt-2 w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
            />
            <FieldError
              message={
                errors.body
                  ? t("student.discussions.form.body_error", "Enter a post")
                  : undefined
              }
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isSaving}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-gray-500 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-60"
            >
              {t("common.cancel", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSaving
                ? t("student.discussions.saving", "Saving")
                : t("student.discussions.save_changes", "Save changes")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function NewPostModal({
  courses,
  onClose,
}: {
  courses: StudentCourse[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const createPost = useCreateStudentDiscussionPost();
  const defaultCourseId = courses[0]?.id ?? "";
  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreatePostFormValues>({
    resolver: zodResolver(createPostFormSchema),
    defaultValues: emptyCreatePostDefaults(defaultCourseId),
  });
  const isSaving = createPost.isPending || isSubmitting;

  useEffect(() => {
    setValue("course_id", defaultCourseId, { shouldValidate: true });
  }, [defaultCourseId, setValue]);

  const onSubmit = handleSubmit(async (values) => {
    try {
      await createPost.mutateAsync({
        course_id: values.course_id,
        title: values.title.trim(),
        body: values.body.trim(),
      });
      reset(emptyCreatePostDefaults(defaultCourseId));
      toast.success(t("student.discussions.post_created", "Post created"));
      onClose();
    } catch {
      toast.error(
        t("student.discussions.post_create_failed", "Could not create post"),
      );
    }
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
      <div
        role="dialog"
        aria-modal="true"
        className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h3 className="font-semibold text-gray-800">
            {t("student.discussions.new_post", "New discussion post")}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={t("common.close", "Close")}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="discussion-course"
              className="text-sm font-semibold text-gray-700"
            >
              {t("student.discussions.form.course", "Course")}
            </label>
            <select
              id="discussion-course"
              {...register("course_id")}
              className="mt-2 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
            >
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {courseLabel(course)}
                </option>
              ))}
            </select>
            <FieldError
              message={
                errors.course_id
                  ? t(
                      "student.discussions.form.course_error",
                      "Choose an active course",
                    )
                  : undefined
              }
            />
          </div>

          <div>
            <label
              htmlFor="discussion-title"
              className="text-sm font-semibold text-gray-700"
            >
              {t("student.discussions.form.title", "Title")}
            </label>
            <input
              id="discussion-title"
              type="text"
              maxLength={studentDiscussionTitleMaxLength}
              {...register("title")}
              className="mt-2 w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
            />
            <FieldError
              message={
                errors.title
                  ? t("student.discussions.form.title_error", "Enter a title")
                  : undefined
              }
            />
          </div>

          <div>
            <label
              htmlFor="discussion-body"
              className="text-sm font-semibold text-gray-700"
            >
              {t("student.discussions.form.body", "Post")}
            </label>
            <textarea
              id="discussion-body"
              rows={5}
              maxLength={studentDiscussionBodyMaxLength}
              {...register("body")}
              className="mt-2 w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
            />
            <FieldError
              message={
                errors.body
                  ? t("student.discussions.form.body_error", "Enter a post")
                  : undefined
              }
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-sm font-semibold text-gray-500 hover:bg-gray-100 hover:text-gray-700"
            >
              {t("common.cancel", "Cancel")}
            </button>
            <button
              type="submit"
              disabled={isSaving || courses.length === 0}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              {isSaving
                ? t("student.discussions.posting", "Posting")
                : t("student.discussions.post", "Post")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function CourseFilter({
  courses,
  selectedCourseId,
  onChange,
}: {
  courses: StudentCourse[];
  selectedCourseId: string;
  onChange: (courseId: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <div className="min-w-0 sm:w-64">
      <label
        htmlFor="discussion-course-filter"
        className="text-xs font-semibold uppercase text-gray-500"
      >
        {t("student.discussions.filter.course", "Course")}
      </label>
      <select
        id="discussion-course-filter"
        value={selectedCourseId}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
      >
        <option value="">
          {t("student.discussions.filter.all_courses", "All active courses")}
        </option>
        {courses.map((course) => (
          <option key={course.id} value={course.id}>
            {courseLabel(course)}
          </option>
        ))}
      </select>
    </div>
  );
}

function AllDiscussionsView() {
  const { t } = useTranslation();
  const [showModal, setShowModal] = useState(false);
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const {
    data: courses = [],
    isLoading: coursesLoading,
    isError: coursesError,
    refetch: refetchCourses,
  } = useStudentCourses();
  const activeCourses = useMemo(() => activeStudentCourses(courses), [courses]);

  useEffect(() => {
    if (
      selectedCourseId &&
      !activeCourses.some((course) => course.id === selectedCourseId)
    ) {
      setSelectedCourseId("");
    }
  }, [activeCourses, selectedCourseId]);

  const {
    data: posts = [],
    isLoading: postsLoading,
    isError: postsError,
    refetch: refetchPosts,
  } = useStudentDiscussionPosts(selectedCourseId || undefined);

  return (
    <div className="p-4">
      <div className="mb-5 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 shadow-sm">
            <MessageCircle className="h-5 w-5 text-white" />
          </div>
          <div>
            <h2 className="font-bold text-gray-900">
              {t("student.discussions.all_title", "All discussions")}
            </h2>
            <p className="text-xs text-gray-400">
              {t("student.discussions.conversation_count", "{{count}} conversation(s)", {
                count: posts.length,
              })}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <CourseFilter
            courses={activeCourses}
            selectedCourseId={selectedCourseId}
            onChange={setSelectedCourseId}
          />
          <button
            type="button"
            onClick={() => setShowModal(true)}
            disabled={activeCourses.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-60"
          >
            <Plus className="h-4 w-4" />
            {t("student.discussions.new_post", "New post")}
          </button>
        </div>
      </div>

      {coursesError && (
        <div className="mb-4 rounded-2xl border border-amber-100 bg-amber-50 p-4">
          <p className="text-sm font-semibold text-amber-800">
            {t(
              "student.discussions.courses_load_failed",
              "Could not load courses",
            )}
          </p>
          <button
            type="button"
            onClick={() => void refetchCourses()}
            className="mt-3 inline-flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-100"
          >
            <RefreshCw className="h-4 w-4" />
            {t("common.retry", "Retry")}
          </button>
        </div>
      )}

      {!coursesLoading && !coursesError && activeCourses.length === 0 && (
        <div className="mb-4 rounded-2xl border border-gray-100 bg-gray-50 p-4 text-sm font-medium text-gray-600">
          {t(
            "student.discussions.no_active_courses",
            "No active course enrollment is available for posting.",
          )}
        </div>
      )}

      {postsLoading && <LoadingBlock />}

      {postsError && (
        <ErrorState
          title={t(
            "student.discussions.load_failed",
            "Could not load discussions",
          )}
          onRetry={() => void refetchPosts()}
        />
      )}

      {!postsLoading && !postsError && posts.length === 0 && (
        <EmptyState
          icon="all"
          title={t("student.discussions.empty_title", "No discussions yet")}
          hint={t(
            "student.discussions.empty_hint",
            "Start a course discussion when you have an active enrollment.",
          )}
        />
      )}

      {!postsLoading && !postsError && posts.length > 0 && (
        <div className="space-y-3">
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      )}

      {showModal && (
        <NewPostModal
          courses={activeCourses}
          onClose={() => setShowModal(false)}
        />
      )}
    </div>
  );
}

function MyPostsView() {
  const { t } = useTranslation();
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingPost, setEditingPost] = useState<StudentDiscussionPost | null>(
    null,
  );
  const [pendingDeletePost, setPendingDeletePost] =
    useState<StudentDiscussionPost | null>(null);
  const {
    data: posts = [],
    isLoading,
    isError,
    refetch,
  } = useStudentMyDiscussionPosts();
  const deletePost = useDeleteStudentDiscussionPost();

  const closeDeleteModal = () => {
    if (deletePost.isPending) return;
    setPendingDeletePost(null);
  };

  const confirmDelete = async () => {
    if (!pendingDeletePost || deletePost.isPending) return;

    setDeletingId(pendingDeletePost.id);
    try {
      await deletePost.mutateAsync(pendingDeletePost.id);
      toast.success(t("student.discussions.post_deleted", "Post deleted"));
      setPendingDeletePost(null);
    } catch {
      toast.error(
        t("student.discussions.post_delete_failed", "Could not delete post"),
      );
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="p-4">
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-violet-600 shadow-sm">
          <Edit3 className="h-5 w-5 text-white" />
        </div>
        <div>
          <h2 className="font-bold text-gray-900">
            {t("student.discussions.my_posts_title", "My posts")}
          </h2>
          <p className="text-xs text-gray-400">
            {t("student.discussions.post_count", "{{count}} post(s)", {
              count: posts.length,
            })}
          </p>
        </div>
      </div>

      {isLoading && <LoadingBlock />}

      {isError && (
        <ErrorState
          title={t(
            "student.discussions.my_posts_load_failed",
            "Could not load your posts",
          )}
          onRetry={() => void refetch()}
        />
      )}

      {!isLoading && !isError && posts.length === 0 && (
        <EmptyState
          icon="mine"
          title={t("student.discussions.no_my_posts", "You have no posts yet")}
          hint={t(
            "student.discussions.no_my_posts_hint",
            "Posts and replies you create in active courses will appear here.",
          )}
        />
      )}

      {!isLoading && !isError && posts.length > 0 && (
        <div className="space-y-3">
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              canEdit
              canDelete
              editing={editingPost?.id === post.id}
              deleting={deletingId === post.id}
              onEdit={setEditingPost}
              onDelete={setPendingDeletePost}
            />
          ))}
        </div>
      )}

      {editingPost && (
        <EditPostModal
          post={editingPost}
          onClose={() => setEditingPost(null)}
        />
      )}

      <ConfirmModal
        isOpen={pendingDeletePost !== null}
        title={t(
          "student.discussions.confirm_delete_title",
          "Delete discussion post",
        )}
        message={
          pendingDeletePost?.parent_id === null
            ? t(
                "student.discussions.confirm_delete_thread_message",
                'This will remove "{{title}}" and its replies.',
                { title: pendingDeletePost.title },
              )
            : t(
                "student.discussions.confirm_delete_reply_message",
                'This will remove "{{title}}" from your discussion posts.',
                { title: pendingDeletePost?.title ?? "" },
              )
        }
        confirmLabel={t(
          "student.discussions.confirm_delete",
          "Delete post",
        )}
        loading={deletePost.isPending || deletingId !== null}
        onConfirm={() => void confirmDelete()}
        onCancel={closeDeleteModal}
      />
    </div>
  );
}

export const studentDiscussionsViewKeys = ["all", "my-posts"] as const;
type StudentDiscussionsViewKey = (typeof studentDiscussionsViewKeys)[number];

const studentDiscussionsViewKeySet: ReadonlySet<string> = new Set(
  studentDiscussionsViewKeys,
);

function isStudentDiscussionsViewKey(
  value: string,
): value is StudentDiscussionsViewKey {
  return studentDiscussionsViewKeySet.has(value);
}

export default function StudentDiscussions() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const activeView = isStudentDiscussionsViewKey(slug) ? slug : null;

  useEffect(() => {
    if (!isStudentDiscussionsViewKey(slug)) {
      navigate("/s/discussions/all", { replace: true });
    }
  }, [slug, navigate]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full"
    >
      {activeView === "my-posts" ? (
        <MyPostsView />
      ) : activeView === "all" ? (
        <AllDiscussionsView />
      ) : null}
    </motion.div>
  );
}
