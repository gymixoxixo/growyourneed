import fs from "fs";
import path from "path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import parentFormsRouter from "../backend/routes/parent/forms";
import {
  parentPermissionNotesMaxLength,
  parentPermissionResponseValues,
  parentPermissionSignatureMaxLength,
  parentPermissionSignatureMinLength,
  parentPermissionFormStatuses,
  type ParentPermissionForm,
  type ParentPermissionFormRespondResponse,
  type ParentPermissionFormResponse,
  type ParentPermissionFormResponsesResponse,
  type ParentPermissionFormsResponse,
} from "../shared/parent-forms";
import {
  PARENT_FORMS_QUERY_KEY,
  PARENT_FORM_RESPONSES_QUERY_KEY,
} from "../src/hooks/parent/useParentForms";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-parent-forms-${RUN_ID}`;
const OTHER_SCHOOL = `test-parent-forms-other-${RUN_ID}`;
const formId = "11111111-1111-4111-8111-111111111111";
const responseId = "22222222-2222-4222-8222-222222222222";

let app: ReturnType<typeof buildApp>;

interface StudentSeed {
  id?: string;
  schoolId: string;
  parentEmail: string;
  name: string;
}

function seedStudent({ id = uuidv4(), schoolId, parentEmail, name }: StudentSeed) {
  db.prepare(
    `INSERT INTO students (
       id,
       name,
       email,
       grade,
       status,
       parent_name,
       parent_email,
       school_id
     ) VALUES (?, ?, ?, 'Grade 5', 'active', 'Forms Parent', ?, ?)`,
  ).run(id, name, `${id}@student.test`, parentEmail, schoolId);

  return id;
}

function linkGuardian({
  parentId,
  parentEmail,
  studentId,
  schoolId,
}: {
  parentId: string;
  parentEmail: string;
  studentId: string;
  schoolId: string;
}) {
  db.prepare(
    `INSERT INTO guardian_student_relationships (
       id,
       school_id,
       student_id,
       guardian_user_id,
       guardian_email,
       guardian_name,
       relationship,
       status
     ) VALUES (?, ?, ?, ?, ?, 'Forms Parent', 'parent', 'active')`,
  ).run(uuidv4(), schoolId, studentId, parentId, parentEmail);
}

function seedForm({
  schoolId,
  title = "Field Trip Consent",
  status = "active",
}: {
  schoolId: string;
  title?: string;
  status?: ParentPermissionForm["status"];
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO permission_forms (
       id,
       title,
       description,
       due_date,
       target_grade,
       status,
       school_id
     ) VALUES (?, ?, 'Permission form description', '2026-06-30', NULL, ?, ?)`,
  ).run(id, title, status, schoolId);

  return id;
}

function seedResponse({
  parentId,
  studentId,
  seededFormId,
  schoolId,
  response = "approved",
}: {
  parentId: string;
  studentId: string;
  seededFormId: string;
  schoolId: string;
  response?: ParentPermissionFormResponse["response"];
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO permission_form_responses (
       id,
       form_id,
       parent_id,
       student_id,
       response,
       signature_name,
       notes,
       school_id
     ) VALUES (?, ?, ?, ?, ?, 'Forms Parent', 'Seeded form note', ?)`,
  ).run(id, seededFormId, parentId, studentId, response, schoolId);

  return id;
}

function buildForm(): ParentPermissionForm {
  return {
    id: formId,
    title: "Field Trip Consent",
    description: "Permission form description",
    due_date: "2026-06-30",
    target_grade: null,
    status: "active",
    school_id: SCHOOL,
    created_at: "2026-06-07T10:00:00.000Z",
    updated_at: "2026-06-07T10:00:00.000Z",
    my_response: null,
    my_signature: null,
    my_response_id: null,
  };
}

function buildResponse(): ParentPermissionFormResponse {
  return {
    id: responseId,
    form_id: formId,
    form_title: "Field Trip Consent",
    parent_id: "parent-1",
    student_id: "student-1",
    student_name: "Forms Student",
    response: "approved",
    signature_name: "Forms Parent",
    notes: "Approved",
    school_id: SCHOOL,
    created_at: "2026-06-07T10:00:00.000Z",
  };
}

function cleanFormsTables() {
  db.prepare(
    "DELETE FROM permission_form_responses WHERE school_id IN (?, ?)",
  ).run(SCHOOL, OTHER_SCHOOL);
  db.prepare("DELETE FROM permission_forms WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
  db.prepare(
    "DELETE FROM guardian_student_relationships WHERE school_id IN (?, ?)",
  ).run(SCHOOL, OTHER_SCHOOL);
  db.prepare("DELETE FROM students WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
  db.prepare("DELETE FROM users WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
}

describe("parent forms wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/parent/forms",
      router: parentFormsRouter,
    });
  });

  afterEach(() => {
    cleanFormsTables();
  });

  it("keeps parent form contracts typed and shared", () => {
    expect(PARENT_FORMS_QUERY_KEY).toEqual(["parent-forms"]);
    expect(PARENT_FORM_RESPONSES_QUERY_KEY).toEqual([
      "parent-form-responses",
    ]);
    expect(Array.from(parentPermissionFormStatuses)).toEqual([
      "active",
      "closed",
      "archived",
    ]);
    expect(Array.from(parentPermissionResponseValues)).toEqual([
      "approved",
      "declined",
    ]);
    expect(parentPermissionSignatureMinLength).toBe(2);
    expect(parentPermissionSignatureMaxLength).toBe(100);
    expect(parentPermissionNotesMaxLength).toBe(500);

    const form = buildForm();
    const response = buildResponse();
    const formsResponse = {
      status: "success",
      data: [form],
    } satisfies ParentPermissionFormsResponse;
    const responsesResponse = {
      status: "success",
      data: [response],
    } satisfies ParentPermissionFormResponsesResponse;
    const respondResponse = {
      status: "success",
      data: response,
    } satisfies ParentPermissionFormRespondResponse;

    expect(formsResponse.data[0].status).toBe("active");
    expect(responsesResponse.data[0].response).toBe("approved");
    expect(respondResponse.data.student_name).toBe("Forms Student");
  });

  it("lists and submits parent forms only within parent and school scope", async () => {
    cleanFormsTables();
    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `forms-parent-${RUN_ID}@test.edu`,
      name: "Forms Parent",
    });
    const otherParent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `forms-other-parent-${RUN_ID}@test.edu`,
      name: "Other Forms Parent",
    });
    const crossSchoolParent = createTestUser({
      role: "parent",
      school_id: OTHER_SCHOOL,
      email: `forms-cross-parent-${RUN_ID}@test.edu`,
      name: "Cross Forms Parent",
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `forms-admin-${RUN_ID}@test.edu`,
      name: "Forms Admin",
    });
    const studentId = seedStudent({
      schoolId: SCHOOL,
      parentEmail: parent.email,
      name: "Forms Student",
    });
    const otherStudentId = seedStudent({
      schoolId: SCHOOL,
      parentEmail: otherParent.email,
      name: "Other Forms Student",
    });
    const crossStudentId = seedStudent({
      schoolId: OTHER_SCHOOL,
      parentEmail: crossSchoolParent.email,
      name: "Cross Forms Student",
    });
    linkGuardian({
      parentId: parent.id,
      parentEmail: parent.email,
      studentId,
      schoolId: SCHOOL,
    });
    linkGuardian({
      parentId: otherParent.id,
      parentEmail: otherParent.email,
      studentId: otherStudentId,
      schoolId: SCHOOL,
    });
    linkGuardian({
      parentId: crossSchoolParent.id,
      parentEmail: crossSchoolParent.email,
      studentId: crossStudentId,
      schoolId: OTHER_SCHOOL,
    });

    const activeFormId = seedForm({ schoolId: SCHOOL });
    const closedFormId = seedForm({
      schoolId: SCHOOL,
      title: "Closed Acknowledgement",
      status: "closed",
    });
    const archivedFormId = seedForm({
      schoolId: SCHOOL,
      title: "Archived Acknowledgement",
      status: "archived",
    });
    const crossSchoolFormId = seedForm({
      schoolId: OTHER_SCHOOL,
      title: "Cross School Consent",
    });
    seedResponse({
      parentId: parent.id,
      studentId,
      seededFormId: closedFormId,
      schoolId: SCHOOL,
      response: "declined",
    });

    const formsRes = await request(app)
      .get("/api/parent/forms")
      .set("Authorization", `Bearer ${parent.token}`);

    expect(formsRes.status).toBe(200);
    const forms = formsRes.body.data as ParentPermissionForm[];
    const formIds = forms.map((form) => form.id);
    expect(formIds).toContain(activeFormId);
    expect(formIds).toContain(closedFormId);
    expect(formIds).not.toContain(archivedFormId);
    expect(formIds).not.toContain(crossSchoolFormId);
    expect(forms.find((form) => form.id === closedFormId)).toEqual(
      expect.objectContaining({
        my_response: "declined",
        my_signature: "Forms Parent",
      }),
    );

    const adminFormsRes = await request(app)
      .get("/api/parent/forms")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminFormsRes.status).toBe(403);

    const unauthorizedStudent = await request(app)
      .post("/api/parent/forms/respond")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        form_id: activeFormId,
        student_id: otherStudentId,
        response: "approved",
        signature_name: "Forms Parent",
      });
    expect(unauthorizedStudent.status).toBe(403);

    const invalidNotes = await request(app)
      .post("/api/parent/forms/respond")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        form_id: activeFormId,
        student_id: studentId,
        response: "approved",
        signature_name: "Forms Parent",
        notes: "x".repeat(parentPermissionNotesMaxLength + 1),
      });
    expect(invalidNotes.status).toBe(400);

    const createRes = await request(app)
      .post("/api/parent/forms/respond")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        form_id: activeFormId,
        student_id: studentId,
        response: "approved",
        signature_name: "  Forms Parent  ",
        notes: "  Approved for trip  ",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.status).toBe("success");
    const created = createRes.body.data as ParentPermissionFormResponse;
    expect(created).toEqual(
      expect.objectContaining({
        form_id: activeFormId,
        form_title: "Field Trip Consent",
        parent_id: parent.id,
        student_id: studentId,
        student_name: "Forms Student",
        response: "approved",
        signature_name: "Forms Parent",
        notes: "Approved for trip",
        school_id: SCHOOL,
      }),
    );

    const responsesRes = await request(app)
      .get("/api/parent/forms/responses")
      .set("Authorization", `Bearer ${parent.token}`);

    expect(responsesRes.status).toBe(200);
    expect(
      (responsesRes.body.data as ParentPermissionFormResponse[]).map(
        (response) => response.id,
      ),
    ).toContain(created.id);

    const duplicateRes = await request(app)
      .post("/api/parent/forms/respond")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        form_id: activeFormId,
        student_id: studentId,
        response: "declined",
        signature_name: "Forms Parent",
      });
    expect(duplicateRes.status).toBe(409);
  });

  it("rejects missing, closed, cross-school, and invalid form submissions", async () => {
    cleanFormsTables();
    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `forms-validation-parent-${RUN_ID}@test.edu`,
      name: "Forms Validation Parent",
    });
    const crossSchoolParent = createTestUser({
      role: "parent",
      school_id: OTHER_SCHOOL,
      email: `forms-validation-cross-${RUN_ID}@test.edu`,
      name: "Cross Forms Validation Parent",
    });
    const studentId = seedStudent({
      schoolId: SCHOOL,
      parentEmail: parent.email,
      name: "Validation Forms Student",
    });
    const crossStudentId = seedStudent({
      schoolId: OTHER_SCHOOL,
      parentEmail: crossSchoolParent.email,
      name: "Cross Validation Forms Student",
    });
    linkGuardian({
      parentId: parent.id,
      parentEmail: parent.email,
      studentId,
      schoolId: SCHOOL,
    });
    linkGuardian({
      parentId: crossSchoolParent.id,
      parentEmail: crossSchoolParent.email,
      studentId: crossStudentId,
      schoolId: OTHER_SCHOOL,
    });

    const closedFormId = seedForm({
      schoolId: SCHOOL,
      status: "closed",
    });
    const crossSchoolFormId = seedForm({
      schoolId: OTHER_SCHOOL,
    });

    const invalidResponse = await request(app)
      .post("/api/parent/forms/respond")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        form_id: closedFormId,
        student_id: studentId,
        response: "maybe",
        signature_name: "Forms Parent",
      });
    expect(invalidResponse.status).toBe(400);

    const shortSignature = await request(app)
      .post("/api/parent/forms/respond")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        form_id: closedFormId,
        student_id: studentId,
        response: "approved",
        signature_name: "A",
      });
    expect(shortSignature.status).toBe(400);

    const closedForm = await request(app)
      .post("/api/parent/forms/respond")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        form_id: closedFormId,
        student_id: studentId,
        response: "approved",
        signature_name: "Forms Parent",
      });
    expect(closedForm.status).toBe(404);

    const missingForm = await request(app)
      .post("/api/parent/forms/respond")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        form_id: uuidv4(),
        student_id: studentId,
        response: "approved",
        signature_name: "Forms Parent",
      });
    expect(missingForm.status).toBe(404);

    const crossSchoolForm = await request(app)
      .post("/api/parent/forms/respond")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        form_id: crossSchoolFormId,
        student_id: studentId,
        response: "approved",
        signature_name: "Forms Parent",
      });
    expect(crossSchoolForm.status).toBe(404);
  });

  it("keeps parent forms frontend on typed hooks and real loading/error states", () => {
    const page = fs.readFileSync(
      path.join(process.cwd(), "src/pages/parent/Forms/index.tsx"),
      "utf8",
    );
    const hook = fs.readFileSync(
      path.join(process.cwd(), "src/hooks/parent/useParentForms.ts"),
      "utf8",
    );
    const barrel = fs.readFileSync(
      path.join(process.cwd(), "src/hooks/parent/index.ts"),
      "utf8",
    );
    const route = fs.readFileSync(
      path.join(process.cwd(), "backend/routes/parent/forms.ts"),
      "utf8",
    );
    const nativeConfirmCall = ["window", "confirm"].join(".");
    const nativePromptCall = ["window", "prompt"].join(".");

    expect(page).toContain("ParentDataErrorState");
    expect(page).toContain("parentPermissionResponseValues");
    expect(page).toContain("parentPermissionNotesMaxLength");
    expect(page).toContain("childrenQuery.isError");
    expect(page).toContain("formsQuery.isError");
    expect(page).toContain("responsesQuery.isError");
    expect(page).not.toContain(nativeConfirmCall);
    expect(page).not.toContain(nativePromptCall);
    expect(hook).toContain("ParentPermissionFormsResponse");
    expect(hook).toContain("ParentPermissionFormRespondResponse");
    expect(hook).toContain("PARENT_FORMS_QUERY_KEY");
    expect(hook).toContain("/parent/forms/respond");
    expect(barrel).toContain('export * from "./useParentForms"');
    expect(route).toContain("Parent access required");
    expect(route).toContain("ParentPermissionFormRespondResponse");
    expect(route).toContain("parentPermissionResponseValues");
    expect(route).toContain("getFormResponse");
  });
});
