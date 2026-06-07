import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import type {
  StudentCollaborationEmptyResponse,
  StudentCollaborationGroup,
  StudentCollaborationGroupCreatePayload,
  StudentCollaborationGroupListResponse,
  StudentCollaborationGroupResponse,
  StudentCollaborationGroupUpdatePayload,
  StudentCollaborationTask,
  StudentCollaborationTaskCreatePayload,
  StudentCollaborationTaskListResponse,
  StudentCollaborationTaskResponse,
  StudentCollaborationTaskStatusPayload,
  StudentCollaborationTaskUpdatePayload,
} from "../../../shared/student-collaboration";
import apiClient from "../../lib/api-client";

export const STUDENT_COLLAB_GROUPS_QUERY_KEY = [
  "student-collaboration-groups",
] as const;

export const STUDENT_COLLAB_AVAILABLE_GROUPS_QUERY_KEY = [
  "student-collaboration-available-groups",
] as const;

export const STUDENT_COLLAB_TASKS_QUERY_KEY = [
  "student-collaboration-tasks",
] as const;

export type {
  StudentCollaborationEmptyResponse,
  StudentCollaborationGroup,
  StudentCollaborationGroupCreatePayload,
  StudentCollaborationGroupListResponse,
  StudentCollaborationGroupMemberRole,
  StudentCollaborationGroupResponse,
  StudentCollaborationGroupUpdatePayload,
  StudentCollaborationMutationResponse,
  StudentCollaborationTask,
  StudentCollaborationTaskCreatePayload,
  StudentCollaborationTaskListResponse,
  StudentCollaborationTaskResponse,
  StudentCollaborationTaskStatus,
  StudentCollaborationTaskStatusPayload,
  StudentCollaborationTaskUpdatePayload,
} from "../../../shared/student-collaboration";

export interface StudentCollaborationTaskCreateMutationPayload
  extends StudentCollaborationTaskCreatePayload {
  groupId: string;
}

export interface StudentCollaborationGroupUpdateMutationPayload
  extends StudentCollaborationGroupUpdatePayload {
  groupId: string;
}

export interface StudentCollaborationTaskStatusMutationPayload
  extends StudentCollaborationTaskStatusPayload {
  taskId: string;
}

export interface StudentCollaborationTaskUpdateMutationPayload
  extends StudentCollaborationTaskUpdatePayload {
  taskId: string;
}

function collaborationTasksQueryKey(groupId: string | null) {
  return [...STUDENT_COLLAB_TASKS_QUERY_KEY, groupId] as const;
}

function compareStudentCollaborationGroups(
  left: StudentCollaborationGroup,
  right: StudentCollaborationGroup,
) {
  const updatedAtComparison = right.updated_at.localeCompare(left.updated_at);
  if (updatedAtComparison !== 0) {
    return updatedAtComparison;
  }

  const createdAtComparison = right.created_at.localeCompare(left.created_at);
  return createdAtComparison === 0
    ? right.id.localeCompare(left.id)
    : createdAtComparison;
}

function compareNullableDateAsc(left: string | null, right: string | null) {
  if (left === right) {
    return 0;
  }
  if (left === null) {
    return -1;
  }
  if (right === null) {
    return 1;
  }
  return left.localeCompare(right);
}

function compareStudentCollaborationTasks(
  left: StudentCollaborationTask,
  right: StudentCollaborationTask,
) {
  const statusComparison = left.status.localeCompare(right.status);
  if (statusComparison !== 0) {
    return statusComparison;
  }

  const dueDateComparison = compareNullableDateAsc(
    left.due_date,
    right.due_date,
  );
  if (dueDateComparison !== 0) {
    return dueDateComparison;
  }

  const createdAtComparison = right.created_at.localeCompare(left.created_at);
  return createdAtComparison === 0
    ? right.id.localeCompare(left.id)
    : createdAtComparison;
}

function upsertStudentCollaborationGroup(
  currentGroups: StudentCollaborationGroup[] = [],
  group: StudentCollaborationGroup,
) {
  return [
    group,
    ...currentGroups.filter((currentGroup) => currentGroup.id !== group.id),
  ].sort(compareStudentCollaborationGroups);
}

function removeStudentCollaborationGroup(
  currentGroups: StudentCollaborationGroup[] = [],
  groupId: string,
) {
  return currentGroups.filter((group) => group.id !== groupId);
}

function upsertStudentCollaborationTask(
  currentTasks: StudentCollaborationTask[] = [],
  task: StudentCollaborationTask,
) {
  return [
    task,
    ...currentTasks.filter((currentTask) => currentTask.id !== task.id),
  ].sort(compareStudentCollaborationTasks);
}

function removeStudentCollaborationTask(
  currentTasks: StudentCollaborationTask[] = [],
  taskId: string,
) {
  return currentTasks.filter((task) => task.id !== taskId);
}

export function updateStudentCollaborationTaskCache(
  queryClient: QueryClient,
  updatedTask: StudentCollaborationTask,
) {
  queryClient.setQueryData<StudentCollaborationTask[]>(
    collaborationTasksQueryKey(updatedTask.group_id),
    (currentTasks) =>
      currentTasks
        ? upsertStudentCollaborationTask(currentTasks, updatedTask)
        : currentTasks,
  );
}

export function useStudentCollaborationGroups() {
  return useQuery<StudentCollaborationGroup[]>({
    queryKey: STUDENT_COLLAB_GROUPS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<StudentCollaborationGroupListResponse>(
          "/student/collaborate/groups",
        );
      return data.data;
    },
  });
}

export function useStudentAvailableCollaborationGroups() {
  return useQuery<StudentCollaborationGroup[]>({
    queryKey: STUDENT_COLLAB_AVAILABLE_GROUPS_QUERY_KEY,
    queryFn: async () => {
      const { data } =
        await apiClient.get<StudentCollaborationGroupListResponse>(
          "/student/collaborate/groups/available",
        );
      return data.data;
    },
  });
}

export function useStudentCollaborationTasks(groupId: string | null) {
  return useQuery<StudentCollaborationTask[]>({
    queryKey: collaborationTasksQueryKey(groupId),
    queryFn: async () => {
      if (!groupId) {
        throw new Error("Collaboration group ID is required.");
      }

      const { data } = await apiClient.get<StudentCollaborationTaskListResponse>(
        `/student/collaborate/groups/${groupId}/tasks`,
      );
      return data.data;
    },
    enabled: groupId !== null,
  });
}

export function useCreateStudentCollaborationGroup() {
  const queryClient = useQueryClient();
  return useMutation<
    StudentCollaborationGroup,
    Error,
    StudentCollaborationGroupCreatePayload
  >({
    mutationFn: async (payload) => {
      const { data } =
        await apiClient.post<StudentCollaborationGroupResponse>(
          "/student/collaborate/groups",
          payload,
        );
      return data.data;
    },
    onSuccess: (createdGroup) => {
      queryClient.setQueryData<StudentCollaborationGroup[]>(
        STUDENT_COLLAB_GROUPS_QUERY_KEY,
        (currentGroups) =>
          upsertStudentCollaborationGroup(currentGroups, createdGroup),
      );
      queryClient.setQueryData<StudentCollaborationGroup[]>(
        STUDENT_COLLAB_AVAILABLE_GROUPS_QUERY_KEY,
        (currentGroups) =>
          removeStudentCollaborationGroup(currentGroups, createdGroup.id),
      );
      queryClient.invalidateQueries({
        queryKey: STUDENT_COLLAB_GROUPS_QUERY_KEY,
      });
      queryClient.invalidateQueries({
        queryKey: STUDENT_COLLAB_AVAILABLE_GROUPS_QUERY_KEY,
      });
    },
  });
}

export function useJoinStudentCollaborationGroup() {
  const queryClient = useQueryClient();
  return useMutation<StudentCollaborationGroup, Error, string>({
    mutationFn: async (groupId) => {
      const { data } = await apiClient.post<StudentCollaborationGroupResponse>(
        `/student/collaborate/groups/${groupId}/join`,
        {},
      );
      return data.data;
    },
    onSuccess: (joinedGroup) => {
      queryClient.setQueryData<StudentCollaborationGroup[]>(
        STUDENT_COLLAB_GROUPS_QUERY_KEY,
        (currentGroups) =>
          upsertStudentCollaborationGroup(currentGroups, joinedGroup),
      );
      queryClient.setQueryData<StudentCollaborationGroup[]>(
        STUDENT_COLLAB_AVAILABLE_GROUPS_QUERY_KEY,
        (currentGroups) =>
          removeStudentCollaborationGroup(currentGroups, joinedGroup.id),
      );
      queryClient.invalidateQueries({
        queryKey: STUDENT_COLLAB_GROUPS_QUERY_KEY,
      });
      queryClient.invalidateQueries({
        queryKey: STUDENT_COLLAB_AVAILABLE_GROUPS_QUERY_KEY,
      });
    },
  });
}

export function useUpdateStudentCollaborationGroup() {
  const queryClient = useQueryClient();
  return useMutation<
    StudentCollaborationGroup,
    Error,
    StudentCollaborationGroupUpdateMutationPayload
  >({
    mutationFn: async ({ groupId, ...payload }) => {
      const { data } = await apiClient.patch<StudentCollaborationGroupResponse>(
        `/student/collaborate/groups/${groupId}`,
        payload,
      );
      return data.data;
    },
    onSuccess: (updatedGroup) => {
      queryClient.setQueryData<StudentCollaborationGroup[]>(
        STUDENT_COLLAB_GROUPS_QUERY_KEY,
        (currentGroups) =>
          upsertStudentCollaborationGroup(currentGroups, updatedGroup),
      );
      queryClient.setQueryData<StudentCollaborationGroup[]>(
        STUDENT_COLLAB_AVAILABLE_GROUPS_QUERY_KEY,
        (currentGroups) =>
          removeStudentCollaborationGroup(currentGroups, updatedGroup.id),
      );
      queryClient.invalidateQueries({
        queryKey: STUDENT_COLLAB_GROUPS_QUERY_KEY,
      });
      queryClient.invalidateQueries({
        queryKey: STUDENT_COLLAB_AVAILABLE_GROUPS_QUERY_KEY,
      });
      queryClient.invalidateQueries({
        queryKey: STUDENT_COLLAB_TASKS_QUERY_KEY,
      });
    },
  });
}

export function useDeleteStudentCollaborationGroup() {
  const queryClient = useQueryClient();
  return useMutation<StudentCollaborationEmptyResponse, Error, string>({
    mutationFn: async (groupId) => {
      const { data } = await apiClient.delete<StudentCollaborationEmptyResponse>(
        `/student/collaborate/groups/${groupId}`,
      );
      return data;
    },
    onSuccess: (_data, groupId) => {
      queryClient.setQueryData<StudentCollaborationGroup[]>(
        STUDENT_COLLAB_GROUPS_QUERY_KEY,
        (currentGroups) =>
          removeStudentCollaborationGroup(currentGroups, groupId),
      );
      queryClient.setQueryData<StudentCollaborationGroup[]>(
        STUDENT_COLLAB_AVAILABLE_GROUPS_QUERY_KEY,
        (currentGroups) =>
          removeStudentCollaborationGroup(currentGroups, groupId),
      );
      queryClient.setQueryData<StudentCollaborationTask[]>(
        collaborationTasksQueryKey(groupId),
        [],
      );
      queryClient.invalidateQueries({
        queryKey: STUDENT_COLLAB_GROUPS_QUERY_KEY,
      });
      queryClient.invalidateQueries({
        queryKey: STUDENT_COLLAB_AVAILABLE_GROUPS_QUERY_KEY,
      });
      queryClient.invalidateQueries({
        queryKey: STUDENT_COLLAB_TASKS_QUERY_KEY,
      });
    },
  });
}

export function useCreateStudentCollaborationTask() {
  const queryClient = useQueryClient();
  return useMutation<
    StudentCollaborationTask,
    Error,
    StudentCollaborationTaskCreateMutationPayload
  >({
    mutationFn: async ({ groupId, ...payload }) => {
      const { data } =
        await apiClient.post<StudentCollaborationTaskResponse>(
          `/student/collaborate/groups/${groupId}/tasks`,
          payload,
        );
      return data.data;
    },
    onSuccess: (createdTask, { groupId }) => {
      queryClient.setQueryData<StudentCollaborationTask[]>(
        collaborationTasksQueryKey(groupId),
        (currentTasks) =>
          upsertStudentCollaborationTask(currentTasks, createdTask),
      );
      queryClient.invalidateQueries({
        queryKey: collaborationTasksQueryKey(groupId),
      });
      queryClient.invalidateQueries({
        queryKey: STUDENT_COLLAB_GROUPS_QUERY_KEY,
      });
    },
  });
}

export function useUpdateStudentCollaborationTaskStatus() {
  const queryClient = useQueryClient();
  return useMutation<
    StudentCollaborationTask,
    Error,
    StudentCollaborationTaskStatusMutationPayload
  >({
    mutationFn: async ({ taskId, status }) => {
      const { data } = await apiClient.put<StudentCollaborationTaskResponse>(
        `/student/collaborate/tasks/${taskId}`,
        { status },
      );
      return data.data;
    },
    onSuccess: (updatedTask) => {
      updateStudentCollaborationTaskCache(queryClient, updatedTask);
      queryClient.invalidateQueries({
        queryKey: STUDENT_COLLAB_TASKS_QUERY_KEY,
      });
      queryClient.invalidateQueries({
        queryKey: STUDENT_COLLAB_GROUPS_QUERY_KEY,
      });
    },
  });
}

export function useUpdateStudentCollaborationTask() {
  const queryClient = useQueryClient();
  return useMutation<
    StudentCollaborationTask,
    Error,
    StudentCollaborationTaskUpdateMutationPayload
  >({
    mutationFn: async ({ taskId, ...payload }) => {
      const { data } = await apiClient.patch<StudentCollaborationTaskResponse>(
        `/student/collaborate/tasks/${taskId}`,
        payload,
      );
      return data.data;
    },
    onSuccess: (updatedTask) => {
      updateStudentCollaborationTaskCache(queryClient, updatedTask);
      queryClient.invalidateQueries({
        queryKey: STUDENT_COLLAB_TASKS_QUERY_KEY,
      });
      queryClient.invalidateQueries({
        queryKey: STUDENT_COLLAB_GROUPS_QUERY_KEY,
      });
    },
  });
}

export function useDeleteStudentCollaborationTask() {
  const queryClient = useQueryClient();
  return useMutation<StudentCollaborationEmptyResponse, Error, string>({
    mutationFn: async (taskId) => {
      const { data } = await apiClient.delete<StudentCollaborationEmptyResponse>(
        `/student/collaborate/tasks/${taskId}`,
      );
      return data;
    },
    onSuccess: (_data, taskId) => {
      queryClient.setQueriesData<StudentCollaborationTask[]>(
        { queryKey: STUDENT_COLLAB_TASKS_QUERY_KEY },
        (currentTasks) =>
          currentTasks
            ? removeStudentCollaborationTask(currentTasks, taskId)
            : currentTasks,
      );
      queryClient.invalidateQueries({
        queryKey: STUDENT_COLLAB_TASKS_QUERY_KEY,
      });
      queryClient.invalidateQueries({
        queryKey: STUDENT_COLLAB_GROUPS_QUERY_KEY,
      });
    },
  });
}
