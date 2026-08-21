import { readFileSync } from "node:fs";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import documentsRouter from "../backend/routes/documents";
import teacherMeetingsRouter from "../backend/routes/teacher/meetings";
import { getSafeHttpUrl, getSafeInternalOrHttpUrl, getSafeTelephoneHref } from "../shared/platform";
import { buildApp, cleanTable, createTestUser } from "./helpers";

const SCHOOL = "test-teacher-safe-links";

let app: ReturnType<typeof buildApp>;
let documentsApp: ReturnType<typeof buildApp>;

interface TeacherMeetingListItem {
  id: string;
  video_link: string | null;
}

interface DocumentListItem {
  id: string;
  file_url: string | null;
}

function read(relativePath: string) {
  return readFileSync(relativePath, "utf8");
}

function createTeacher() {
  return createTestUser({
    role: "teacher",
    school_id: SCHOOL,
    email: `teacher-safe-links-${uuidv4()}@test.edu`,
    name: "Safe Link Teacher",
  });
}

function setupTeacherSafeLinkApps() {
  app = buildApp({
    path: "/api/teacher/meetings",
    router: teacherMeetingsRouter,
  });
  documentsApp = buildApp({
    path: "/api/documents",
    router: documentsRouter,
  });
}

function cleanTeacherSafeLinkTables() {
  cleanTable("document_chunks", SCHOOL);
  cleanTable("document_summaries", SCHOOL);
  cleanTable("documents", SCHOOL);
  cleanTable("meetings", SCHOOL);
  cleanTable("users", SCHOOL);
}

function registerSharedHelperContractTest() {
  it("keeps shared URL and telephone helpers strict", () => {
    expect(getSafeInternalOrHttpUrl("/uploads/teacher/file.pdf")).toBe("/uploads/teacher/file.pdf");
    expect(getSafeInternalOrHttpUrl("https://school.test/file.pdf")).toBe(
      "https://school.test/file.pdf",
    );
    expect(getSafeInternalOrHttpUrl("//evil.test/file.pdf")).toBeNull();
    expect(getSafeInternalOrHttpUrl("javascript:alert(1)")).toBeNull();

    expect(getSafeHttpUrl(" https://meet.school.test/room ")).toBe("https://meet.school.test/room");
    expect(getSafeHttpUrl("/internal/meeting")).toBeNull();
    expect(getSafeHttpUrl("javascript:alert(1)")).toBeNull();

    expect(getSafeTelephoneHref("+1 (555) 010-1212")).toBe("tel:+15550101212");
    expect(getSafeTelephoneHref("555")).toBe("tel:555");
    expect(getSafeTelephoneHref("javascript:alert(1)")).toBeNull();
    expect(getSafeTelephoneHref("12")).toBeNull();
  });
}

function registerFrontendSafeLinkWireTest() {
  it("renders teacher-stored links through safe helpers instead of raw hrefs", () => {
    expectAssignmentLinksUseSafeHelpers();
    expectMeetingAndTransportLinksUseSafeHelpers();
    expectResourceLinksUseSafeHelpers();
  });
}

function expectAssignmentLinksUseSafeHelpers() {
  const speedGrader = read("apps/web/src/pages/teacher/Assignments/SpeedGrader/index.tsx");
  const differentiated = read("apps/web/src/pages/teacher/Assignments/Differentiated/index.tsx");

  expect(speedGrader).toContain("getSafeInternalOrHttpUrl");
  expect(speedGrader).toContain("speed-grader-attachment-unavailable");
  expect(speedGrader).not.toContain("href={selected.file_url}");

  expect(differentiated).toContain("getSafeInternalOrHttpUrl");
  expect(differentiated).toContain("differentiated-attachment-unavailable");
  expect(differentiated).not.toContain("href={variant.file_url}");
}

function expectMeetingAndTransportLinksUseSafeHelpers() {
  const meetings = read("apps/web/src/pages/teacher/Meetings/UpcomingMeetings/index.tsx");
  const transport = read("apps/web/src/pages/teacher/Transport/index.tsx");

  expect(meetings).toContain("getSafeHttpUrl");
  expect(meetings).toContain("teacher-meeting-link-unavailable");
  expect(meetings).not.toContain("href={m.video_link}");

  expect(transport).toContain("getSafeTelephoneHref");
  expect(transport).toContain("teacher-transport-phone-unavailable");
  expect(transport).not.toContain("href={`tel:${assignment.driver_phone}`}");
}

function expectResourceLinksUseSafeHelpers() {
  const resources = read("apps/web/src/pages/teacher/Lessons/Resources/index.tsx");

  expect(resources).toContain("getSafeInternalOrHttpUrl");
  expect(resources).toContain("teacher-resource-link-unavailable");
  expect(resources).toContain("useCreateDocument");
  expect(resources).toContain("DocumentRecord");
  expect(resources).not.toContain("file_path");
  expect(resources).not.toContain("href={doc.file_url}");
}

async function expectUnsafeMeetingCreateRejected(token: string) {
  const unsafeCreateRes = await request(app)
    .post("/api/teacher/meetings")
    .set("Authorization", `Bearer ${token}`)
    .send({
      title: "Unsafe meeting",
      meeting_type: "video",
      video_link: "javascript:alert(1)",
    });

  expect(unsafeCreateRes.status).toBe(400);
}

async function expectSafeMeetingCreateSanitized(token: string) {
  const safeCreateRes = await request(app)
    .post("/api/teacher/meetings")
    .set("Authorization", `Bearer ${token}`)
    .send({
      title: "Planning meeting",
      meeting_type: "video",
      meeting_date: "2026-09-01",
      video_link: " https://meet.school.test/planning ",
    });

  expect(safeCreateRes.status).toBe(201);
  expect(safeCreateRes.body.data.video_link).toBe("https://meet.school.test/planning");
}

function insertLegacyUnsafeMeeting(teacherId: string) {
  const legacyId = uuidv4();
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO meetings (
         id,
         title,
         with_name,
         meeting_type,
         meeting_date,
         start_time,
         duration_minutes,
         location,
         video_link,
         notes,
         teacher_id,
         status,
         school_id,
         created_at,
         updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    legacyId,
    "Legacy unsafe meeting",
    null,
    "video",
    "2026-09-02",
    null,
    null,
    null,
    "javascript:alert(1)",
    null,
    teacherId,
    "scheduled",
    SCHOOL,
    now,
    now,
  );

  return legacyId;
}

async function expectLegacyMeetingLinkSanitized(token: string, legacyId: string) {
  const listRes = await request(app)
    .get("/api/teacher/meetings")
    .set("Authorization", `Bearer ${token}`);

  expect(listRes.status).toBe(200);
  const legacyMeeting = (listRes.body.data as TeacherMeetingListItem[]).find(
    (meeting) => meeting.id === legacyId,
  );
  expect(legacyMeeting?.video_link).toBeNull();
}

function registerMeetingSafeLinkApiTest() {
  it("rejects unsafe meeting video links and sanitizes legacy stored values", async () => {
    const teacher = createTeacher();

    await expectUnsafeMeetingCreateRejected(teacher.token);
    await expectSafeMeetingCreateSanitized(teacher.token);
    await expectLegacyMeetingLinkSanitized(teacher.token, insertLegacyUnsafeMeeting(teacher.id));
  });
}

async function expectUnsafeDocumentCreateRejected(token: string) {
  const unsafeCreateRes = await request(documentsApp)
    .post("/api/documents")
    .set("Authorization", `Bearer ${token}`)
    .send({
      title: "Unsafe resource",
      type: "resource",
      file_url: "javascript:alert(1)",
    });

  expect(unsafeCreateRes.status).toBe(400);
}

async function createSafeDocumentResource(token: string) {
  const safeCreateRes = await request(documentsApp)
    .post("/api/documents")
    .set("Authorization", `Bearer ${token}`)
    .send({
      title: "Reading pack",
      type: "resource",
      file_url: " /uploads/documents/reading-pack.pdf ",
    });

  expect(safeCreateRes.status).toBe(201);
  expect(safeCreateRes.body.data.file_url).toBe("/uploads/documents/reading-pack.pdf");

  return safeCreateRes.body.data.id as string;
}

async function expectUnsafeDocumentUpdateRejected(token: string, documentId: string) {
  const unsafeUpdateRes = await request(documentsApp)
    .put(`/api/documents/${documentId}`)
    .set("Authorization", `Bearer ${token}`)
    .send({
      file_url: "//evil.test/resource.pdf",
    });

  expect(unsafeUpdateRes.status).toBe(400);
}

function insertLegacyUnsafeDocumentResource(teacherId: string) {
  const legacyId = uuidv4();
  db.prepare(
    `INSERT INTO documents (
       id,
       title,
       content,
       type,
       status,
       file_url,
       uploaded_by,
       school_id,
       individual_account_id
     ) VALUES (?, ?, ?, ?, 'active', ?, ?, ?, NULL)`,
  ).run(
    legacyId,
    "Legacy unsafe resource",
    "Legacy resource content",
    "resource",
    "javascript:alert(1)",
    teacherId,
    SCHOOL,
  );

  return legacyId;
}

async function expectLegacyDocumentLinkSanitized(token: string, legacyId: string) {
  const listRes = await request(documentsApp)
    .get("/api/documents")
    .set("Authorization", `Bearer ${token}`);

  expect(listRes.status).toBe(200);
  const legacyResource = (listRes.body.data as DocumentListItem[]).find(
    (document) => document.id === legacyId,
  );
  expect(legacyResource?.file_url).toBeNull();
}

function registerDocumentSafeLinkApiTest() {
  it("rejects unsafe document resource URLs and sanitizes legacy stored values", async () => {
    const teacher = createTeacher();

    await expectUnsafeDocumentCreateRejected(teacher.token);
    await expectUnsafeDocumentUpdateRejected(
      teacher.token,
      await createSafeDocumentResource(teacher.token),
    );
    await expectLegacyDocumentLinkSanitized(
      teacher.token,
      insertLegacyUnsafeDocumentResource(teacher.id),
    );
  });
}

describe("teacher safe link contracts", () => {
  beforeAll(setupTeacherSafeLinkApps);
  afterEach(cleanTeacherSafeLinkTables);

  registerSharedHelperContractTest();
  registerFrontendSafeLinkWireTest();
  registerMeetingSafeLinkApiTest();
  registerDocumentSafeLinkApiTest();
});
