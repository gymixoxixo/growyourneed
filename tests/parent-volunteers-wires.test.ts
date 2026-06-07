import fs from "fs";
import path from "path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import db from "../backend/db";
import parentVolunteersRouter from "../backend/routes/parent/volunteers";
import {
  parentVolunteerOpportunityStatuses,
  parentVolunteerSignupNotesMaxLength,
  parentVolunteerSignupStatuses,
  type ParentVolunteerOpportunitiesResponse,
  type ParentVolunteerOpportunity,
  type ParentVolunteerSignup,
  type ParentVolunteerSignupEmptyResponse,
  type ParentVolunteerSignupResponse,
  type ParentVolunteerSignupsResponse,
} from "../shared/parent-volunteers";
import {
  PARENT_VOLUNTEER_OPPORTUNITIES_QUERY_KEY,
  PARENT_VOLUNTEER_SIGNUPS_QUERY_KEY,
} from "../src/hooks/parent/useParentVolunteers";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-parent-volunteers-${RUN_ID}`;
const OTHER_SCHOOL = `test-parent-volunteers-other-${RUN_ID}`;
const opportunityId = "11111111-1111-4111-8111-111111111111";
const signupId = "22222222-2222-4222-8222-222222222222";

let app: ReturnType<typeof buildApp>;

function seedOpportunity({
  schoolId,
  title = "Library Helper",
  eventDate = "2099-06-20",
  maxVolunteers = 2,
  signedUp = 0,
  status = "open",
}: {
  schoolId: string;
  title?: string;
  eventDate?: string;
  maxVolunteers?: number;
  signedUp?: number;
  status?: ParentVolunteerOpportunity["status"];
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO volunteer_opportunities (
       id,
       title,
       description,
       event_date,
       start_time,
       end_time,
       location,
       max_volunteers,
       signed_up,
       status,
       school_id
     ) VALUES (?, ?, 'Help with school activity', ?, '09:00', '11:00', 'Library', ?, ?, ?, ?)`,
  ).run(id, title, eventDate, maxVolunteers, signedUp, status, schoolId);

  return id;
}

function seedSignup({
  opportunityId: seededOpportunityId,
  parentId,
  schoolId,
  status = "confirmed",
}: {
  opportunityId: string;
  parentId: string;
  schoolId: string;
  status?: ParentVolunteerSignup["status"];
}) {
  const id = uuidv4();
  db.prepare(
    `INSERT INTO volunteer_signups (
       id,
       opportunity_id,
       parent_id,
       notes,
       status,
       school_id
     ) VALUES (?, ?, ?, 'Seeded volunteer note', ?, ?)`,
  ).run(id, seededOpportunityId, parentId, status, schoolId);

  return id;
}

function buildOpportunity(): ParentVolunteerOpportunity {
  return {
    id: opportunityId,
    title: "Library Helper",
    description: "Help with school activity",
    event_date: "2099-06-20",
    start_time: "09:00",
    end_time: "11:00",
    location: "Library",
    max_volunteers: 2,
    signed_up: 1,
    status: "open",
    school_id: SCHOOL,
    created_at: "2026-06-07T10:00:00.000Z",
    updated_at: "2026-06-07T10:00:00.000Z",
    my_signup_id: null,
    my_signup_status: null,
  };
}

function buildSignup(): ParentVolunteerSignup {
  return {
    id: signupId,
    opportunity_id: opportunityId,
    opportunity_title: "Library Helper",
    opportunity_date: "2099-06-20",
    parent_id: "parent-1",
    notes: "Available all morning",
    status: "confirmed",
    school_id: SCHOOL,
    created_at: "2026-06-07T10:00:00.000Z",
  };
}

function cleanVolunteerTables() {
  db.prepare("DELETE FROM volunteer_signups WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
  db.prepare(
    "DELETE FROM volunteer_opportunities WHERE school_id IN (?, ?)",
  ).run(SCHOOL, OTHER_SCHOOL);
  db.prepare("DELETE FROM users WHERE school_id IN (?, ?)").run(
    SCHOOL,
    OTHER_SCHOOL,
  );
}

describe("parent volunteer wires", () => {
  beforeAll(() => {
    app = buildApp({
      path: "/api/parent/volunteers",
      router: parentVolunteersRouter,
    });
  });

  afterEach(() => {
    cleanVolunteerTables();
  });

  it("keeps parent volunteer contracts typed and shared", () => {
    expect(PARENT_VOLUNTEER_OPPORTUNITIES_QUERY_KEY).toEqual([
      "parent-volunteers",
      "opportunities",
    ]);
    expect(PARENT_VOLUNTEER_SIGNUPS_QUERY_KEY).toEqual([
      "parent-volunteers",
      "signups",
    ]);
    expect(Array.from(parentVolunteerOpportunityStatuses)).toEqual([
      "open",
      "full",
      "closed",
      "cancelled",
    ]);
    expect(Array.from(parentVolunteerSignupStatuses)).toEqual([
      "confirmed",
      "cancelled",
      "waitlisted",
    ]);
    expect(parentVolunteerSignupNotesMaxLength).toBe(300);

    const opportunity = buildOpportunity();
    const signup = buildSignup();
    const opportunitiesResponse = {
      status: "success",
      data: [opportunity],
    } satisfies ParentVolunteerOpportunitiesResponse;
    const signupsResponse = {
      status: "success",
      data: [signup],
    } satisfies ParentVolunteerSignupsResponse;
    const signupResponse = {
      status: "success",
      data: signup,
    } satisfies ParentVolunteerSignupResponse;
    const emptyResponse = {
      status: "success",
      data: null,
    } satisfies ParentVolunteerSignupEmptyResponse;

    expect(opportunitiesResponse.data[0].status).toBe("open");
    expect(signupsResponse.data[0].status).toBe("confirmed");
    expect(signupResponse.data.opportunity_title).toBe("Library Helper");
    expect(emptyResponse.data).toBeNull();
  });

  it("lists, signs up, waitlists, and cancels only parent-owned school volunteer records", async () => {
    cleanVolunteerTables();
    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `volunteer-parent-${RUN_ID}@test.edu`,
      name: "Volunteer Parent",
    });
    const otherParent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `volunteer-other-parent-${RUN_ID}@test.edu`,
      name: "Other Volunteer Parent",
    });
    const crossSchoolParent = createTestUser({
      role: "parent",
      school_id: OTHER_SCHOOL,
      email: `volunteer-cross-parent-${RUN_ID}@test.edu`,
      name: "Cross Volunteer Parent",
    });
    const admin = createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `volunteer-admin-${RUN_ID}@test.edu`,
      name: "Volunteer Admin",
    });

    const openOpportunityId = seedOpportunity({
      schoolId: SCHOOL,
      maxVolunteers: 1,
      signedUp: 0,
    });
    const fullOpportunityId = seedOpportunity({
      schoolId: SCHOOL,
      title: "Full Fair Booth",
      maxVolunteers: 1,
      signedUp: 1,
      status: "full",
    });
    const closedOpportunityId = seedOpportunity({
      schoolId: SCHOOL,
      title: "Closed Event",
      status: "closed",
    });
    const pastOpportunityId = seedOpportunity({
      schoolId: SCHOOL,
      title: "Past Event",
      eventDate: "2001-01-01",
    });
    const crossOpportunityId = seedOpportunity({
      schoolId: OTHER_SCHOOL,
      title: "Cross School Event",
    });
    const cancelledSignupId = seedSignup({
      opportunityId: openOpportunityId,
      parentId: parent.id,
      schoolId: SCHOOL,
      status: "cancelled",
    });

    const listRes = await request(app)
      .get("/api/parent/volunteers")
      .set("Authorization", `Bearer ${parent.token}`);

    expect(listRes.status).toBe(200);
    const opportunities = listRes.body.data as ParentVolunteerOpportunity[];
    const opportunityIds = opportunities.map((opportunity) => opportunity.id);
    expect(opportunityIds).toContain(openOpportunityId);
    expect(opportunityIds).toContain(fullOpportunityId);
    expect(opportunityIds).not.toContain(closedOpportunityId);
    expect(opportunityIds).not.toContain(pastOpportunityId);
    expect(opportunityIds).not.toContain(crossOpportunityId);
    expect(opportunities.find((item) => item.id === openOpportunityId)).toEqual(
      expect.objectContaining({
        my_signup_id: null,
        my_signup_status: null,
      }),
    );

    const adminList = await request(app)
      .get("/api/parent/volunteers")
      .set("Authorization", `Bearer ${admin.token}`);
    expect(adminList.status).toBe(403);

    const invalidNotes = await request(app)
      .post("/api/parent/volunteers/signup")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        opportunity_id: openOpportunityId,
        notes: "x".repeat(parentVolunteerSignupNotesMaxLength + 1),
      });
    expect(invalidNotes.status).toBe(400);

    const missingOpportunity = await request(app)
      .post("/api/parent/volunteers/signup")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        opportunity_id: uuidv4(),
      });
    expect(missingOpportunity.status).toBe(404);

    const crossSchoolOpportunity = await request(app)
      .post("/api/parent/volunteers/signup")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        opportunity_id: crossOpportunityId,
      });
    expect(crossSchoolOpportunity.status).toBe(404);

    const createRes = await request(app)
      .post("/api/parent/volunteers/signup")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        opportunity_id: openOpportunityId,
        notes: "  Available all morning  ",
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.status).toBe("success");
    const created = createRes.body.data as ParentVolunteerSignup;
    expect(created).toEqual(
      expect.objectContaining({
        opportunity_id: openOpportunityId,
        opportunity_title: "Library Helper",
        parent_id: parent.id,
        notes: "Available all morning",
        status: "confirmed",
        school_id: SCHOOL,
      }),
    );
    expect(created.id).not.toBe(cancelledSignupId);

    const updatedOpportunity = db
      .prepare(
        `SELECT signed_up, status
         FROM volunteer_opportunities
         WHERE id = ? AND school_id = ?`,
      )
      .get(openOpportunityId, SCHOOL) as
      | { signed_up: number; status: string }
      | undefined;
    expect(updatedOpportunity).toEqual({ signed_up: 1, status: "full" });

    const duplicateRes = await request(app)
      .post("/api/parent/volunteers/signup")
      .set("Authorization", `Bearer ${parent.token}`)
      .send({
        opportunity_id: openOpportunityId,
      });
    expect(duplicateRes.status).toBe(409);

    const waitlistRes = await request(app)
      .post("/api/parent/volunteers/signup")
      .set("Authorization", `Bearer ${otherParent.token}`)
      .send({
        opportunity_id: fullOpportunityId,
      });
    expect(waitlistRes.status).toBe(201);
    expect((waitlistRes.body.data as ParentVolunteerSignup).status).toBe(
      "waitlisted",
    );
    const fullOpportunity = db
      .prepare(
        `SELECT signed_up, status
         FROM volunteer_opportunities
         WHERE id = ? AND school_id = ?`,
      )
      .get(fullOpportunityId, SCHOOL) as
      | { signed_up: number; status: string }
      | undefined;
    expect(fullOpportunity).toEqual({ signed_up: 1, status: "full" });

    const otherCancel = await request(app)
      .delete(`/api/parent/volunteers/signup/${created.id}`)
      .set("Authorization", `Bearer ${otherParent.token}`);
    expect(otherCancel.status).toBe(404);

    const crossCancel = await request(app)
      .delete(`/api/parent/volunteers/signup/${created.id}`)
      .set("Authorization", `Bearer ${crossSchoolParent.token}`);
    expect(crossCancel.status).toBe(404);

    const cancelRes = await request(app)
      .delete(`/api/parent/volunteers/signup/${created.id}`)
      .set("Authorization", `Bearer ${parent.token}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body).toEqual({ status: "success", data: null });

    const cancelledSignup = db
      .prepare(
        `SELECT status
         FROM volunteer_signups
         WHERE id = ? AND school_id = ?`,
      )
      .get(created.id, SCHOOL) as { status: string } | undefined;
    const releasedOpportunity = db
      .prepare(
        `SELECT signed_up, status
         FROM volunteer_opportunities
         WHERE id = ? AND school_id = ?`,
      )
      .get(openOpportunityId, SCHOOL) as
      | { signed_up: number; status: string }
      | undefined;
    expect(cancelledSignup?.status).toBe("cancelled");
    expect(releasedOpportunity).toEqual({ signed_up: 0, status: "open" });

    const cancelAgain = await request(app)
      .delete(`/api/parent/volunteers/signup/${created.id}`)
      .set("Authorization", `Bearer ${parent.token}`);
    expect(cancelAgain.status).toBe(400);
  });

  it("lists parent volunteer signups without cross-user or cross-school leakage", async () => {
    cleanVolunteerTables();
    const parent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `volunteer-signups-parent-${RUN_ID}@test.edu`,
      name: "Volunteer Signups Parent",
    });
    const otherParent = createTestUser({
      role: "parent",
      school_id: SCHOOL,
      email: `volunteer-signups-other-${RUN_ID}@test.edu`,
      name: "Other Volunteer Signups Parent",
    });
    const crossSchoolParent = createTestUser({
      role: "parent",
      school_id: OTHER_SCHOOL,
      email: `volunteer-signups-cross-${RUN_ID}@test.edu`,
      name: "Cross Volunteer Signups Parent",
    });
    const opportunity = seedOpportunity({ schoolId: SCHOOL });
    const otherOpportunity = seedOpportunity({
      schoolId: SCHOOL,
      title: "Other Parent Activity",
    });
    const crossOpportunity = seedOpportunity({
      schoolId: OTHER_SCHOOL,
      title: "Cross Activity",
    });
    const parentSignup = seedSignup({
      opportunityId: opportunity,
      parentId: parent.id,
      schoolId: SCHOOL,
    });
    const otherSignup = seedSignup({
      opportunityId: otherOpportunity,
      parentId: otherParent.id,
      schoolId: SCHOOL,
    });
    const crossSignup = seedSignup({
      opportunityId: crossOpportunity,
      parentId: crossSchoolParent.id,
      schoolId: OTHER_SCHOOL,
    });

    const res = await request(app)
      .get("/api/parent/volunteers/my-signups")
      .set("Authorization", `Bearer ${parent.token}`);

    expect(res.status).toBe(200);
    const ids = (res.body.data as ParentVolunteerSignup[]).map(
      (signup) => signup.id,
    );
    expect(ids).toEqual([parentSignup]);
    expect(ids).not.toContain(otherSignup);
    expect(ids).not.toContain(crossSignup);
  });

  it("keeps parent volunteer frontend on typed hooks and real modal flows", () => {
    const page = fs.readFileSync(
      path.join(process.cwd(), "src/pages/parent/Volunteers/index.tsx"),
      "utf8",
    );
    const hook = fs.readFileSync(
      path.join(process.cwd(), "src/hooks/parent/useParentVolunteers.ts"),
      "utf8",
    );
    const barrel = fs.readFileSync(
      path.join(process.cwd(), "src/hooks/parent/index.ts"),
      "utf8",
    );
    const route = fs.readFileSync(
      path.join(process.cwd(), "backend/routes/parent/volunteers.ts"),
      "utf8",
    );
    const nativeConfirmCall = ["window", "confirm"].join(".");
    const nativePromptCall = ["window", "prompt"].join(".");

    expect(page).toContain("ConfirmModal");
    expect(page).toContain("SignupDialog");
    expect(page).toContain("ParentDataErrorState");
    expect(page).toContain("parentVolunteerSignupNotesMaxLength");
    expect(page).toContain("opportunitiesQuery.isError");
    expect(page).toContain("signupsQuery.isError");
    expect(page).not.toContain(nativeConfirmCall);
    expect(page).not.toContain(nativePromptCall);
    expect(hook).toContain("ParentVolunteerSignupResponse");
    expect(hook).toContain("PARENT_VOLUNTEER_OPPORTUNITIES_QUERY_KEY");
    expect(hook).toContain("/parent/volunteers/signup");
    expect(barrel).toContain('export * from "./useParentVolunteers"');
    expect(route).toContain("Parent access required");
    expect(route).toContain("status != 'cancelled'");
    expect(route).toContain("db.transaction");
    expect(route).toContain("ParentVolunteerSignupResponse");
  });
});
