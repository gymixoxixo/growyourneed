import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface DiscussionPost {
  id: string;
  course_id: string;
  course_name: string | null;
  student_id: string;
  author_name: string;
  title: string;
  body: string;
  parent_id: string | null;
  likes: number;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface CreatePostPayload {
  course_id: string;
  title: string;
  body: string;
}

interface ReplyPayload {
  parentId: string;
  body: string;
}

export function useDiscussions(courseId?: string) {
  return useQuery<DiscussionPost[]>({
    queryKey: ["student-discussions", courseId],
    queryFn: async () => {
      const params = courseId ? `?course_id=${courseId}` : "";
      const { data } = await apiClient.get<{
        status: string;
        data: DiscussionPost[];
      }>(`/student/discussions${params}`);
      return data.data ?? [];
    },
  });
}

export function useMyDiscussionPosts() {
  return useQuery<DiscussionPost[]>({
    queryKey: ["student-discussions-mine"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: DiscussionPost[];
      }>("/student/discussions/my-posts");
      return data.data ?? [];
    },
  });
}

export function useDiscussionReplies(postId: string | null) {
  return useQuery<DiscussionPost[]>({
    queryKey: ["student-discussion-replies", postId],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: DiscussionPost[];
      }>(`/student/discussions/${postId}/replies`);
      return data.data ?? [];
    },
    enabled: !!postId,
  });
}

export function useCreateDiscussionPost() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, Error, CreatePostPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/student/discussions", payload);
      return data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["student-discussions"] });
      queryClient.invalidateQueries({ queryKey: ["student-discussions-mine"] });
    },
  });
}

export function useReplyToPost() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, Error, ReplyPayload>({
    mutationFn: async ({ parentId, body }) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>(`/student/discussions/${parentId}/reply`, { body });
      return data.data;
    },
    onSuccess: (_data, { parentId }) => {
      queryClient.invalidateQueries({
        queryKey: ["student-discussion-replies", parentId],
      });
    },
  });
}

export function useDeleteDiscussionPost() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, string>({
    mutationFn: async (postId) => {
      await apiClient.delete(`/student/discussions/${postId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["student-discussions"] });
      queryClient.invalidateQueries({ queryKey: ["student-discussions-mine"] });
    },
  });
}
