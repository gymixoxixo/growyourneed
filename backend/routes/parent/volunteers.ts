import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import db from "../../db";
import { AuthRequest, protect } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";

const router = Router();
router.use(protect);

interface VolunteerOpportunityRow {
  id: string;
  title: string;
  description: string | null;
  event_date: string;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  max_volunteers: number;
  signed_up: number;
  status: "open" | "full" | "closed" | "cancelled";
  school_id: string;
  created_at: string;
  updated_at: string;
  // joined
  my_signup_id: string | null;
  my_signup_status: string | null;
}

interface VolunteerSignupRow {
  id: string;
  opportunity_id: string;
  opportunity_title: string | null;
  opportunity_date: string | null;
  parent_id: string;
  notes: string | null;
  status: "confirmed" | "cancelled" | "waitlisted";
  school_id: string;
  created_at: string;
}

const signupSchema = z.object({
  opportunity_id: z.string().min(1),
  notes: z.string().max(300).optional(),
});

// GET /api/parent/volunteers — upcoming opportunities with my signup status
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT vo.*,
                vs.id as my_signup_id,
                vs.status as my_signup_status
         FROM volunteer_opportunities vo
         LEFT JOIN volunteer_signups vs
           ON vs.opportunity_id = vo.id AND vs.parent_id = ?
         WHERE vo.school_id = ? AND vo.event_date >= date('now') AND vo.status IN ('open','full')
         ORDER BY vo.event_date ASC`,
      )
      .all(req.user.id, req.user.school_id) as VolunteerOpportunityRow[];
    res.json({ status: "success", data: rows });
  }),
);

// GET /api/parent/volunteers/my-signups — parent's registered volunteer activities
router.get(
  "/my-signups",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const rows = db
      .prepare(
        `SELECT vs.*, vo.title as opportunity_title, vo.event_date as opportunity_date
         FROM volunteer_signups vs
         LEFT JOIN volunteer_opportunities vo ON vs.opportunity_id = vo.id
         WHERE vs.parent_id = ? AND vs.school_id = ?
         ORDER BY vo.event_date DESC`,
      )
      .all(req.user.id, req.user.school_id) as VolunteerSignupRow[];
    res.json({ status: "success", data: rows });
  }),
);

// POST /api/parent/volunteers/signup
router.post(
  "/signup",
  validate(signupSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const { opportunity_id, notes } = req.body as z.infer<typeof signupSchema>;

    const opp = db
      .prepare(
        `SELECT id, title, description, event_date, start_time, end_time, location, max_volunteers, signed_up, status, school_id, created_at, updated_at FROM volunteer_opportunities WHERE id = ? AND school_id = ? AND status IN ('open','full')`,
      )
      .get(opportunity_id, req.user.school_id) as
      | VolunteerOpportunityRow
      | undefined;
    if (!opp) return next(new AppError("Opportunity not found", 404));

    const existing = db
      .prepare(
        `SELECT id FROM volunteer_signups WHERE opportunity_id = ? AND parent_id = ? AND status != 'cancelled'`,
      )
      .get(opportunity_id, req.user.id);
    if (existing) return next(new AppError("Already signed up", 409));

    const isFull = opp.signed_up >= opp.max_volunteers;
    const signupStatus = isFull ? "waitlisted" : "confirmed";

    const id = uuidv4();
    db.prepare(
      `INSERT INTO volunteer_signups (id, opportunity_id, parent_id, notes, status, school_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      opportunity_id,
      req.user.id,
      notes ?? null,
      signupStatus,
      req.user.school_id,
    );

    if (!isFull) {
      db.prepare(
        `UPDATE volunteer_opportunities SET signed_up = signed_up + 1,
         status = CASE WHEN signed_up + 1 >= max_volunteers THEN 'full' ELSE 'open' END,
         updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?`,
      ).run(opportunity_id, req.user.school_id);
    }

    res
      .status(201)
      .json({ status: "success", data: { id, status: signupStatus } });
  }),
);

// DELETE /api/parent/volunteers/signup/:id — cancel signup
router.delete(
  "/signup/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const signup = db
      .prepare(
        `SELECT id, opportunity_id, parent_id, notes, status, school_id, created_at FROM volunteer_signups WHERE id = ? AND parent_id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.id, req.user.school_id) as
      | VolunteerSignupRow
      | undefined;
    if (!signup) return next(new AppError("Signup not found", 404));
    if (signup.status === "cancelled")
      return next(new AppError("Already cancelled", 400));

    db.prepare(
      `UPDATE volunteer_signups SET status = 'cancelled' WHERE id = ? AND school_id = ?`,
    ).run(req.params.id, req.user.school_id);

    if (signup.status === "confirmed") {
      db.prepare(
        `UPDATE volunteer_opportunities SET signed_up = MAX(0, signed_up - 1),
         status = CASE WHEN status = 'full' AND signed_up - 1 < max_volunteers THEN 'open' ELSE status END,
         updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?`,
      ).run(signup.opportunity_id, req.user.school_id);
    }

    res.json({ status: "success", data: null });
  }),
);

export default router;
