import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  parentVolunteerSignupNotesMaxLength,
  type ParentVolunteerOpportunitiesResponse,
  type ParentVolunteerOpportunity,
  type ParentVolunteerSignup,
  type ParentVolunteerSignupEmptyResponse,
  type ParentVolunteerSignupPayload,
  type ParentVolunteerSignupResponse,
  type ParentVolunteerSignupsResponse,
} from "../../../shared/parent-volunteers";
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

function normalizeOptionalText(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function getSignup(
  signupId: string,
  parentId: string,
  schoolId: string,
): ParentVolunteerSignup {
  const signup = db
    .prepare(
      `SELECT ${signupColumns}
       FROM volunteer_signups vs
       LEFT JOIN volunteer_opportunities vo
         ON vo.id = vs.opportunity_id
        AND vo.school_id = vs.school_id
       WHERE vs.id = ?
         AND vs.parent_id = ?
         AND vs.school_id = ?`,
    )
    .get(signupId, parentId, schoolId) as ParentVolunteerSignup | undefined;

  if (!signup) {
    throw new AppError("Signup not found", 404);
  }

  return signup;
}

function listSignups(
  parentId: string,
  schoolId: string,
): ParentVolunteerSignup[] {
  return db
    .prepare(
      `SELECT ${signupColumns}
       FROM volunteer_signups vs
       LEFT JOIN volunteer_opportunities vo
         ON vo.id = vs.opportunity_id
        AND vo.school_id = vs.school_id
       WHERE vs.parent_id = ?
         AND vs.school_id = ?
       ORDER BY vo.event_date DESC, vs.created_at DESC`,
    )
    .all(parentId, schoolId) as ParentVolunteerSignup[];
}

router.get(
  "/",
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<ParentVolunteerOpportunitiesResponse>,
    ) => {
      const { parentId, schoolId } = getParentVolunteerScope(req);
      const rows = db
        .prepare(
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
             AND vo.event_date >= date('now')
             AND vo.status IN ('open', 'full')
           ORDER BY vo.event_date ASC, vo.created_at ASC`,
        )
        .all(parentId, schoolId) as ParentVolunteerOpportunity[];

      res.json({ status: "success", data: rows });
    },
  ),
);

router.get(
  "/my-signups",
  catchAsync(
    async (req: AuthRequest, res: Response<ParentVolunteerSignupsResponse>) => {
      const { parentId, schoolId } = getParentVolunteerScope(req);
      res.json({ status: "success", data: listSignups(parentId, schoolId) });
    },
  ),
);

router.post(
  "/signup",
  validate(signupSchema),
  catchAsync(
    async (req: AuthRequest, res: Response<ParentVolunteerSignupResponse>) => {
      const { parentId, schoolId } = getParentVolunteerScope(req);
      const payload: ParentVolunteerSignupPayload =
        signupSchema.shape.body.parse(req.body);

      const createSignup = db.transaction(() => {
        const opportunity = db
          .prepare(
            `SELECT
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
               school_id,
               created_at,
               updated_at
             FROM volunteer_opportunities
             WHERE id = ?
               AND school_id = ?
               AND event_date >= date('now')
               AND status IN ('open', 'full')`,
          )
          .get(payload.opportunity_id, schoolId) as
          | Omit<
              ParentVolunteerOpportunity,
              "my_signup_id" | "my_signup_status"
            >
          | undefined;

        if (!opportunity) {
          throw new AppError("Opportunity not found", 404);
        }

        const existing = db
          .prepare(
            `SELECT id
             FROM volunteer_signups
             WHERE opportunity_id = ?
               AND parent_id = ?
               AND school_id = ?
               AND status != 'cancelled'`,
          )
          .get(payload.opportunity_id, parentId, schoolId) as
          | { id: string }
          | undefined;

        if (existing) {
          throw new AppError("Already signed up", 409);
        }

        const isFull =
          opportunity.status === "full" ||
          opportunity.signed_up >= opportunity.max_volunteers;
        const signupStatus = isFull ? "waitlisted" : "confirmed";
        const id = uuidv4();

        db.prepare(
          `INSERT INTO volunteer_signups (
             id,
             opportunity_id,
             parent_id,
             notes,
             status,
             school_id
           )
           VALUES (?, ?, ?, ?, ?, ?)`,
        ).run(
          id,
          payload.opportunity_id,
          parentId,
          normalizeOptionalText(payload.notes),
          signupStatus,
          schoolId,
        );

        if (signupStatus === "confirmed") {
          db.prepare(
            `UPDATE volunteer_opportunities
             SET signed_up = signed_up + 1,
                 status = CASE
                   WHEN signed_up + 1 >= max_volunteers THEN 'full'
                   ELSE 'open'
                 END,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?
               AND school_id = ?`,
          ).run(payload.opportunity_id, schoolId);
        }

        return getSignup(id, parentId, schoolId);
      });

      res.status(201).json({ status: "success", data: createSignup() });
    },
  ),
);

router.delete(
  "/signup/:id",
  validate(signupParamSchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<ParentVolunteerSignupEmptyResponse>,
    ) => {
      const { parentId, schoolId } = getParentVolunteerScope(req);
      const { id } = signupParamSchema.shape.params.parse(req.params);

      const cancelSignup = db.transaction(() => {
        const signup = getSignup(id, parentId, schoolId);

        if (signup.status === "cancelled") {
          throw new AppError("Already cancelled", 400);
        }

        db.prepare(
          `UPDATE volunteer_signups
           SET status = 'cancelled'
           WHERE id = ?
             AND parent_id = ?
             AND school_id = ?`,
        ).run(id, parentId, schoolId);

        if (signup.status === "confirmed") {
          db.prepare(
            `UPDATE volunteer_opportunities
             SET signed_up = CASE
                   WHEN signed_up > 0 THEN signed_up - 1
                   ELSE 0
                 END,
                 status = CASE
                   WHEN status = 'full' AND signed_up - 1 < max_volunteers THEN 'open'
                   ELSE status
                 END,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = ?
               AND school_id = ?`,
          ).run(signup.opportunity_id, schoolId);
        }

        return signup;
      });

      cancelSignup();
      res.json({ status: "success", data: null });
    },
  ),
);

export default router;
