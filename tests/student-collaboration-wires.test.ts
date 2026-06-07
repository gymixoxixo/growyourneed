import request from "supertest";
import { readFileSync } from "fs";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentCollaborateRouter from "../backend/routes/student/collaborate";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-collaboration-wires";
const OTHER_SCHOOL = "test-student-collaboration-wires-other";

let app: ReturnType<typeof buildApp>;

function seedSchool(id: string) {
  db.prepare(
    `INSERT OR IGNORE INTO schools (
       id,
       name,
       slug,
       tenant_type,
       plan,
       status,
       admin_email
     ) VALUES (?, ?, ?, 'school', 'starter', 'active', ?)`,
  ).run(id, id, id, `${id}@example.com`);
}

function createStudentWorkspace(email: string, schoolId = SCHOOL) {
  seedSchool(schoolId);
  const user = createTestUser({
    role: "student",
    school_id: schoolId,
    email,
    name: "Collaboration Student",
  });
  const studentId = uuidv4();
  db.prepare(
    `INSERT INTO students (
       id,
       name,
       email,
       grade,
       status,
       school_id
     ) VALUES (?, ?, ?, 'Grade 10', 'active', ?)`,
  ).run(studentId, user.name, email, schoolId);

  return { user, studentId };
}

function seedCourse(schoolId = SCHOOL) {
  seedSchool(schoolId);
  const id = uuidv4();
  db.prepare(
    `INSERT INTO courses (
       id,
       name,
       code,
       teacher_id,
       description,
       credits,
       status,
       school_id
     ) VALUES (?, 'Collaboration Science', ?, NULL, 'Project course', 3, 'active', ?)`,
  ).run(id, `COLLAB-${id.slice(0, 8)}`, schoolId);
  return id;
}

function seedGroup(
  creatorStudentId: string,
  schoolId: string,
  name: string,
  addCreator = true,
) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO collab_groups (
       id,
       name,
       description,
       course_id,
       created_by,
       school_id
     ) VALUES (?, ?, 'Seeded group', NULL, ?, ?)`,
  ).run(id, name, creatorStudentId, schoolId);

  if (addCreator) {
    seedMembership(id, creatorStudentId, schoolId, "owner");
  }

  return id;
}

function seedMembership(
  groupId: string,
  studentId: string,
  schoolId: string,
  role: "owner" | "member" = "member",
) {
  db.prepare(
    `INSERT OR IGNORE INTO collab_group_members (
       id,
       group_id,
       student_id,
       role,
       school_id
     ) VALUES (?, ?, ?, ?, ?)`,
  ).run(uuidv4(), groupId, studentId, role, schoolId);
}

function seedTask(groupId: string, schoolId: string, title: string) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO collab_tasks (
       id,
       group_id,
       title,
       description,
       assigned_to,
       due_date,
       status,
       school_id
     ) VALUES (?, ?, ?, 'Seeded task', NULL, '2026-06-01', 'todo', ?)`,
  ).run(id, groupId, title, schoolId);
  return id;
}

function findGroup(id: string, schoolId = SCHOOL) {
  return db
    .prepare(
      `SELECT id,
              name,
              description,
              course_id,
              created_by
       FROM collab_groups
       WHERE id = ? AND school_id = ?
       LIMIT 1`,
    )
    .get(id, schoolId) as
    | {
        id: string;
        name: string;
        description: string | null;
        course_id: string | null;
        created_by: string;
      }
    | undefined;
}

function findTask(id: string, schoolId = SCHOOL) {
  return db
    .prepare(
      `SELECT id,
              title,
              description,
              assigned_to,
              due_date,
              status
       FROM collab_tasks
       WHERE id = ? AND school_id = ?
       LIMIT 1`,
    )
    .get(id, schoolId) as
    | {
        id: string;
        title: string;
        description: string | null;
        assigned_to: string | null;
        due_date: string | null;
        status: string;
      }
    | undefined;
}

describe("student collaboration wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/student/collaborate",
      router: studentCollaborateRouter,
    });
  });

  afterEach(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      db.prepare("DELETE FROM collab_tasks WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM collab_group_members WHERE school_id = ?").run(
        schoolId,
      );
      db.prepare("DELETE FROM collab_groups WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM courses WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
    }
  });

  it("creates groups transactionally and lists only signed-in memberships", async () => {
    const { user, studentId } = createStudentWorkspace(
      `collab-${uuidv4()}@example.com`,
    );
    const courseId = seedCourse();
    const otherStudent = createStudentWorkspace(
      `collab-other-${uuidv4()}@example.com`,
    );
    seedGroup(otherStudent.studentId, SCHOOL, "Other student group");
    const otherSchool = createStudentWorkspace(
      `collab-foreign-${uuidv4()}@example.com`,
      OTHER_SCHOOL,
    );
    seedGroup(otherSchool.studentId, OTHER_SCHOOL, "Other school group");

    const createRes = await request(app)
      .post("/api/student/collaborate/groups")
      .set("Authorization", `Bearer ${user.token}`)
      .send({
        name: "  Science fair team  ",
        description: "  Build the prototype together. ",
        course_id: courseId,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.status).toBe("success");
    expect(typeof createRes.body.data.id).toBe("string");
    expect(createRes.body.data).toMatchObject({
      name: "Science fair team",
      description: "Build the prototype together.",
      course_id: courseId,
      course_name: "Collaboration Science",
      created_by: studentId,
      current_member_role: "owner",
      member_count: 1,
      school_id: SCHOOL,
    });
    expect(typeof createRes.body.data.created_at).toBe("string");
    expect(typeof createRes.body.data.updated_at).toBe("string");
    const createdGroupId = createRes.body.data.id as string;

    const membership = db
      .prepare(
        `SELECT role
         FROM collab_group_members
         WHERE group_id = ? AND student_id = ? AND school_id = ?`,
      )
      .get(createdGroupId, studentId, SCHOOL) as
      | { role: string }
      | undefined;

    expect(membership).toEqual({ role: "owner" });

    const listRes = await request(app)
      .get("/api/student/collaborate/groups")
      .set("Authorization", `Bearer ${user.token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0]).toMatchObject({
      id: createdGroupId,
      name: "Science fair team",
      description: "Build the prototype together.",
      course_id: courseId,
      course_name: "Collaboration Science",
      created_by: studentId,
      current_member_role: "owner",
      member_count: 1,
      school_id: SCHOOL,
    });
  });

  it("lets students join scoped groups without duplicating membership", async () => {
    const owner = createStudentWorkspace(
      `collab-owner-${uuidv4()}@example.com`,
    );
    const joiner = createStudentWorkspace(
      `collab-joiner-${uuidv4()}@example.com`,
    );
    const groupId = seedGroup(owner.studentId, SCHOOL, "Joinable group");
    const joinedGroupId = seedGroup(
      joiner.studentId,
      SCHOOL,
      "Already joined group",
    );
    const otherSchool = createStudentWorkspace(
      `collab-join-foreign-${uuidv4()}@example.com`,
      OTHER_SCHOOL,
    );
    const otherSchoolGroupId = seedGroup(
      otherSchool.studentId,
      OTHER_SCHOOL,
      "Other school joinable group",
    );

    const beforeJoin = await request(app)
      .get("/api/student/collaborate/groups")
      .set("Authorization", `Bearer ${joiner.user.token}`);

    expect(beforeJoin.status).toBe(200);
    expect(beforeJoin.body.data).toHaveLength(1);
    expect(beforeJoin.body.data[0].id).toBe(joinedGroupId);

    const availableBeforeJoin = await request(app)
      .get("/api/student/collaborate/groups/available")
      .set("Authorization", `Bearer ${joiner.user.token}`);

    expect(availableBeforeJoin.status).toBe(200);
    const availableBeforeIds = availableBeforeJoin.body.data.map(
      (group: { id: string }) => group.id,
    );
    expect(availableBeforeIds).toContain(groupId);
    expect(availableBeforeIds).not.toContain(joinedGroupId);
    expect(availableBeforeIds).not.toContain(otherSchoolGroupId);
    expect(
      availableBeforeJoin.body.data.find(
        (group: { id: string }) => group.id === groupId,
      ),
    ).toMatchObject({ current_member_role: null });

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const joinRes = await request(app)
        .post(`/api/student/collaborate/groups/${groupId}/join`)
        .set("Authorization", `Bearer ${joiner.user.token}`);

      expect(joinRes.status).toBe(200);
      expect(joinRes.body).toEqual({
        status: "success",
        data: expect.objectContaining({
          id: groupId,
          name: "Joinable group",
          created_by: owner.studentId,
          current_member_role: "member",
          member_count: 2,
          school_id: SCHOOL,
        }),
      });
    }

    const memberships = db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM collab_group_members
         WHERE group_id = ? AND student_id = ? AND school_id = ?`,
      )
      .get(groupId, joiner.studentId, SCHOOL) as { count: number };

    expect(memberships.count).toBe(1);

    const afterJoin = await request(app)
      .get("/api/student/collaborate/groups")
      .set("Authorization", `Bearer ${joiner.user.token}`);

    expect(afterJoin.status).toBe(200);
    expect(afterJoin.body.data).toHaveLength(2);
    const joinedIds = afterJoin.body.data.map((group: { id: string }) => group.id);
    expect(joinedIds).toContain(groupId);
    expect(joinedIds).toContain(joinedGroupId);

    const availableAfterJoin = await request(app)
      .get("/api/student/collaborate/groups/available")
      .set("Authorization", `Bearer ${joiner.user.token}`);

    expect(availableAfterJoin.status).toBe(200);
    const availableAfterIds = availableAfterJoin.body.data.map(
      (group: { id: string }) => group.id,
    );
    expect(availableAfterIds).not.toContain(groupId);
  });

  it("updates and deletes collaboration groups only for owners", async () => {
    const owner = createStudentWorkspace(
      `collab-group-owner-${uuidv4()}@example.com`,
    );
    const member = createStudentWorkspace(
      `collab-group-member-${uuidv4()}@example.com`,
    );
    const outsider = createStudentWorkspace(
      `collab-group-outsider-${uuidv4()}@example.com`,
    );
    const groupId = seedGroup(owner.studentId, SCHOOL, "Original group");
    seedMembership(groupId, member.studentId, SCHOOL);
    const courseId = seedCourse();
    const taskId = seedTask(groupId, SCHOOL, "Group child task");

    const memberUpdate = await request(app)
      .patch(`/api/student/collaborate/groups/${groupId}`)
      .set("Authorization", `Bearer ${member.user.token}`)
      .send({ name: "Member update" });

    expect(memberUpdate.status).toBe(403);
    expect(findGroup(groupId)).toMatchObject({
      name: "Original group",
      description: "Seeded group",
      course_id: null,
    });

    const outsiderUpdate = await request(app)
      .patch(`/api/student/collaborate/groups/${groupId}`)
      .set("Authorization", `Bearer ${outsider.user.token}`)
      .send({ name: "Outsider update" });

    expect(outsiderUpdate.status).toBe(403);

    const emptyUpdate = await request(app)
      .patch(`/api/student/collaborate/groups/${groupId}`)
      .set("Authorization", `Bearer ${owner.user.token}`)
      .send({});

    expect(emptyUpdate.status).toBe(400);

    const unsupportedField = await request(app)
      .patch(`/api/student/collaborate/groups/${groupId}`)
      .set("Authorization", `Bearer ${owner.user.token}`)
      .send({ name: "Updated group", visibility: "private" });

    expect(unsupportedField.status).toBe(400);

    const unsupportedQuery = await request(app)
      .patch(`/api/student/collaborate/groups/${groupId}?notify=true`)
      .set("Authorization", `Bearer ${owner.user.token}`)
      .send({ name: "Updated group" });

    expect(unsupportedQuery.status).toBe(400);

    const unknownCourse = await request(app)
      .patch(`/api/student/collaborate/groups/${groupId}`)
      .set("Authorization", `Bearer ${owner.user.token}`)
      .send({ course_id: uuidv4() });

    expect(unknownCourse.status).toBe(404);

    const update = await request(app)
      .patch(`/api/student/collaborate/groups/${groupId}`)
      .set("Authorization", `Bearer ${owner.user.token}`)
      .send({
        name: "  Updated group  ",
        description: "",
        course_id: courseId,
      });

    expect(update.status).toBe(200);
    expect(update.body.data).toMatchObject({
      id: groupId,
      name: "Updated group",
      description: null,
      course_id: courseId,
      course_name: "Collaboration Science",
      created_by: owner.studentId,
      current_member_role: "owner",
      member_count: 2,
      school_id: SCHOOL,
    });
    expect(findGroup(groupId)).toMatchObject({
      name: "Updated group",
      description: null,
      course_id: courseId,
      created_by: owner.studentId,
    });

    const outsiderDelete = await request(app)
      .delete(`/api/student/collaborate/groups/${groupId}`)
      .set("Authorization", `Bearer ${outsider.user.token}`);

    expect(outsiderDelete.status).toBe(403);
    expect(findGroup(groupId)).toBeDefined();

    const memberDelete = await request(app)
      .delete(`/api/student/collaborate/groups/${groupId}`)
      .set("Authorization", `Bearer ${member.user.token}`);

    expect(memberDelete.status).toBe(403);
    expect(findGroup(groupId)).toBeDefined();

    const unsupportedDeleteQuery = await request(app)
      .delete(`/api/student/collaborate/groups/${groupId}?cascade=true`)
      .set("Authorization", `Bearer ${owner.user.token}`);

    expect(unsupportedDeleteQuery.status).toBe(400);

    const unsupportedDeleteBody = await request(app)
      .delete(`/api/student/collaborate/groups/${groupId}`)
      .set("Authorization", `Bearer ${owner.user.token}`)
      .send({ cascade: true });

    expect(unsupportedDeleteBody.status).toBe(400);

    const deleteRes = await request(app)
      .delete(`/api/student/collaborate/groups/${groupId}`)
      .set("Authorization", `Bearer ${owner.user.token}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({ status: "success", data: null });
    expect(findGroup(groupId)).toBeUndefined();
    expect(findTask(taskId)).toBeUndefined();

    const memberships = db
      .prepare(
        `SELECT COUNT(*) AS count
         FROM collab_group_members
         WHERE group_id = ? AND school_id = ?`,
      )
      .get(groupId, SCHOOL) as { count: number };

    expect(memberships.count).toBe(0);
  });

  it("protects task reads, creates, assignments, and status updates by group membership", async () => {
    const owner = createStudentWorkspace(
      `collab-task-owner-${uuidv4()}@example.com`,
    );
    const member = createStudentWorkspace(
      `collab-task-member-${uuidv4()}@example.com`,
    );
    const outsider = createStudentWorkspace(
      `collab-task-outsider-${uuidv4()}@example.com`,
    );
    const groupId = seedGroup(owner.studentId, SCHOOL, "Task group");
    seedMembership(groupId, member.studentId, SCHOOL);

    const createRes = await request(app)
      .post(`/api/student/collaborate/groups/${groupId}/tasks`)
      .set("Authorization", `Bearer ${member.user.token}`)
      .send({
        title: "  Draft the slides  ",
        description: "  Include the test results. ",
        assigned_to: owner.studentId,
        due_date: "2026-06-10",
      });

    expect(createRes.status).toBe(201);
    expect(typeof createRes.body.data.id).toBe("string");
    expect(createRes.body.data).toMatchObject({
      group_id: groupId,
      title: "Draft the slides",
      description: "Include the test results.",
      assigned_to: owner.studentId,
      assigned_name: owner.user.name,
      due_date: "2026-06-10",
      status: "todo",
      school_id: SCHOOL,
    });
    expect(typeof createRes.body.data.created_at).toBe("string");
    expect(typeof createRes.body.data.updated_at).toBe("string");
    const createdTaskId = createRes.body.data.id as string;

    const tasksRes = await request(app)
      .get(`/api/student/collaborate/groups/${groupId}/tasks`)
      .set("Authorization", `Bearer ${owner.user.token}`);

    expect(tasksRes.status).toBe(200);
    expect(tasksRes.body.data).toHaveLength(1);
    expect(tasksRes.body.data[0]).toMatchObject({
      id: createdTaskId,
      group_id: groupId,
      title: "Draft the slides",
      description: "Include the test results.",
      assigned_to: owner.studentId,
      assigned_name: owner.user.name,
      due_date: "2026-06-10",
      status: "todo",
      school_id: SCHOOL,
    });

    const outsiderRead = await request(app)
      .get(`/api/student/collaborate/groups/${groupId}/tasks`)
      .set("Authorization", `Bearer ${outsider.user.token}`);

    expect(outsiderRead.status).toBe(403);

    const outsiderCreate = await request(app)
      .post(`/api/student/collaborate/groups/${groupId}/tasks`)
      .set("Authorization", `Bearer ${outsider.user.token}`)
      .send({ title: "Unowned task" });

    expect(outsiderCreate.status).toBe(403);

    const badAssignment = await request(app)
      .post(`/api/student/collaborate/groups/${groupId}/tasks`)
      .set("Authorization", `Bearer ${owner.user.token}`)
      .send({
        title: "Assign outside group",
        assigned_to: outsider.studentId,
      });

    expect(badAssignment.status).toBe(400);

    const outsiderUpdate = await request(app)
      .put(`/api/student/collaborate/tasks/${createdTaskId}`)
      .set("Authorization", `Bearer ${outsider.user.token}`)
      .send({ status: "done" });

    expect(outsiderUpdate.status).toBe(403);

    const memberUpdate = await request(app)
      .put(`/api/student/collaborate/tasks/${createdTaskId}`)
      .set("Authorization", `Bearer ${member.user.token}`)
      .send({ status: "done" });

    expect(memberUpdate.status).toBe(200);
    expect(memberUpdate.body).toEqual({
      status: "success",
      data: expect.objectContaining({
        id: createdTaskId,
        group_id: groupId,
        title: "Draft the slides",
        description: "Include the test results.",
        assigned_to: owner.studentId,
        assigned_name: owner.user.name,
        due_date: "2026-06-10",
        status: "done",
        school_id: SCHOOL,
      }),
    });

    const updated = db
      .prepare(
        `SELECT status
         FROM collab_tasks
         WHERE id = ? AND school_id = ?`,
      )
      .get(createdTaskId, SCHOOL) as
      | { status: string }
      | undefined;

    expect(updated).toEqual({ status: "done" });
  });

  it("updates and deletes collaboration tasks only for group members", async () => {
    const owner = createStudentWorkspace(
      `collab-edit-owner-${uuidv4()}@example.com`,
    );
    const member = createStudentWorkspace(
      `collab-edit-member-${uuidv4()}@example.com`,
    );
    const outsider = createStudentWorkspace(
      `collab-edit-outsider-${uuidv4()}@example.com`,
    );
    const groupId = seedGroup(owner.studentId, SCHOOL, "Editable task group");
    seedMembership(groupId, member.studentId, SCHOOL);
    const taskId = seedTask(groupId, SCHOOL, "Original task");

    const outsiderUpdate = await request(app)
      .patch(`/api/student/collaborate/tasks/${taskId}`)
      .set("Authorization", `Bearer ${outsider.user.token}`)
      .send({ title: "Outsider update" });

    expect(outsiderUpdate.status).toBe(403);
    expect(findTask(taskId)).toMatchObject({
      title: "Original task",
      description: "Seeded task",
      due_date: "2026-06-01",
      status: "todo",
    });

    const emptyUpdate = await request(app)
      .patch(`/api/student/collaborate/tasks/${taskId}`)
      .set("Authorization", `Bearer ${member.user.token}`)
      .send({});

    expect(emptyUpdate.status).toBe(400);

    const unsupportedField = await request(app)
      .patch(`/api/student/collaborate/tasks/${taskId}`)
      .set("Authorization", `Bearer ${member.user.token}`)
      .send({ title: "Updated task", priority: "high" });

    expect(unsupportedField.status).toBe(400);

    const unsupportedQuery = await request(app)
      .patch(`/api/student/collaborate/tasks/${taskId}?notify=true`)
      .set("Authorization", `Bearer ${member.user.token}`)
      .send({ title: "Updated task" });

    expect(unsupportedQuery.status).toBe(400);

    const badAssignment = await request(app)
      .patch(`/api/student/collaborate/tasks/${taskId}`)
      .set("Authorization", `Bearer ${member.user.token}`)
      .send({ assigned_to: outsider.studentId });

    expect(badAssignment.status).toBe(400);

    const update = await request(app)
      .patch(`/api/student/collaborate/tasks/${taskId}`)
      .set("Authorization", `Bearer ${member.user.token}`)
      .send({
        title: "  Updated task  ",
        description: "",
        assigned_to: owner.studentId,
        due_date: "",
        status: "in-progress",
      });

    expect(update.status).toBe(200);
    expect(update.body.data).toMatchObject({
      id: taskId,
      group_id: groupId,
      title: "Updated task",
      description: null,
      assigned_to: owner.studentId,
      assigned_name: owner.user.name,
      due_date: null,
      status: "in-progress",
      school_id: SCHOOL,
    });
    expect(findTask(taskId)).toMatchObject({
      title: "Updated task",
      description: null,
      assigned_to: owner.studentId,
      due_date: null,
      status: "in-progress",
    });

    const outsiderDelete = await request(app)
      .delete(`/api/student/collaborate/tasks/${taskId}`)
      .set("Authorization", `Bearer ${outsider.user.token}`);

    expect(outsiderDelete.status).toBe(403);
    expect(findTask(taskId)).toBeDefined();

    const unsupportedDeleteQuery = await request(app)
      .delete(`/api/student/collaborate/tasks/${taskId}?cascade=true`)
      .set("Authorization", `Bearer ${member.user.token}`);

    expect(unsupportedDeleteQuery.status).toBe(400);

    const unsupportedDeleteBody = await request(app)
      .delete(`/api/student/collaborate/tasks/${taskId}`)
      .set("Authorization", `Bearer ${member.user.token}`)
      .send({ cascade: true });

    expect(unsupportedDeleteBody.status).toBe(400);

    const deleteRes = await request(app)
      .delete(`/api/student/collaborate/tasks/${taskId}`)
      .set("Authorization", `Bearer ${member.user.token}`);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body).toEqual({ status: "success", data: null });
    expect(findTask(taskId)).toBeUndefined();
  });

  it("validates group, task, and status inputs strictly", async () => {
    const { user, studentId } = createStudentWorkspace(
      `collab-validate-${uuidv4()}@example.com`,
    );
    const groupId = seedGroup(studentId, SCHOOL, "Validation group");
    const taskId = seedTask(groupId, SCHOOL, "Validation task");

    const emptyGroupName = await request(app)
      .post("/api/student/collaborate/groups")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ name: "   " });

    expect(emptyGroupName.status).toBe(400);

    const unsupportedGroupField = await request(app)
      .post("/api/student/collaborate/groups")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ name: "Valid group", unsupported: true });

    expect(unsupportedGroupField.status).toBe(400);

    const unsupportedGroupQuery = await request(app)
      .get("/api/student/collaborate/groups?unexpected=true")
      .set("Authorization", `Bearer ${user.token}`);

    expect(unsupportedGroupQuery.status).toBe(400);

    const unsupportedAvailableGroupQuery = await request(app)
      .get("/api/student/collaborate/groups/available?unexpected=true")
      .set("Authorization", `Bearer ${user.token}`);

    expect(unsupportedAvailableGroupQuery.status).toBe(400);

    const unknownCourse = await request(app)
      .post("/api/student/collaborate/groups")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ name: "Course group", course_id: uuidv4() });

    expect(unknownCourse.status).toBe(404);

    const unsupportedJoinQuery = await request(app)
      .post(`/api/student/collaborate/groups/${groupId}/join?unexpected=true`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(unsupportedJoinQuery.status).toBe(400);

    const unsupportedJoinBody = await request(app)
      .post(`/api/student/collaborate/groups/${groupId}/join`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ unsupported: true });

    expect(unsupportedJoinBody.status).toBe(400);

    const invalidGroupParam = await request(app)
      .get("/api/student/collaborate/groups/not-a-uuid/tasks")
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalidGroupParam.status).toBe(400);

    const unsupportedTaskReadQuery = await request(app)
      .get(`/api/student/collaborate/groups/${groupId}/tasks?unexpected=true`)
      .set("Authorization", `Bearer ${user.token}`);

    expect(unsupportedTaskReadQuery.status).toBe(400);

    const emptyTaskTitle = await request(app)
      .post(`/api/student/collaborate/groups/${groupId}/tasks`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "   " });

    expect(emptyTaskTitle.status).toBe(400);

    const unsupportedTaskCreateQuery = await request(app)
      .post(`/api/student/collaborate/groups/${groupId}/tasks?unexpected=true`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "Valid task" });

    expect(unsupportedTaskCreateQuery.status).toBe(400);

    const invalidDueDate = await request(app)
      .post(`/api/student/collaborate/groups/${groupId}/tasks`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "Valid task", due_date: "not-a-date" });

    expect(invalidDueDate.status).toBe(400);

    const invalidStatus = await request(app)
      .put(`/api/student/collaborate/tasks/${taskId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ status: "blocked" });

    expect(invalidStatus.status).toBe(400);

    const unsupportedTaskUpdateQuery = await request(app)
      .put(`/api/student/collaborate/tasks/${taskId}?unexpected=true`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ status: "done" });

    expect(unsupportedTaskUpdateQuery.status).toBe(400);

    const invalidTaskParam = await request(app)
      .put("/api/student/collaborate/tasks/not-a-uuid")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ status: "done" });

    expect(invalidTaskParam.status).toBe(400);

    const invalidGroupPatchParam = await request(app)
      .patch("/api/student/collaborate/groups/not-a-uuid")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ name: "Valid group" });

    expect(invalidGroupPatchParam.status).toBe(400);

    const invalidGroupPatchName = await request(app)
      .patch(`/api/student/collaborate/groups/${groupId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ name: "   " });

    expect(invalidGroupPatchName.status).toBe(400);

    const invalidGroupPatchCourse = await request(app)
      .patch(`/api/student/collaborate/groups/${groupId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ course_id: "not-a-uuid" });

    expect(invalidGroupPatchCourse.status).toBe(400);

    const invalidGroupDeleteParam = await request(app)
      .delete("/api/student/collaborate/groups/not-a-uuid")
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalidGroupDeleteParam.status).toBe(400);

    const invalidPatchParam = await request(app)
      .patch("/api/student/collaborate/tasks/not-a-uuid")
      .set("Authorization", `Bearer ${user.token}`)
      .send({ title: "Valid task" });

    expect(invalidPatchParam.status).toBe(400);

    const invalidPatchDueDate = await request(app)
      .patch(`/api/student/collaborate/tasks/${taskId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ due_date: "not-a-date" });

    expect(invalidPatchDueDate.status).toBe(400);

    const invalidPatchStatus = await request(app)
      .patch(`/api/student/collaborate/tasks/${taskId}`)
      .set("Authorization", `Bearer ${user.token}`)
      .send({ status: "blocked" });

    expect(invalidPatchStatus.status).toBe(400);

    const invalidDeleteParam = await request(app)
      .delete("/api/student/collaborate/tasks/not-a-uuid")
      .set("Authorization", `Bearer ${user.token}`);

    expect(invalidDeleteParam.status).toBe(400);
  });

  it("enforces student role and handles missing active student identity truthfully", async () => {
    seedSchool(SCHOOL);
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `collab-admin-${uuidv4()}@example.com`,
    });
    const studentUserOnly = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `collab-user-only-${uuidv4()}@example.com`,
    });

    const adminRes = await request(app)
      .get("/api/student/collaborate/groups")
      .set("Authorization", `Bearer ${admin.token}`);

    expect(adminRes.status).toBe(403);

    const adminAvailableRes = await request(app)
      .get("/api/student/collaborate/groups/available")
      .set("Authorization", `Bearer ${admin.token}`);

    expect(adminAvailableRes.status).toBe(403);

    const missingList = await request(app)
      .get("/api/student/collaborate/groups")
      .set("Authorization", `Bearer ${studentUserOnly.token}`);

    expect(missingList.status).toBe(200);
    expect(missingList.body.data).toEqual([]);

    const missingAvailableList = await request(app)
      .get("/api/student/collaborate/groups/available")
      .set("Authorization", `Bearer ${studentUserOnly.token}`);

    expect(missingAvailableList.status).toBe(200);
    expect(missingAvailableList.body.data).toEqual([]);

    const missingCreate = await request(app)
      .post("/api/student/collaborate/groups")
      .set("Authorization", `Bearer ${studentUserOnly.token}`)
      .send({ name: "Valid group" });

    expect(missingCreate.status).toBe(404);
  });

  it("wires collaboration task editing and deleting through hooks and the task board UI", () => {
    const route = readFileSync(
      "backend/routes/student/collaborate.ts",
      "utf8",
    );
    const shared = readFileSync("shared/student-collaboration.ts", "utf8");
    const hook = readFileSync(
      "src/hooks/student/useStudentCollaboration.ts",
      "utf8",
    );
    const page = readFileSync(
      "src/pages/student/Collaborate/index.tsx",
      "utf8",
    );
    const validations = readFileSync("backend/validations/index.ts", "utf8");

    expect(shared).not.toContain("StudentCollaborationMutationResult");
    expect(shared).toContain(
      "data: StudentCollaborationGroup | StudentCollaborationTask",
    );
    expect(validations).toContain("studentCollaborationTaskUpdateSchema");
    expect(validations).toContain("studentCollaborationTaskParamsSchema");
    expect(validations).toContain("studentCollaborationGroupUpdateSchema");
    expect(route).toContain("studentCollaborationTaskUpdateSchema");
    expect(route).toContain("studentCollaborationGroupUpdateSchema");
    expect(route).toContain("router.patch");
    expect(route).toContain("router.delete");
    expect(route).toContain("Response<StudentCollaborationTaskResponse>");
    expect(route).toContain("Response<StudentCollaborationGroupResponse>");
    expect(route).toContain("const joinedGroup = getCollaborationGroupById");
    expect(route).toContain(
      "const createdGroup = getCollaborationGroupById(groupId, schoolId, student.id)",
    );
    expect(route).toContain(
      "const createdTask = getCollaborationTaskById(taskId, schoolId)",
    );
    expect(route).toContain("data: updatedTask");
    expect(hook).toContain("useUpdateStudentCollaborationGroup");
    expect(hook).toContain("useDeleteStudentCollaborationGroup");
    expect(hook).toContain("upsertStudentCollaborationGroup");
    expect(hook).toContain("upsertStudentCollaborationTask");
    expect(hook).toContain("removeStudentCollaborationGroup");
    expect(hook).toContain("removeStudentCollaborationTask");
    expect(hook).toContain("updateStudentCollaborationTaskCache");
    expect(hook).toContain("useMutation<StudentCollaborationGroup, Error, string>");
    expect(hook).toContain("apiClient.post<StudentCollaborationGroupResponse>");
    expect(hook).toContain("onSuccess: (joinedGroup)");
    expect(hook).toContain("apiClient.put<StudentCollaborationTaskResponse>");
    expect(hook).toContain("useUpdateStudentCollaborationTask");
    expect(hook).toContain("useDeleteStudentCollaborationTask");
    expect(page).toContain("EditGroupModal");
    expect(page).toContain("toGroupUpdatePayload");
    expect(page).toContain("EditTaskModal");
    expect(page).toContain("toTaskUpdatePayload");
    expect(page).toContain("onEdit={setEditTarget}");
    expect(page).toContain("ConfirmModal");
  });
});
