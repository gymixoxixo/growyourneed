import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface CollabGroup {
  id: string;
  name: string;
  description: string | null;
  course_id: string | null;
  course_name: string | null;
  created_by: string;
  member_count: number;
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface CollabTask {
  id: string;
  group_id: string;
  title: string;
  description: string | null;
  assigned_to: string | null;
  assigned_name: string | null;
  due_date: string | null;
  status: "todo" | "in-progress" | "done";
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface CreateGroupPayload {
  name: string;
  description?: string;
  course_id?: string;
}

interface CreateTaskPayload {
  groupId: string;
  title: string;
  description?: string;
  assigned_to?: string;
  due_date?: string;
}

interface UpdateTaskStatusPayload {
  taskId: string;
  status: "todo" | "in-progress" | "done";
}

export function useCollabGroups() {
  return useQuery<CollabGroup[]>({
    queryKey: ["student-collab-groups"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: CollabGroup[];
      }>("/student/collaborate/groups");
      return data.data ?? [];
    },
  });
}

export function useGroupTasks(groupId: string | null) {
  return useQuery<CollabTask[]>({
    queryKey: ["student-collab-tasks", groupId],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: CollabTask[];
      }>(`/student/collaborate/groups/${groupId}/tasks`);
      return data.data ?? [];
    },
    enabled: !!groupId,
  });
}

export function useCreateCollabGroup() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, Error, CreateGroupPayload>({
    mutationFn: async (payload) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>("/student/collaborate/groups", payload);
      return data.data;
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["student-collab-groups"] }),
  });
}

export function useCreateCollabTask() {
  const queryClient = useQueryClient();
  return useMutation<{ id: string }, Error, CreateTaskPayload>({
    mutationFn: async ({ groupId, ...payload }) => {
      const { data } = await apiClient.post<{
        status: string;
        data: { id: string };
      }>(`/student/collaborate/groups/${groupId}/tasks`, payload);
      return data.data;
    },
    onSuccess: (_data, { groupId }) =>
      queryClient.invalidateQueries({
        queryKey: ["student-collab-tasks", groupId],
      }),
  });
}

export function useUpdateTaskStatus() {
  const queryClient = useQueryClient();
  return useMutation<void, Error, UpdateTaskStatusPayload>({
    mutationFn: async ({ taskId, status }) => {
      await apiClient.put(`/student/collaborate/tasks/${taskId}`, { status });
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["student-collab-tasks"] }),
  });
}
