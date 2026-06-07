import { QueryClient } from "@tanstack/react-query";
import { describe, expect, it } from "vitest";
import {
  studentCollaborationGroupDescriptionMaxLength,
  studentCollaborationGroupMemberRoles,
  studentCollaborationGroupNameMaxLength,
  studentCollaborationTaskDescriptionMaxLength,
  studentCollaborationTaskStatuses,
  studentCollaborationTaskTitleMaxLength,
  type StudentCollaborationEmptyResponse,
  type StudentCollaborationGroup,
  type StudentCollaborationGroupListResponse,
  type StudentCollaborationGroupMemberRole,
  type StudentCollaborationGroupResponse,
  type StudentCollaborationGroupUpdatePayload,
  type StudentCollaborationMutationResponse,
  type StudentCollaborationTask,
  type StudentCollaborationTaskListResponse,
  type StudentCollaborationTaskResponse,
  type StudentCollaborationTaskUpdatePayload,
} from "../shared/student-collaboration";
import {
  STUDENT_COLLAB_AVAILABLE_GROUPS_QUERY_KEY,
  STUDENT_COLLAB_GROUPS_QUERY_KEY,
  STUDENT_COLLAB_TASKS_QUERY_KEY,
  updateStudentCollaborationTaskCache,
} from "../src/hooks/student/useStudentCollaboration";
import {
  studentCollaborationGroupCreateSchema,
  studentCollaborationGroupJoinSchema,
  studentCollaborationGroupListQuerySchema,
  studentCollaborationGroupParamsSchema,
  studentCollaborationGroupUpdateSchema,
  studentCollaborationTaskCreateSchema,
  studentCollaborationTaskParamsSchema,
  studentCollaborationTaskStatusSchema,
  studentCollaborationTaskUpdateSchema,
} from "../backend/validations";

const groupId = "11111111-1111-4111-8111-111111111111";
const taskId = "22222222-2222-4222-8222-222222222222";
const courseId = "33333333-3333-4333-8333-333333333333";
const studentId = "44444444-4444-4444-8444-444444444444";

function buildGroup(): StudentCollaborationGroup {
  return {
    id: groupId,
    name: "Science fair team",
    description: "Build the prototype together.",
    course_id: courseId,
    course_name: "Collaboration Science",
    created_by: studentId,
    current_member_role: "owner",
    member_count: 2,
    school_id: "school-1",
    created_at: "2026-06-04T10:00:00.000Z",
    updated_at: "2026-06-04T10:00:00.000Z",
  };
}

function buildTask(
  overrides: Partial<StudentCollaborationTask> = {},
): StudentCollaborationTask {
  return {
    id: taskId,
    group_id: groupId,
    title: "Draft the slides",
    description: "Include the test results.",
    assigned_to: studentId,
    assigned_name: "Collaboration Student",
    due_date: "2026-06-10",
    status: "todo",
    school_id: "school-1",
    created_at: "2026-06-04T10:00:00.000Z",
    updated_at: "2026-06-04T10:00:00.000Z",
    ...overrides,
  };
}

describe("student collaboration contracts", () => {
  it("keeps collaboration query keys, statuses, and envelopes shared", () => {
    expect(STUDENT_COLLAB_GROUPS_QUERY_KEY).toEqual([
      "student-collaboration-groups",
    ]);
    expect(STUDENT_COLLAB_AVAILABLE_GROUPS_QUERY_KEY).toEqual([
      "student-collaboration-available-groups",
    ]);
    expect(STUDENT_COLLAB_TASKS_QUERY_KEY).toEqual([
      "student-collaboration-tasks",
    ]);
    expect(Array.from(studentCollaborationTaskStatuses)).toEqual([
      "todo",
      "in-progress",
      "done",
    ]);
    expect(Array.from(studentCollaborationGroupMemberRoles)).toEqual([
      "owner",
      "member",
    ]);

    const group = buildGroup();
    const task = buildTask();
    const groupRole: StudentCollaborationGroupMemberRole = "owner";
    const groupListResponse = {
      status: "success",
      data: [group],
    } satisfies StudentCollaborationGroupListResponse;
    const groupResponse = {
      status: "success",
      data: group,
    } satisfies StudentCollaborationGroupResponse;
    const taskListResponse = {
      status: "success",
      data: [task],
    } satisfies StudentCollaborationTaskListResponse;
    const taskResponse = {
      status: "success",
      data: task,
    } satisfies StudentCollaborationTaskResponse;
    const groupMutationResponse = {
      status: "success",
      data: group,
    } satisfies StudentCollaborationMutationResponse;
    const taskMutationResponse = {
      status: "success",
      data: task,
    } satisfies StudentCollaborationMutationResponse;
    const emptyResponse = {
      status: "success",
      data: null,
    } satisfies StudentCollaborationEmptyResponse;

    expect(groupListResponse.data[0].member_count).toBe(2);
    expect(groupListResponse.data[0].current_member_role).toBe(groupRole);
    expect(groupResponse.data.id).toBe(groupId);
    expect(taskListResponse.data[0].status).toBe("todo");
    expect(taskResponse.data.id).toBe(taskId);
    expect(groupMutationResponse.data).toEqual(group);
    expect(taskMutationResponse.data).toEqual(task);
    expect(emptyResponse.data).toBeNull();
  });

  it("keeps collaboration group validation strict and aligned with shared limits", () => {
    expect(
      studentCollaborationGroupListQuerySchema.safeParse({
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentCollaborationGroupListQuerySchema.safeParse({
        query: { course_id: courseId },
        body: {},
      }).success,
    ).toBe(false);

    expect(
      studentCollaborationGroupCreateSchema.safeParse({
        query: {},
        body: {
          name: "x".repeat(studentCollaborationGroupNameMaxLength),
          description: "x".repeat(
            studentCollaborationGroupDescriptionMaxLength,
          ),
          course_id: courseId,
        },
      }).success,
    ).toBe(true);
    expect(
      studentCollaborationGroupCreateSchema.safeParse({
        query: { unexpected: "true" },
        body: { name: "Valid group" },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationGroupCreateSchema.safeParse({
        query: {},
        body: { name: "   " },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationGroupCreateSchema.safeParse({
        query: {},
        body: { name: "x".repeat(studentCollaborationGroupNameMaxLength + 1) },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationGroupCreateSchema.safeParse({
        query: {},
        body: {
          name: "Valid group",
          description: "x".repeat(
            studentCollaborationGroupDescriptionMaxLength + 1,
          ),
        },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationGroupCreateSchema.safeParse({
        query: {},
        body: { name: "Valid group", course_id: "not-a-uuid" },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationGroupCreateSchema.safeParse({
        query: {},
        body: { name: "Valid group", unsupported: true },
      }).success,
    ).toBe(false);

    expect(
      studentCollaborationGroupParamsSchema.safeParse({
        params: { id: groupId },
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentCollaborationGroupParamsSchema.safeParse({
        params: { id: "not-a-uuid" },
        query: {},
        body: {},
      }).success,
    ).toBe(false);

    expect(
      studentCollaborationGroupJoinSchema.safeParse({
        params: { id: groupId },
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentCollaborationGroupJoinSchema.safeParse({
        params: { id: groupId },
        query: { unexpected: "true" },
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationGroupJoinSchema.safeParse({
        params: { id: groupId },
        query: {},
        body: { role: "owner" },
      }).success,
    ).toBe(false);
  });

  it("keeps collaboration group update validation strict and clearable", () => {
    const updatePayload: StudentCollaborationGroupUpdatePayload = {
      name: "Updated team",
      description: null,
      course_id: null,
    };

    expect(
      studentCollaborationGroupUpdateSchema.safeParse({
        params: { id: groupId },
        query: {},
        body: updatePayload,
      }).success,
    ).toBe(true);
    expect(
      studentCollaborationGroupUpdateSchema.safeParse({
        params: { id: groupId },
        query: {},
        body: {
          name: "Updated team",
          description: "",
          course_id: "",
        },
      }).success,
    ).toBe(true);
    expect(
      studentCollaborationGroupUpdateSchema.safeParse({
        params: { id: groupId },
        query: {},
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationGroupUpdateSchema.safeParse({
        params: { id: groupId },
        query: { notify: "true" },
        body: { name: "Updated team" },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationGroupUpdateSchema.safeParse({
        params: { id: groupId },
        query: {},
        body: { name: "   " },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationGroupUpdateSchema.safeParse({
        params: { id: groupId },
        query: {},
        body: { course_id: "not-a-uuid" },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationGroupUpdateSchema.safeParse({
        params: { id: "not-a-uuid" },
        query: {},
        body: { name: "Updated team" },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationGroupUpdateSchema.safeParse({
        params: { id: groupId },
        query: {},
        body: { name: "Updated team", visibility: "private" },
      }).success,
    ).toBe(false);
  });

  it("keeps collaboration task validation strict and aligned with shared limits", () => {
    expect(
      studentCollaborationTaskCreateSchema.safeParse({
        params: { id: groupId },
        query: {},
        body: {
          title: "x".repeat(studentCollaborationTaskTitleMaxLength),
          description: "x".repeat(
            studentCollaborationTaskDescriptionMaxLength,
          ),
          assigned_to: studentId,
          due_date: "2026-06-10",
        },
      }).success,
    ).toBe(true);
    expect(
      studentCollaborationTaskCreateSchema.safeParse({
        params: { id: groupId },
        query: { unexpected: "true" },
        body: { title: "Valid task" },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationTaskCreateSchema.safeParse({
        params: { id: groupId },
        query: {},
        body: { title: "   " },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationTaskCreateSchema.safeParse({
        params: { id: groupId },
        query: {},
        body: {
          title: "x".repeat(studentCollaborationTaskTitleMaxLength + 1),
        },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationTaskCreateSchema.safeParse({
        params: { id: groupId },
        query: {},
        body: {
          title: "Valid task",
          description: "x".repeat(
            studentCollaborationTaskDescriptionMaxLength + 1,
          ),
        },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationTaskCreateSchema.safeParse({
        params: { id: groupId },
        query: {},
        body: { title: "Valid task", assigned_to: "not-a-uuid" },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationTaskCreateSchema.safeParse({
        params: { id: groupId },
        query: {},
        body: { title: "Valid task", due_date: "not-a-date" },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationTaskCreateSchema.safeParse({
        params: { id: groupId },
        query: {},
        body: { title: "Valid task", unsupported: true },
      }).success,
    ).toBe(false);

    for (const status of studentCollaborationTaskStatuses) {
      expect(
        studentCollaborationTaskStatusSchema.safeParse({
          params: { id: taskId },
          query: {},
          body: { status },
        }).success,
      ).toBe(true);
    }
    expect(
      studentCollaborationTaskStatusSchema.safeParse({
        params: { id: taskId },
        query: {},
        body: { status: "blocked" },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationTaskStatusSchema.safeParse({
        params: { id: "not-a-uuid" },
        query: {},
        body: { status: "done" },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationTaskStatusSchema.safeParse({
        params: { id: taskId },
        query: { unexpected: "true" },
        body: { status: "done" },
      }).success,
    ).toBe(false);

    expect(
      studentCollaborationTaskParamsSchema.safeParse({
        params: { id: taskId },
        query: {},
        body: {},
      }).success,
    ).toBe(true);
    expect(
      studentCollaborationTaskParamsSchema.safeParse({
        params: { id: "not-a-uuid" },
        query: {},
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationTaskParamsSchema.safeParse({
        params: { id: taskId },
        query: { cascade: "true" },
        body: {},
      }).success,
    ).toBe(false);
  });

  it("keeps collaboration task update validation strict and clearable", () => {
    const updatePayload: StudentCollaborationTaskUpdatePayload = {
      title: "Updated slides",
      description: null,
      assigned_to: null,
      due_date: null,
      status: "in-progress",
    };

    expect(
      studentCollaborationTaskUpdateSchema.safeParse({
        params: { id: taskId },
        query: {},
        body: updatePayload,
      }).success,
    ).toBe(true);
    expect(
      studentCollaborationTaskUpdateSchema.safeParse({
        params: { id: taskId },
        query: {},
        body: {
          title: "Updated slides",
          description: "",
          assigned_to: "",
          due_date: "",
        },
      }).success,
    ).toBe(true);
    expect(
      studentCollaborationTaskUpdateSchema.safeParse({
        params: { id: taskId },
        query: {},
        body: {},
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationTaskUpdateSchema.safeParse({
        params: { id: taskId },
        query: { notify: "true" },
        body: { title: "Updated slides" },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationTaskUpdateSchema.safeParse({
        params: { id: taskId },
        query: {},
        body: { title: "   " },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationTaskUpdateSchema.safeParse({
        params: { id: taskId },
        query: {},
        body: { status: "blocked" },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationTaskUpdateSchema.safeParse({
        params: { id: taskId },
        query: {},
        body: { due_date: "not-a-date" },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationTaskUpdateSchema.safeParse({
        params: { id: taskId },
        query: {},
        body: { assigned_to: "not-a-uuid" },
      }).success,
    ).toBe(false);
    expect(
      studentCollaborationTaskUpdateSchema.safeParse({
        params: { id: "not-a-uuid" },
        query: {},
        body: { title: "Updated slides" },
      }).success,
    ).toBe(false);
  });

  it("scopes collaboration task cache updates to the task's group", () => {
    const queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
        mutations: { retry: false },
      },
    });
    const otherGroupId = "55555555-5555-4555-8555-555555555555";
    const otherTaskId = "66666666-6666-4666-8666-666666666666";
    const sourceTask = buildTask();
    const otherGroupTask = buildTask({
      id: otherTaskId,
      group_id: otherGroupId,
      title: "Other group task",
    });
    const updatedTask = buildTask({
      title: "Updated slides",
      status: "done",
      updated_at: "2026-06-05T10:00:00.000Z",
    });

    const sourceGroupQueryKey = [
      ...STUDENT_COLLAB_TASKS_QUERY_KEY,
      groupId,
    ] as const;
    const otherGroupQueryKey = [
      ...STUDENT_COLLAB_TASKS_QUERY_KEY,
      otherGroupId,
    ] as const;

    queryClient.setQueryData<StudentCollaborationTask[]>(
      sourceGroupQueryKey,
      [sourceTask],
    );
    queryClient.setQueryData<StudentCollaborationTask[]>(
      otherGroupQueryKey,
      [otherGroupTask],
    );

    updateStudentCollaborationTaskCache(queryClient, updatedTask);

    expect(
      queryClient.getQueryData<StudentCollaborationTask[]>(sourceGroupQueryKey),
    ).toEqual([updatedTask]);
    expect(
      queryClient.getQueryData<StudentCollaborationTask[]>(otherGroupQueryKey),
    ).toEqual([otherGroupTask]);
  });
});
