import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminFundraisingCampaign,
  AdminFundraisingCampaignCreatePayload,
  AdminFundraisingCampaignFilters,
  AdminFundraisingCampaignStatus,
  AdminFundraisingCampaignUpdatePayload,
  AdminFundraisingDonation,
  AdminFundraisingDonationCreatePayload,
} from "../../../shared/admin-fundraising";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  fundraisingCampaignCreateSchema,
  fundraisingCampaignIdSchema,
  fundraisingCampaignListSchema,
  fundraisingCampaignUpdateSchema,
  fundraisingDonationListSchema,
  fundraisingDonationSchema,
} from "../../validations";

type DonationCreateBody = Omit<
  AdminFundraisingDonationCreatePayload,
  "campaign_id"
>;

const CAMPAIGN_COLUMNS =
  "c.id, c.title, c.description, c.goal_amount, c.raised_amount, c.start_date, c.end_date, c.status, c.school_id, c.created_at, c.updated_at, (SELECT COUNT(*) FROM fundraising_donations d WHERE d.campaign_id = c.id AND d.school_id = c.school_id) AS donor_count";
const DONATION_COLUMNS =
  "id, campaign_id, donor_name, donor_email, amount, is_anonymous, message, donated_at, school_id";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  const schoolId = req.user.school_id;
  if (!schoolId) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return schoolId;
}

function normalizeOptionalText(value: string | undefined): string | null {
  if (value === undefined) {
    return null;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function textOrExisting(
  value: string | undefined,
  existing: string | null,
): string | null {
  return value === undefined ? existing : normalizeOptionalText(value);
}

function selectCampaignById(
  id: string,
  schoolId: string,
): AdminFundraisingCampaign | undefined {
  return db
    .prepare(
      `SELECT ${CAMPAIGN_COLUMNS}
       FROM fundraising_campaigns c
       WHERE c.id = ? AND c.school_id = ?`,
    )
    .get(id, schoolId) as AdminFundraisingCampaign | undefined;
}

function getCampaignOrThrow(
  id: string,
  schoolId: string,
): AdminFundraisingCampaign {
  const campaign = selectCampaignById(id, schoolId);
  if (!campaign) {
    throw new AppError("Campaign not found", 404);
  }
  return campaign;
}

router.get(
  "/campaigns",
  validate(fundraisingCampaignListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const filters = req.query as AdminFundraisingCampaignFilters;
    let sql = `SELECT ${CAMPAIGN_COLUMNS}
               FROM fundraising_campaigns c
               WHERE c.school_id = ?`;
    const params: string[] = [schoolId];

    if (filters.status) {
      sql += " AND c.status = ?";
      params.push(filters.status);
    }

    sql += " ORDER BY c.created_at DESC";
    const data = db.prepare(sql).all(...params) as AdminFundraisingCampaign[];
    res.json({ status: "success", data });
  }),
);

router.post(
  "/campaigns",
  validate(fundraisingCampaignCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const payload = req.body as AdminFundraisingCampaignCreatePayload;
    const id = uuidv4();
    const status: AdminFundraisingCampaignStatus = payload.status ?? "active";

    db.prepare(
      `INSERT INTO fundraising_campaigns (
         id, title, description, goal_amount, start_date, end_date, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      payload.title.trim(),
      normalizeOptionalText(payload.description),
      payload.goal_amount,
      payload.start_date,
      normalizeOptionalText(payload.end_date),
      status,
      schoolId,
    );

    const data = getCampaignOrThrow(id, schoolId);
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/campaigns/:id",
  validate(fundraisingCampaignUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getCampaignOrThrow(req.params.id, schoolId);
    const payload = req.body as AdminFundraisingCampaignUpdatePayload;

    db.prepare(
      `UPDATE fundraising_campaigns
       SET title = ?,
           description = ?,
           goal_amount = ?,
           start_date = ?,
           end_date = ?,
           status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      payload.title === undefined ? existing.title : payload.title.trim(),
      textOrExisting(payload.description, existing.description),
      payload.goal_amount ?? existing.goal_amount,
      payload.start_date ?? existing.start_date,
      textOrExisting(payload.end_date, existing.end_date),
      payload.status ?? existing.status,
      req.params.id,
      schoolId,
    );

    const data = getCampaignOrThrow(req.params.id, schoolId);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/campaigns/:id",
  validate(fundraisingCampaignIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    getCampaignOrThrow(req.params.id, schoolId);

    db.transaction(() => {
      db.prepare(
        "DELETE FROM fundraising_donations WHERE campaign_id = ? AND school_id = ?",
      ).run(req.params.id, schoolId);
      db.prepare(
        "DELETE FROM fundraising_campaigns WHERE id = ? AND school_id = ?",
      ).run(req.params.id, schoolId);
    })();

    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

router.get(
  "/campaigns/:id/donations",
  validate(fundraisingDonationListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    getCampaignOrThrow(req.params.id, schoolId);
    const data = db
      .prepare(
        `SELECT ${DONATION_COLUMNS}
         FROM fundraising_donations
         WHERE campaign_id = ? AND school_id = ?
         ORDER BY donated_at DESC`,
      )
      .all(req.params.id, schoolId) as AdminFundraisingDonation[];
    res.json({ status: "success", data });
  }),
);

router.post(
  "/campaigns/:id/donations",
  validate(fundraisingDonationSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    getCampaignOrThrow(req.params.id, schoolId);
    const payload = req.body as DonationCreateBody;
    const id = uuidv4();

    db.transaction(() => {
      db.prepare(
        `INSERT INTO fundraising_donations (
           id, campaign_id, donor_name, donor_email, amount, is_anonymous,
           message, school_id
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      ).run(
        id,
        req.params.id,
        payload.donor_name.trim(),
        normalizeOptionalText(payload.donor_email ?? undefined),
        payload.amount,
        payload.is_anonymous ? 1 : 0,
        normalizeOptionalText(payload.message ?? undefined),
        schoolId,
      );

      db.prepare(
        `UPDATE fundraising_campaigns
         SET raised_amount = raised_amount + ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
      ).run(payload.amount, req.params.id, schoolId);
    })();

    const data = db
      .prepare(
        `SELECT ${DONATION_COLUMNS}
         FROM fundraising_donations
         WHERE id = ? AND school_id = ?`,
      )
      .get(id, schoolId) as AdminFundraisingDonation | undefined;
    if (!data) {
      throw new AppError("Created donation could not be loaded", 500);
    }
    res.status(201).json({ status: "success", data });
  }),
);

export default router;
