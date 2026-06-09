import { type Response, Router } from "express";
import type { Knex } from "knex";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import {
  type ParentVolunteerOpportunitiesResponse,
  type ParentVolunteerOpportunity,
  type ParentVolunteerSignup,
  type ParentVolunteerSignupEmptyResponse,
  type ParentVolunteerSignupPayload,
  type ParentVolunteerSignupResponse,
  type ParentVolunteerSignupsResponse,
  parentVolunteerSignupNotesMaxLength,
} from "../../../shared/parent-volunteers";
import { knex, qAll, qGet } from "../../db-query";
import { type AuthRequest, protect } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";

const router = Router();
router.use(protect);

const signupSchema = z.object({
  body: z.object({
    opportunity_id: z.string().trim().min(1),
    notes: z.string().trim().max(parentVolunteerSignupNotesMaxLength).optional(),
  }),
});

const signupParamSchema = z.object({
  params: z.object({
    id: z.string().trim().min(1),
  }),
});

interface ParentVolunteerScope {
  parentId: string;
  schoolId: string;
}

function getParentVolunteerScope(req: AuthRequest): ParentVolunteerScope {
  if (req.user.role !== "parent" || !req.user.school_id) {
    throw new AppError("Parent access required", 403);
  }

  return {
    parentId: req.user.id,
    schoolId: req.user.school_id,
  };
}

const signupColumns = `
  vs.id,
  vs.opportunity_id,
  vo.title AS opportunity_title,
  vo.event_date AS opportunity_date,
  vs.parent_id,
  vs.notes,
  vs.status,
  vs.school_id,
  vs.created_at
`;

const opportunityColumns = [
  "id",
  "title",
  "description",
  "event_date",
  "start_time",
  "end_time",
  "location",
  "max_volunteers",
  "signed_up",
  "status",
  "school_id",
  "created_at",
  "updated_at",
] as const;

type ParentVolunteerOpportunityRow = Omit<
  ParentVolunteerOpportunity,
  "my_signup_id" | "my_signup_status"
>;

function normalizeOptionalText(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function requireSignup(signup: ParentVolunteerSignup | undefined): ParentVolunteerSignup {
  if (!signup) {
    throw new AppError("Signup not found", 404);
  }

  return signup;
}

async function getSignup(
  signupId: string,
  parentId: string,
  schoolId: string,
): Promise<ParentVolunteerSignup> {
  const signup = await qGet<ParentVolunteerSignup>(
    `SELECT ${signupColumns}
       FROM volunteer_signups vs
       LEFT JOIN volunteer_opportunities vo
         ON vo.id = vs.opportunity_id
        AND vo.school_id = vs.school_id
       WHERE vs.id = ?
         AND vs.parent_id = ?
         AND vs.school_id = ?`,
    [signupId, parentId, schoolId],
  );

  return requireSignup(signup);
}

async function getSignupInTransaction(
  trx: Knex.Transaction,
  signupId: string,
  parentId: string,
  schoolId: string,
): Promise<ParentVolunteerSignup> {
  const signup = (await trx("volunteer_signups as vs")
    .select([
      "vs.id",
      "vs.opportunity_id",
      "vo.title as opportunity_title",
      "vo.event_date as opportunity_date",
      "vs.parent_id",
      "vs.notes",
      "vs.status",
      "vs.school_id",
      "vs.created_at",
    ])
    .leftJoin("volunteer_opportunities as vo", function () {
      this.on("vo.id", "=", "vs.opportunity_id").andOn("vo.school_id", "=", "vs.school_id");
    })
    .where({
      "vs.id": signupId,
      "vs.parent_id": parentId,
      "vs.school_id": schoolId,
    })
    .first()) as ParentVolunteerSignup | undefined;

  return requireSignup(signup);
}

async function listSignups(parentId: string, schoolId: string): Promise<ParentVolunteerSignup[]> {
  return qAll<ParentVolunteerSignup>(
    `SELECT ${signupColumns}
       FROM volunteer_signups vs
       LEFT JOIN volunteer_opportunities vo
         ON vo.id = vs.opportunity_id
        AND vo.school_id = vs.school_id
       WHERE vs.parent_id = ?
         AND vs.school_id = ?
       ORDER BY vo.event_date DESC, vs.created_at DESC`,
    [parentId, schoolId],
  );
}

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response<ParentVolunteerOpportunitiesResponse>) => {
    const { parentId, schoolId } = getParentVolunteerScope(req);
    const rows = await qAll<ParentVolunteerOpportunity>(
      `SELECT
             vo.id,
             vo.title,
             vo.description,
             vo.event_date,
             vo.start_time,
             vo.end_time,
             vo.location,
             vo.max_volunteers,
             vo.signed_up,
             vo.status,
             vo.school_id,
             vo.created_at,
             vo.updated_at,
             vs.id AS my_signup_id,
             vs.status AS my_signup_status
           FROM volunteer_opportunities vo
           LEFT JOIN volunteer_signups vs
             ON vs.opportunity_id = vo.id
            AND vs.parent_id = ?
            AND vs.school_id = vo.school_id
            AND vs.status != 'cancelled'
           WHERE vo.school_id = ?
             AND vo.event_date >= CURRENT_DATE
             AND vo.status IN ('open', 'full')
           ORDER BY vo.event_date ASC, vo.created_at ASC`,
      [parentId, schoolId],
    );

    res.json({ status: "success", data: rows });
  }),
);

router.get(
  "/my-signups",
  catchAsync(async (req: AuthRequest, res: Response<ParentVolunteerSignupsResponse>) => {
    const { parentId, schoolId } = getParentVolunteerScope(req);
    res.json({ status: "success", data: await listSignups(parentId, schoolId) });
  }),
);

router.post(
  "/signup",
  validate(signupSchema),
  catchAsync(async (req: AuthRequest, res: Response<ParentVolunteerSignupResponse>) => {
    const { parentId, schoolId } = getParentVolunteerScope(req);
    const payload: ParentVolunteerSignupPayload = signupSchema.shape.body.parse(req.body);

    const signupId = await knex.transaction(async (trx) => {
      const opportunity = (await trx("volunteer_opportunities")
        .select(opportunityColumns)
        .where({
          id: payload.opportunity_id,
          school_id: schoolId,
        })
        .whereRaw("event_date >= CURRENT_DATE")
        .whereIn("status", ["open", "full"])
        .first()) as ParentVolunteerOpportunityRow | undefined;

      if (!opportunity) {
        throw new AppError("Opportunity not found", 404);
      }

      const existing = (await trx("volunteer_signups")
        .select("id")
        .where({
          opportunity_id: payload.opportunity_id,
          parent_id: parentId,
          school_id: schoolId,
        })
        .whereNot("status", "cancelled")
        .first()) as { id: string } | undefined;

      if (existing) {
        throw new AppError("Already signed up", 409);
      }

      const isFull =
        opportunity.status === "full" || opportunity.signed_up >= opportunity.max_volunteers;
      const signupStatus = isFull ? "waitlisted" : "confirmed";
      const id = uuidv4();

      await trx("volunteer_signups").insert({
        id,
        opportunity_id: payload.opportunity_id,
        parent_id: parentId,
        notes: normalizeOptionalText(payload.notes),
        status: signupStatus,
        school_id: schoolId,
      });

      if (signupStatus === "confirmed") {
        const updateCount = Number(
          await trx("volunteer_opportunities")
            .where({
              id: payload.opportunity_id,
              school_id: schoolId,
              status: "open",
            })
            .whereRaw("signed_up < max_volunteers")
            .update({
              signed_up: knex.raw("signed_up + 1"),
              status: knex.raw(
                "CASE WHEN signed_up + 1 >= max_volunteers THEN 'full' ELSE 'open' END",
              ),
              updated_at: knex.fn.now(),
            }),
        );

        if (updateCount !== 1) {
          throw new AppError("Opportunity is full", 409);
        }
      }

      return id;
    });

    res
      .status(201)
      .json({ status: "success", data: await getSignup(signupId, parentId, schoolId) });
  }),
);

router.delete(
  "/signup/:id",
  validate(signupParamSchema),
  catchAsync(async (req: AuthRequest, res: Response<ParentVolunteerSignupEmptyResponse>) => {
    const { parentId, schoolId } = getParentVolunteerScope(req);
    const { id } = signupParamSchema.shape.params.parse(req.params);

    await knex.transaction(async (trx) => {
      const signup = await getSignupInTransaction(trx, id, parentId, schoolId);

      if (signup.status === "cancelled") {
        throw new AppError("Already cancelled", 400);
      }

      await trx("volunteer_signups")
        .where({
          id,
          parent_id: parentId,
          school_id: schoolId,
        })
        .update({ status: "cancelled" });

      if (signup.status === "confirmed") {
        await trx("volunteer_opportunities")
          .where({
            id: signup.opportunity_id,
            school_id: schoolId,
          })
          .update({
            signed_up: knex.raw("CASE WHEN signed_up > 0 THEN signed_up - 1 ELSE 0 END"),
            status: knex.raw(
              "CASE WHEN status = 'full' AND signed_up - 1 < max_volunteers THEN 'open' ELSE status END",
            ),
            updated_at: knex.fn.now(),
          });
      }
    });
    res.json({ status: "success", data: null });
  }),
);

export default router;
