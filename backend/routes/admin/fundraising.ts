import { type Response, Router } from "express";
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
import { knex, qAll, qGet, qRun } from "../../db-query";
import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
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

type DonationCreateBody = Omit<AdminFundraisingDonationCreatePayload, "campaign_id">;
type NumericValue = number | string;

interface DbFundraisingCampaign
  extends Omit<AdminFundraisingCampaign, "goal_amount" | "raised_amount" | "donor_count"> {
  goal_amount: NumericValue;
  raised_amount: NumericValue;
  donor_count: NumericValue;
}

interface DbFundraisingDonation extends Omit<AdminFundraisingDonation, "amount" | "is_anonymous"> {
  amount: NumericValue;
  is_anonymous: number | string | boolean;
}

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

function textOrExisting(value: string | undefined, existing: string | null): string | null {
  return value === undefined ? existing : normalizeOptionalText(value);
}

function toNumber(value: NumericValue): number {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) ? numericValue : 0;
}

function toBooleanNumber(value: number | string | boolean): number {
  if (typeof value === "boolean") {
    return value ? 1 : 0;
  }
  if (typeof value === "string" && value.toLowerCase() === "true") {
    return 1;
  }
  return toNumber(value);
}

function normalizeCampaign(row: DbFundraisingCampaign): AdminFundraisingCampaign {
  return {
    ...row,
    goal_amount: toNumber(row.goal_amount),
    raised_amount: toNumber(row.raised_amount),
    donor_count: toNumber(row.donor_count),
  };
}

function normalizeDonation(row: DbFundraisingDonation): AdminFundraisingDonation {
  return {
    ...row,
    amount: toNumber(row.amount),
    is_anonymous: toBooleanNumber(row.is_anonymous),
  };
}

async function selectCampaignById(
  id: string,
  schoolId: string,
): Promise<AdminFundraisingCampaign | undefined> {
  const row = await qGet<DbFundraisingCampaign>(
    `SELECT ${CAMPAIGN_COLUMNS}
     FROM fundraising_campaigns c
     WHERE c.id = ? AND c.school_id = ?`,
    [id, schoolId],
  );
  return row ? normalizeCampaign(row) : undefined;
}

async function getCampaignOrThrow(id: string, schoolId: string): Promise<AdminFundraisingCampaign> {
  const campaign = await selectCampaignById(id, schoolId);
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
    const rows = await qAll<DbFundraisingCampaign>(sql, params);
    const data = rows.map(normalizeCampaign);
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

    await qRun(
      `INSERT INTO fundraising_campaigns (
         id, title, description, goal_amount, start_date, end_date, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        payload.title.trim(),
        normalizeOptionalText(payload.description),
        payload.goal_amount,
        payload.start_date,
        normalizeOptionalText(payload.end_date),
        status,
        schoolId,
      ],
    );

    const data = await getCampaignOrThrow(id, schoolId);
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/campaigns/:id",
  validate(fundraisingCampaignUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getCampaignOrThrow(req.params.id, schoolId);
    const payload = req.body as AdminFundraisingCampaignUpdatePayload;

    await qRun(
      `UPDATE fundraising_campaigns
       SET title = ?,
           description = ?,
           goal_amount = ?,
           start_date = ?,
           end_date = ?,
           status = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        payload.title === undefined ? existing.title : payload.title.trim(),
        textOrExisting(payload.description, existing.description),
        payload.goal_amount ?? existing.goal_amount,
        payload.start_date ?? existing.start_date,
        textOrExisting(payload.end_date, existing.end_date),
        payload.status ?? existing.status,
        req.params.id,
        schoolId,
      ],
    );

    const data = await getCampaignOrThrow(req.params.id, schoolId);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/campaigns/:id",
  validate(fundraisingCampaignIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    await getCampaignOrThrow(req.params.id, schoolId);

    await knex.transaction(async (trx) => {
      await trx.raw("DELETE FROM fundraising_donations WHERE campaign_id = ? AND school_id = ?", [
        req.params.id,
        schoolId,
      ]);
      await trx.raw("DELETE FROM fundraising_campaigns WHERE id = ? AND school_id = ?", [
        req.params.id,
        schoolId,
      ]);
    });

    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

router.get(
  "/campaigns/:id/donations",
  validate(fundraisingDonationListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    await getCampaignOrThrow(req.params.id, schoolId);
    const rows = await qAll<DbFundraisingDonation>(
      `SELECT ${DONATION_COLUMNS}
       FROM fundraising_donations
       WHERE campaign_id = ? AND school_id = ?
       ORDER BY donated_at DESC`,
      [req.params.id, schoolId],
    );
    const data = rows.map(normalizeDonation);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/campaigns/:id/donations",
  validate(fundraisingDonationSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    await getCampaignOrThrow(req.params.id, schoolId);
    const payload = req.body as DonationCreateBody;
    const id = uuidv4();

    await knex.transaction(async (trx) => {
      await trx.raw(
        `INSERT INTO fundraising_donations (
           id, campaign_id, donor_name, donor_email, amount, is_anonymous,
           message, school_id
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          req.params.id,
          payload.donor_name.trim(),
          normalizeOptionalText(payload.donor_email ?? undefined),
          payload.amount,
          payload.is_anonymous ? 1 : 0,
          normalizeOptionalText(payload.message ?? undefined),
          schoolId,
        ],
      );

      await trx.raw(
        `UPDATE fundraising_campaigns
         SET raised_amount = raised_amount + ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
        [payload.amount, req.params.id, schoolId],
      );
    });

    const row = await qGet<DbFundraisingDonation>(
      `SELECT ${DONATION_COLUMNS}
       FROM fundraising_donations
       WHERE id = ? AND school_id = ?`,
      [id, schoolId],
    );
    if (!row) {
      throw new AppError("Created donation could not be loaded", 500);
    }
    const data = normalizeDonation(row);
    res.status(201).json({ status: "success", data });
  }),
);

export default router;
