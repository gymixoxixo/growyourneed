import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
  StudentDiscussionEmptyResponse,
  StudentDiscussionMutationResponse,
  StudentDiscussionPost,
  StudentDiscussionPostCreatePayload,
  StudentDiscussionPostListResponse,
  StudentDiscussionPostResponse,
  StudentDiscussionPostUpdatePayload,
  StudentDiscussionReplyCreatePayload,
} from "../../../shared/student-discussions";
import apiClient from "../../lib/api-client";

export const STUDENT_DISCUSSIONS_QUERY_KEY = [
  "student-discussions",
] as const;

export const STUDENT_DISCUSSION_REPLIES_QUERY_KEY = [
  "student-discussion-replies",
] as const;

export const STUDENT_DISCUSSION_MY_POSTS_QUERY_KEY = [
  "student-discussions-mine",
] as const;

export type {
  StudentDiscussionEmptyResponse,
  StudentDiscussionMutationResponse,
  StudentDiscussionPost,
  StudentDiscussionPostCreatePayload,
  StudentDiscussionPostListResponse,
  StudentDiscussionPostResponse,
  StudentDiscussionPostUpdatePayload,
  StudentDiscussionReplyCreatePayload,
} from "../../../shared/student-discussions";

export interface StudentDiscussionReplyMutationPayload
  extends StudentDiscussionReplyCreatePayload {
  parentId: string;
}

export interface StudentDiscussionPostUpdateMutationPayload
  extends StudentDiscussionPostUpdatePayload {
  postId: string;
}

function discussionPostsQueryKey(courseId?: string) {
  return [...STUDENT_DISCUSSIONS_QUERY_KEY, courseId ?? "all"] as const;
}

function discussionRepliesQueryKey(postId: string | null) {
  return [...STUDENT_DISCUSSION_REPLIES_QUERY_KEY, postId] as const;
}

function compareNewestDiscussionPosts(
  left: StudentDiscussionPost,
  right: StudentDiscussionPost,
) {
  const createdAtComparison = right.created_at.localeCompare(left.created_at);
  return createdAtComparison === 0
    ? right.id.localeCompare(left.id)
    : createdAtComparison;
}

function compareOldestDiscussionReplies(
  left: StudentDiscussionPost,
  right: StudentDiscussionPost,
) {
  const createdAtComparison = left.created_at.localeCompare(right.created_at);
  return createdAtComparison === 0
    ? left.id.localeCompare(right.id)
    : createdAtComparison;
}

function upsertStudentDiscussionPost(
  currentPosts: StudentDiscussionPost[] = [],
  post: StudentDiscussionPost,
) {
  return [
    post,
    ...currentPosts.filter((currentPost) => currentPost.id !== post.id),
  ].sort(compareNewestDiscussionPosts);
}

function upsertStudentDiscussionReply(
  currentReplies: StudentDiscussionPost[] = [],
  reply: StudentDiscussionPost,
) {
  return [
    reply,
    ...currentReplies.filter((currentReply) => currentReply.id !== reply.id),
  ].sort(compareOldestDiscussionReplies);
}

function removeStudentDiscussionPost(
  currentPosts: StudentDiscussionPost[] = [],
  postId: string,
) {
  return currentPosts.filter(
    (post) => post.id !== postId && post.parent_id !== postId,
  );
}

export function useStudentDiscussionPosts(courseId?: string) {
  return useQuery<StudentDiscussionPost[]>({
    queryKey: discussionPostsQueryKey(courseId),
    queryFn: async () => {
      const params = new URLSearchParams();
      if (courseId) {
        params.set("course_id", courseId);
      }

      const path = params.size
        ? `/student/discussions?${params.toString()}`
        : "/student/discussions";
      const { data } =
        await apiClient.get<StudentDiscussionPostListResponse>(path);
      return data.data;
    },
  });
}

export function useStudentMyDiscussionPosts() {
  return useQuery<StudentDiscussionPost[]>({
    queryKey: STUDENT_DISCUSSION_MY_POSTS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<StudentDiscussionPostListResponse>(
          "/student/discussions/my-posts",
        );
      return data.data;
    },
  });
}

export function useStudentDiscussionReplies(postId: string | null) {
  return useQuery<StudentDiscussionPost[]>({
    queryKey: discussionRepliesQueryKey(postId),
    queryFn: async () => {
      if (!postId) {
        throw new Error("Discussion post ID is required.");
      }

      const { data } =
        await apiClient.get<StudentDiscussionPostListResponse>(
          `/student/discussions/${postId}/replies`,
        );
      return data.data;
    },
    enabled: postId !== null,
  });
}

export function useCreateStudentDiscussionPost() {
  const queryClient = useQueryClient();
  return useMutation<
    StudentDiscussionPost,
    Error,
    StudentDiscussionPostCreatePayload
  >({
    mutationFn: async (payload) => {
      const { data } =
        await apiClient.post<StudentDiscussionMutationResponse>(
          "/student/discussions",
          payload,
        );
      return data.data;
    },
    onSuccess: (createdPost) => {
      queryClient.setQueryData<StudentDiscussionPost[]>(
        discussionPostsQueryKey(),
        (currentPosts) =>
          upsertStudentDiscussionPost(currentPosts, createdPost),
      );
      queryClient.setQueryData<StudentDiscussionPost[]>(
        discussionPostsQueryKey(createdPost.course_id),
        (currentPosts) =>
          upsertStudentDiscussionPost(currentPosts, createdPost),
      );
      queryClient.setQueryData<StudentDiscussionPost[]>(
        STUDENT_DISCUSSION_MY_POSTS_QUERY_KEY,
        (currentPosts) =>
          upsertStudentDiscussionPost(currentPosts, createdPost),
      );
      queryClient.invalidateQueries({
        queryKey: STUDENT_DISCUSSIONS_QUERY_KEY,
      });
      queryClient.invalidateQueries({
        queryKey: STUDENT_DISCUSSION_MY_POSTS_QUERY_KEY,
      });
    },
  });
}

export function useCreateStudentDiscussionReply() {
  const queryClient = useQueryClient();
  return useMutation<
    StudentDiscussionPost,
    Error,
    StudentDiscussionReplyMutationPayload
  >({
    mutationFn: async ({ parentId, body }) => {
      const { data } =
        await apiClient.post<StudentDiscussionMutationResponse>(
          `/student/discussions/${parentId}/reply`,
          { body },
        );
      return data.data;
    },
    onSuccess: (createdReply, { parentId }) => {
      queryClient.setQueryData<StudentDiscussionPost[]>(
        discussionRepliesQueryKey(parentId),
        (currentReplies) =>
          upsertStudentDiscussionReply(currentReplies, createdReply),
      );
      queryClient.setQueryData<StudentDiscussionPost[]>(
        STUDENT_DISCUSSION_MY_POSTS_QUERY_KEY,
        (currentPosts) =>
          upsertStudentDiscussionPost(currentPosts, createdReply),
      );
      queryClient.invalidateQueries({
        queryKey: discussionRepliesQueryKey(parentId),
      });
      queryClient.invalidateQueries({
        queryKey: STUDENT_DISCUSSION_MY_POSTS_QUERY_KEY,
      });
    },
  });
}

export function useDeleteStudentDiscussionPost() {
  const queryClient = useQueryClient();
  return useMutation<StudentDiscussionEmptyResponse, Error, string>({
    mutationFn: async (postId) => {
      const { data } = await apiClient.delete<StudentDiscussionEmptyResponse>(
        `/student/discussions/${postId}`,
      );
      return data;
    },
    onSuccess: (_data, postId) => {
      queryClient.setQueriesData<StudentDiscussionPost[]>(
        { queryKey: STUDENT_DISCUSSIONS_QUERY_KEY },
        (currentPosts) => removeStudentDiscussionPost(currentPosts, postId),
      );
      queryClient.setQueriesData<StudentDiscussionPost[]>(
        { queryKey: STUDENT_DISCUSSION_REPLIES_QUERY_KEY },
        (currentReplies) => removeStudentDiscussionPost(currentReplies, postId),
      );
      queryClient.setQueryData<StudentDiscussionPost[]>(
        STUDENT_DISCUSSION_MY_POSTS_QUERY_KEY,
        (currentPosts) => removeStudentDiscussionPost(currentPosts, postId),
      );
      queryClient.invalidateQueries({
        queryKey: STUDENT_DISCUSSIONS_QUERY_KEY,
      });
      queryClient.invalidateQueries({
        queryKey: STUDENT_DISCUSSION_REPLIES_QUERY_KEY,
      });
      queryClient.invalidateQueries({
        queryKey: STUDENT_DISCUSSION_MY_POSTS_QUERY_KEY,
      });
    },
  });
}

export function useUpdateStudentDiscussionPost() {
  const queryClient = useQueryClient();
  return useMutation<
    StudentDiscussionPost,
    Error,
    StudentDiscussionPostUpdateMutationPayload
  >({
    mutationFn: async ({ postId, ...payload }) => {
      const { data } = await apiClient.put<StudentDiscussionPostResponse>(
        `/student/discussions/${postId}`,
        payload,
      );
      return data.data;
    },
    onSuccess: (updatedPost) => {
      if (updatedPost.parent_id === null) {
        queryClient.setQueryData<StudentDiscussionPost[]>(
          discussionPostsQueryKey(),
          (currentPosts) =>
            upsertStudentDiscussionPost(currentPosts, updatedPost),
        );
        queryClient.setQueryData<StudentDiscussionPost[]>(
          discussionPostsQueryKey(updatedPost.course_id),
          (currentPosts) =>
            upsertStudentDiscussionPost(currentPosts, updatedPost),
        );
      } else {
        queryClient.setQueryData<StudentDiscussionPost[]>(
          discussionRepliesQueryKey(updatedPost.parent_id),
          (currentReplies) =>
            upsertStudentDiscussionReply(currentReplies, updatedPost),
        );
      }
      queryClient.setQueryData<StudentDiscussionPost[]>(
        STUDENT_DISCUSSION_MY_POSTS_QUERY_KEY,
        (currentPosts) =>
          upsertStudentDiscussionPost(currentPosts, updatedPost),
      );
      queryClient.invalidateQueries({
        queryKey: STUDENT_DISCUSSIONS_QUERY_KEY,
      });
      queryClient.invalidateQueries({
        queryKey: STUDENT_DISCUSSION_REPLIES_QUERY_KEY,
      });
      queryClient.invalidateQueries({
        queryKey: STUDENT_DISCUSSION_MY_POSTS_QUERY_KEY,
      });
    },
  });
}

export function useDiscussions(courseId?: string) {
  return useStudentDiscussionPosts(courseId);
}

export function useMyDiscussionPosts() {
  return useStudentMyDiscussionPosts();
}

export function useDiscussionReplies(postId: string | null) {
  return useStudentDiscussionReplies(postId);
}

export function useCreateDiscussionPost() {
  return useCreateStudentDiscussionPost();
}

export function useReplyToPost() {
  return useCreateStudentDiscussionReply();
}

export function useDeleteDiscussionPost() {
  return useDeleteStudentDiscussionPost();
}

export function useUpdateDiscussionPost() {
  return useUpdateStudentDiscussionPost();
}
