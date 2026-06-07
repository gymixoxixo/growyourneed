import request from "supertest";
import { readFileSync } from "fs";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import studentDiscussionsRouter from "../backend/routes/student/discussions";
import { buildApp, createTestUser } from "./helpers";

const SCHOOL = "test-student-discussions-wires";
const OTHER_SCHOOL = "test-student-discussions-wires-other";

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
    name: "Discussion Student",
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
     ) VALUES (?, ?, ?, 'Grade 11', 'active', ?)`,
  ).run(studentId, user.name, email, schoolId);

  return { user, studentId };
}

function seedCourse(
  name: string,
  schoolId = SCHOOL,
  status: "active" | "inactive" | "archived" = "active",
) {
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
     ) VALUES (?, ?, ?, NULL, 'Discussion course', 3, ?, ?)`,
  ).run(id, name, `DISC-${id.slice(0, 8)}`, status, schoolId);
  return id;
}

function enrollStudent(
  studentId: string,
  courseId: string,
  schoolId = SCHOOL,
  status: "active" | "completed" | "dropped" | "suspended" = "active",
) {
  db.prepare(
    `INSERT INTO enrollments (
       id,
       student_id,
       course_id,
       enrollment_date,
       status,
       school_id
     ) VALUES (?, ?, ?, '2026-01-01', ?, ?)`,
  ).run(uuidv4(), studentId, courseId, status, schoolId);
}

function seedDiscussionPost({
  courseId,
  studentId,
  schoolId = SCHOOL,
  title,
  body = "Seeded discussion body",
  parentId = null,
  authorName = "Discussion Student",
}: {
  courseId: string;
  studentId: string;
  schoolId?: string;
  title: string;
  body?: string;
  parentId?: string | null;
  authorName?: string;
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO discussion_posts (
       id,
       course_id,
       student_id,
       author_name,
       title,
       body,
       parent_id,
       school_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(id, courseId, studentId, authorName, title, body, parentId, schoolId);
  return id;
}

function findDiscussionPost(id: string, schoolId = SCHOOL) {
  return db
    .prepare(
      `SELECT id,
              title,
              body,
              parent_id
       FROM discussion_posts
       WHERE id = ?
         AND school_id = ?
       LIMIT 1`,
    )
    .get(id, schoolId) as
    | { id: string; title: string; body: string; parent_id: string | null }
    | undefined;
}

describe("student discussion wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/student/discussions",
      router: studentDiscussionsRouter,
    });
  });

  afterEach(() => {
    for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
      db.prepare("DELETE FROM discussion_posts WHERE school_id = ?").run(
        schoolId,
      );
      db.prepare("DELETE FROM enrollments WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM courses WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM students WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
      db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
    }
  });

  it("lists only top-level posts from the signed-in student's active courses", async () => {
    const learner = createStudentWorkspace(`disc-list-${uuidv4()}@example.com`);
    const classmate = createStudentWorkspace(
      `disc-classmate-${uuidv4()}@example.com`,
    );
    const otherSchoolLearner = createStudentWorkspace(
      `disc-foreign-${uuidv4()}@example.com`,
      OTHER_SCHOOL,
    );
    const enrolledCourseId = seedCourse("Discussion Algebra");
    const unEnrolledCourseId = seedCourse("Discussion Literature");
    const droppedCourseId = seedCourse("Discussion History");
    const otherSchoolCourseId = seedCourse(
      "Discussion Other School",
      OTHER_SCHOOL,
    );
    enrollStudent(learner.studentId, enrolledCourseId);
    enrollStudent(classmate.studentId, enrolledCourseId);
    enrollStudent(learner.studentId, droppedCourseId, SCHOOL, "dropped");
    enrollStudent(
      otherSchoolLearner.studentId,
      otherSchoolCourseId,
      OTHER_SCHOOL,
    );

    const visiblePostId = seedDiscussionPost({
      courseId: enrolledCourseId,
      studentId: classmate.studentId,
      title: "Visible class topic",
      authorName: classmate.user.name,
    });
    seedDiscussionPost({
      courseId: enrolledCourseId,
      studentId: learner.studentId,
      title: "Reply excluded from top-level list",
      parentId: visiblePostId,
      authorName: learner.user.name,
    });
    seedDiscussionPost({
      courseId: unEnrolledCourseId,
      studentId: classmate.studentId,
      title: "Unenrolled topic",
      authorName: classmate.user.name,
    });
    seedDiscussionPost({
      courseId: droppedCourseId,
      studentId: learner.studentId,
      title: "Dropped course topic",
      authorName: learner.user.name,
    });
    seedDiscussionPost({
      courseId: otherSchoolCourseId,
      studentId: otherSchoolLearner.studentId,
      schoolId: OTHER_SCHOOL,
      title: "Other school topic",
      authorName: otherSchoolLearner.user.name,
    });

    const listRes = await request(app)
      .get("/api/student/discussions")
      .set("Authorization", `Bearer ${learner.user.token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);
    expect(listRes.body.data[0]).toMatchObject({
      id: visiblePostId,
      course_id: enrolledCourseId,
      course_name: "Discussion Algebra",
      title: "Visible class topic",
      parent_id: null,
      school_id: SCHOOL,
    });

    const filteredRes = await request(app)
      .get("/api/student/discussions")
      .query({ course_id: enrolledCourseId })
      .set("Authorization", `Bearer ${learner.user.token}`);

    expect(filteredRes.status).toBe(200);
    expect(filteredRes.body.data.map((post: { id: string }) => post.id)).toEqual(
      [visiblePostId],
    );

    const inaccessibleCourseRes = await request(app)
      .get("/api/student/discussions")
      .query({ course_id: unEnrolledCourseId })
      .set("Authorization", `Bearer ${learner.user.token}`);

    expect(inaccessibleCourseRes.status).toBe(404);

    const invalidCourseRes = await request(app)
      .get("/api/student/discussions")
      .query({ course_id: "not-a-course-id" })
      .set("Authorization", `Bearer ${learner.user.token}`);

    expect(invalidCourseRes.status).toBe(400);

    const unsupportedFilterRes = await request(app)
      .get("/api/student/discussions")
      .query({ student_id: classmate.studentId })
      .set("Authorization", `Bearer ${learner.user.token}`);

    expect(unsupportedFilterRes.status).toBe(400);

    const unsupportedListBodyRes = await request(app)
      .get("/api/student/discussions")
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({ course_id: enrolledCourseId });

    expect(unsupportedListBodyRes.status).toBe(400);
  });

  it("creates posts only for active enrolled courses and validates bodies strictly", async () => {
    const learner = createStudentWorkspace(
      `disc-create-${uuidv4()}@example.com`,
    );
    const activeCourseId = seedCourse("Discussion Biology");
    const droppedCourseId = seedCourse("Discussion Dropped");
    const inactiveCourseId = seedCourse(
      "Discussion Inactive",
      SCHOOL,
      "inactive",
    );
    enrollStudent(learner.studentId, activeCourseId);
    enrollStudent(learner.studentId, droppedCourseId, SCHOOL, "dropped");
    enrollStudent(learner.studentId, inactiveCourseId);

    const createRes = await request(app)
      .post("/api/student/discussions")
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({
        course_id: activeCourseId,
        title: "  Lab notes  ",
        body: "  What did everyone observe?  ",
      });

    expect(createRes.status).toBe(201);
    expect(typeof createRes.body.data.id).toBe("string");
    expect(createRes.body.data).toMatchObject({
      course_id: activeCourseId,
      course_name: "Discussion Biology",
      student_id: learner.studentId,
      author_name: learner.user.name,
      title: "Lab notes",
      body: "What did everyone observe?",
      parent_id: null,
      likes: 0,
      school_id: SCHOOL,
    });
    expect(typeof createRes.body.data.created_at).toBe("string");
    expect(typeof createRes.body.data.updated_at).toBe("string");
    expect(findDiscussionPost(createRes.body.data.id as string)).toMatchObject({
      title: "Lab notes",
      body: "What did everyone observe?",
      parent_id: null,
    });

    const unsupportedFieldRes = await request(app)
      .post("/api/student/discussions")
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({
        course_id: activeCourseId,
        title: "Valid title",
        body: "Valid body",
        pinned: true,
      });

    expect(unsupportedFieldRes.status).toBe(400);

    const unsupportedQueryRes = await request(app)
      .post("/api/student/discussions?pin=true")
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({
        course_id: activeCourseId,
        title: "Valid title",
        body: "Valid body",
      });

    expect(unsupportedQueryRes.status).toBe(400);

    const droppedCourseRes = await request(app)
      .post("/api/student/discussions")
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({
        course_id: droppedCourseId,
        title: "Dropped course",
        body: "This should not post.",
      });

    expect(droppedCourseRes.status).toBe(404);

    const inactiveCourseRes = await request(app)
      .post("/api/student/discussions")
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({
        course_id: inactiveCourseId,
        title: "Inactive course",
        body: "This should not post.",
      });

    expect(inactiveCourseRes.status).toBe(404);

    const emptyTitleRes = await request(app)
      .post("/api/student/discussions")
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({
        course_id: activeCourseId,
        title: "   ",
        body: "Valid body",
      });

    expect(emptyTitleRes.status).toBe(400);
  });

  it("creates and lists replies only for accessible top-level posts", async () => {
    const learner = createStudentWorkspace(`disc-reply-${uuidv4()}@example.com`);
    const classmate = createStudentWorkspace(
      `disc-reply-peer-${uuidv4()}@example.com`,
    );
    const activeCourseId = seedCourse("Discussion Chemistry");
    const unEnrolledCourseId = seedCourse("Discussion Geometry");
    enrollStudent(learner.studentId, activeCourseId);
    enrollStudent(classmate.studentId, activeCourseId);

    const parentId = seedDiscussionPost({
      courseId: activeCourseId,
      studentId: classmate.studentId,
      title: "Chemistry question",
      authorName: classmate.user.name,
    });
    const inaccessibleParentId = seedDiscussionPost({
      courseId: unEnrolledCourseId,
      studentId: classmate.studentId,
      title: "Geometry question",
      authorName: classmate.user.name,
    });

    const replyRes = await request(app)
      .post(`/api/student/discussions/${parentId}/reply`)
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({ body: "  I found the same result.  " });

    expect(replyRes.status).toBe(201);
    expect(replyRes.body.data).toMatchObject({
      course_id: activeCourseId,
      course_name: "Discussion Chemistry",
      student_id: learner.studentId,
      author_name: learner.user.name,
      title: "Re: Chemistry question",
      body: "I found the same result.",
      parent_id: parentId,
      likes: 0,
      school_id: SCHOOL,
    });
    expect(typeof replyRes.body.data.created_at).toBe("string");
    expect(typeof replyRes.body.data.updated_at).toBe("string");
    expect(findDiscussionPost(replyRes.body.data.id as string)).toMatchObject({
      body: "I found the same result.",
      parent_id: parentId,
    });

    const repliesRes = await request(app)
      .get(`/api/student/discussions/${parentId}/replies`)
      .set("Authorization", `Bearer ${learner.user.token}`);

    expect(repliesRes.status).toBe(200);
    expect(repliesRes.body.data).toHaveLength(1);
    expect(repliesRes.body.data[0]).toMatchObject({
      id: replyRes.body.data.id,
      course_id: activeCourseId,
      body: "I found the same result.",
      parent_id: parentId,
    });

    const unsupportedRepliesQueryRes = await request(app)
      .get(`/api/student/discussions/${parentId}/replies?include=attachments`)
      .set("Authorization", `Bearer ${learner.user.token}`);

    expect(unsupportedRepliesQueryRes.status).toBe(400);

    const unsupportedRepliesBodyRes = await request(app)
      .get(`/api/student/discussions/${parentId}/replies`)
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({ include: "attachments" });

    expect(unsupportedRepliesBodyRes.status).toBe(400);

    const inaccessibleRepliesRes = await request(app)
      .get(`/api/student/discussions/${inaccessibleParentId}/replies`)
      .set("Authorization", `Bearer ${learner.user.token}`);

    expect(inaccessibleRepliesRes.status).toBe(404);

    const nestedReplyRes = await request(app)
      .post(`/api/student/discussions/${replyRes.body.data.id}/reply`)
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({ body: "Nested replies are not part of this wire." });

    expect(nestedReplyRes.status).toBe(404);

    const invalidParamRes = await request(app)
      .get("/api/student/discussions/not-a-uuid/replies")
      .set("Authorization", `Bearer ${learner.user.token}`);

    expect(invalidParamRes.status).toBe(400);
  });

  it("lists my posts and deletes only owned discussion rows", async () => {
    const learner = createStudentWorkspace(`disc-own-${uuidv4()}@example.com`);
    const classmate = createStudentWorkspace(
      `disc-own-peer-${uuidv4()}@example.com`,
    );
    const activeCourseId = seedCourse("Discussion Writing");
    enrollStudent(learner.studentId, activeCourseId);
    enrollStudent(classmate.studentId, activeCourseId);

    const ownPostId = seedDiscussionPost({
      courseId: activeCourseId,
      studentId: learner.studentId,
      title: "My writing topic",
      authorName: learner.user.name,
    });
    const ownReplyId = seedDiscussionPost({
      courseId: activeCourseId,
      studentId: learner.studentId,
      title: "Re: peer topic",
      parentId: ownPostId,
      authorName: learner.user.name,
    });
    const peerPostId = seedDiscussionPost({
      courseId: activeCourseId,
      studentId: classmate.studentId,
      title: "Peer topic",
      authorName: classmate.user.name,
    });
    const peerReplyId = seedDiscussionPost({
      courseId: activeCourseId,
      studentId: classmate.studentId,
      title: "Re: my topic",
      parentId: ownPostId,
      authorName: classmate.user.name,
    });

    const myPostsRes = await request(app)
      .get("/api/student/discussions/my-posts")
      .set("Authorization", `Bearer ${learner.user.token}`);

    expect(myPostsRes.status).toBe(200);
    expect(
      myPostsRes.body.data.map((post: { id: string }) => post.id).sort(),
    ).toEqual([ownPostId, ownReplyId].sort());

    const unsupportedMyPostsQueryRes = await request(app)
      .get("/api/student/discussions/my-posts?course_id=all")
      .set("Authorization", `Bearer ${learner.user.token}`);

    expect(unsupportedMyPostsQueryRes.status).toBe(400);

    const unsupportedMyPostsBodyRes = await request(app)
      .get("/api/student/discussions/my-posts")
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({ course_id: activeCourseId });

    expect(unsupportedMyPostsBodyRes.status).toBe(400);

    const deletePeerRes = await request(app)
      .delete(`/api/student/discussions/${peerPostId}`)
      .set("Authorization", `Bearer ${learner.user.token}`);

    expect(deletePeerRes.status).toBe(404);
    expect(findDiscussionPost(peerPostId)).toBeDefined();

    const unsupportedDeleteQueryRes = await request(app)
      .delete(`/api/student/discussions/${ownPostId}?cascade=false`)
      .set("Authorization", `Bearer ${learner.user.token}`);

    expect(unsupportedDeleteQueryRes.status).toBe(400);

    const unsupportedDeleteBodyRes = await request(app)
      .delete(`/api/student/discussions/${ownPostId}`)
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({ cascade: false });

    expect(unsupportedDeleteBodyRes.status).toBe(400);

    const deleteOwnRes = await request(app)
      .delete(`/api/student/discussions/${ownPostId}`)
      .set("Authorization", `Bearer ${learner.user.token}`);

    expect(deleteOwnRes.status).toBe(200);
    expect(deleteOwnRes.body).toEqual({ status: "success", data: null });
    expect(findDiscussionPost(ownPostId)).toBeUndefined();
    expect(findDiscussionPost(ownReplyId)).toBeUndefined();
    expect(findDiscussionPost(peerReplyId)).toBeUndefined();
  });

  it("updates only owned discussion posts and restricts reply title edits", async () => {
    const learner = createStudentWorkspace(
      `disc-update-${uuidv4()}@example.com`,
    );
    const classmate = createStudentWorkspace(
      `disc-update-peer-${uuidv4()}@example.com`,
    );
    const activeCourseId = seedCourse("Discussion Editing");
    enrollStudent(learner.studentId, activeCourseId);
    enrollStudent(classmate.studentId, activeCourseId);

    const ownPostId = seedDiscussionPost({
      courseId: activeCourseId,
      studentId: learner.studentId,
      title: "Original topic",
      body: "Original body",
      authorName: learner.user.name,
    });
    const ownReplyId = seedDiscussionPost({
      courseId: activeCourseId,
      studentId: learner.studentId,
      title: "Re: Original topic",
      body: "Original reply",
      parentId: ownPostId,
      authorName: learner.user.name,
    });
    const peerPostId = seedDiscussionPost({
      courseId: activeCourseId,
      studentId: classmate.studentId,
      title: "Peer topic",
      body: "Peer body",
      authorName: classmate.user.name,
    });

    const peerUpdateRes = await request(app)
      .put(`/api/student/discussions/${peerPostId}`)
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({ title: "Nope", body: "Still nope" });

    expect(peerUpdateRes.status).toBe(404);
    expect(findDiscussionPost(peerPostId)).toMatchObject({
      title: "Peer topic",
      body: "Peer body",
    });

    const emptyUpdateRes = await request(app)
      .put(`/api/student/discussions/${ownPostId}`)
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({});

    expect(emptyUpdateRes.status).toBe(400);

    const unsupportedFieldRes = await request(app)
      .put(`/api/student/discussions/${ownPostId}`)
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({ title: "Updated topic", body: "Updated body", pinned: true });

    expect(unsupportedFieldRes.status).toBe(400);

    const unsupportedQueryRes = await request(app)
      .put(`/api/student/discussions/${ownPostId}?notify=true`)
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({ body: "Updated body" });

    expect(unsupportedQueryRes.status).toBe(400);

    const updatePostRes = await request(app)
      .put(`/api/student/discussions/${ownPostId}`)
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({
        title: "  Updated topic  ",
        body: "  Updated body  ",
      });

    expect(updatePostRes.status).toBe(200);
    expect(updatePostRes.body.data).toMatchObject({
      id: ownPostId,
      course_id: activeCourseId,
      title: "Updated topic",
      body: "Updated body",
      parent_id: null,
      school_id: SCHOOL,
    });
    expect(findDiscussionPost(ownPostId)).toMatchObject({
      title: "Updated topic",
      body: "Updated body",
      parent_id: null,
    });

    const updateReplyRes = await request(app)
      .put(`/api/student/discussions/${ownReplyId}`)
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({ body: "  Updated reply body  " });

    expect(updateReplyRes.status).toBe(200);
    expect(updateReplyRes.body.data).toMatchObject({
      id: ownReplyId,
      title: "Re: Original topic",
      body: "Updated reply body",
      parent_id: ownPostId,
    });
    expect(findDiscussionPost(ownReplyId)).toMatchObject({
      title: "Re: Original topic",
      body: "Updated reply body",
      parent_id: ownPostId,
    });

    const replyTitleRes = await request(app)
      .put(`/api/student/discussions/${ownReplyId}`)
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({ title: "Reply title change" });

    expect(replyTitleRes.status).toBe(400);

    const oversizedReplyRes = await request(app)
      .put(`/api/student/discussions/${ownReplyId}`)
      .set("Authorization", `Bearer ${learner.user.token}`)
      .send({ body: "x".repeat(3001) });

    expect(oversizedReplyRes.status).toBe(400);
  });

  it("enforces the student role and handles missing active student identity truthfully", async () => {
    seedSchool(SCHOOL);
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `disc-admin-${uuidv4()}@example.com`,
    });
    const studentUserOnly = createTestUser({
      role: "student",
      school_id: SCHOOL,
      email: `disc-user-only-${uuidv4()}@example.com`,
    });
    const courseId = seedCourse("Discussion Missing Profile");

    const adminRes = await request(app)
      .get("/api/student/discussions")
      .set("Authorization", `Bearer ${admin.token}`);

    expect(adminRes.status).toBe(403);

    const missingListRes = await request(app)
      .get("/api/student/discussions")
      .set("Authorization", `Bearer ${studentUserOnly.token}`);

    expect(missingListRes.status).toBe(200);
    expect(missingListRes.body.data).toEqual([]);

    const missingCreateRes = await request(app)
      .post("/api/student/discussions")
      .set("Authorization", `Bearer ${studentUserOnly.token}`)
      .send({
        course_id: courseId,
        title: "Missing profile post",
        body: "This should fail.",
      });

    expect(missingCreateRes.status).toBe(404);
  });

  it("wires discussion editing through the student hook and My Posts UI", () => {
    const route = readFileSync(
      "backend/routes/student/discussions.ts",
      "utf8",
    );
    const shared = readFileSync("shared/student-discussions.ts", "utf8");
    const hook = readFileSync(
      "src/hooks/student/useStudentDiscussions.ts",
      "utf8",
    );
    const page = readFileSync(
      "src/pages/student/Discussions/index.tsx",
      "utf8",
    );
    const validations = readFileSync("backend/validations/index.ts", "utf8");

    expect(shared).not.toContain("StudentDiscussionMutationResult");
    expect(shared).toContain("data: StudentDiscussionPost");
    expect(validations).toContain("studentDiscussionPostUpdateSchema");
    expect(route).toContain("studentDiscussionPostUpdateSchema");
    expect(route).toContain("router.put");
    expect(route).toContain("StudentDiscussionPostResponse");
    expect(route).toContain(
      "const createdPost = getDiscussionPostById(id, schoolId)",
    );
    expect(route).toContain(
      "const createdReply = getDiscussionPostById(id, schoolId)",
    );
    expect(hook).toContain("useUpdateStudentDiscussionPost");
    expect(hook).toContain("upsertStudentDiscussionPost");
    expect(hook).toContain("upsertStudentDiscussionReply");
    expect(hook).toContain("removeStudentDiscussionPost");
    expect(hook).toContain("/student/discussions/${postId}");
    expect(page).toContain("EditPostModal");
    expect(page).toContain("toUpdatePostPayload");
    expect(page).toContain("onEdit={setEditingPost}");
  });
});
