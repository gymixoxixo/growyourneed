import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { AppError, catchAsync } from "../../utils/error-handler";
import {
  fundraisingCampaignCreateSchema,
  fundraisingCampaignUpdateSchema,
  fundraisingDonationSchema,
} from "../../validations";

interface CampaignRow {
  id: string;
  title: string;
  description: string | null;
  goal_amount: number;
  raised_amount: number;
  start_date: string;
  end_date: string | null;
  status: "draft" | "active" | "completed" | "cancelled";
  school_id: string;
  created_at: string;
  updated_at: string;
}

interface DonationRow {
  id: string;
  campaign_id: string;
  donor_name: string;
  donor_email: string | null;
  amount: number;
  is_anonymous: number;
  message: string | null;
  donated_at: string;
  school_id: string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin", "staff"));

// GET /api/admin/fundraising/campaigns
router.get(
  "/campaigns",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { status } = req.query as { status?: string };
    let sql = `SELECT id, title, description, goal_amount, raised_amount, start_date, end_date, status, school_id, created_at, updated_at, (SELECT COUNT(*) FROM fundraising_donations d WHERE d.campaign_id = c.id) AS donor_count
               FROM fundraising_campaigns c WHERE c.school_id = ?`;
    const params: string[] = [req.user.school_id];
    if (status) {
      sql += ` AND c.status = ?`;
      params.push(status);
    }
    sql += ` ORDER BY c.created_at DESC`;
    const campaigns = db.prepare(sql).all(...params) as (CampaignRow & {
      donor_count: number;
    })[];
    res.json({ status: "success", data: campaigns });
  }),
);

// POST /api/admin/fundraising/campaigns
router.post(
  "/campaigns",
  validate(fundraisingCampaignCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { title, description, goal_amount, start_date, end_date } =
      req.body as {
        title: string;
        description?: string;
        goal_amount: number;
        start_date: string;
        end_date?: string;
      };
    if (!title || !goal_amount || !start_date)
      throw new AppError("title, goal_amount, start_date are required", 400);
    const id = uuidv4();
    db.prepare(
      `INSERT INTO fundraising_campaigns (id, title, description, goal_amount, start_date, end_date, status, school_id)
       VALUES (?, ?, ?, ?, ?, ?, 'draft', ?)`,
    ).run(
      id,
      title,
      description ?? null,
      goal_amount,
      start_date,
      end_date ?? null,
      req.user.school_id,
    );
    const campaign = db
      .prepare(
        `SELECT id, title, description, goal_amount, raised_amount, start_date, end_date, status, school_id, created_at, updated_at FROM fundraising_campaigns WHERE id = ?`,
      )
      .get(id) as CampaignRow;
    res.status(201).json({ status: "success", data: campaign });
  }),
);

// PUT /api/admin/fundraising/campaigns/:id
router.put(
  "/campaigns/:id",
  validate(fundraisingCampaignUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const existing = db
      .prepare(
        `SELECT id, title, description, goal_amount, raised_amount, start_date, end_date, status, school_id, created_at, updated_at FROM fundraising_campaigns WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as CampaignRow | undefined;
    if (!existing) throw new AppError("Campaign not found", 404);
    const { title, description, goal_amount, start_date, end_date, status } =
      req.body as {
        title?: string;
        description?: string;
        goal_amount?: number;
        start_date?: string;
        end_date?: string;
        status?: string;
      };
    db.prepare(
      `UPDATE fundraising_campaigns SET title = ?, description = ?, goal_amount = ?, start_date = ?, end_date = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ).run(
      title ?? existing.title,
      description ?? existing.description,
      goal_amount ?? existing.goal_amount,
      start_date ?? existing.start_date,
      end_date ?? existing.end_date,
      status ?? existing.status,
      req.params.id,
    );
    res.json({ status: "success", data: null });
  }),
);

// GET /api/admin/fundraising/campaigns/:id/donations
router.get(
  "/campaigns/:id/donations",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const campaign = db
      .prepare(
        `SELECT id FROM fundraising_campaigns WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!campaign) throw new AppError("Campaign not found", 404);
    const donations = db
      .prepare(
        `SELECT id, campaign_id, donor_name, donor_email, amount, is_anonymous, message, donated_at, school_id FROM fundraising_donations WHERE campaign_id = ? ORDER BY donated_at DESC`,
      )
      .all(req.params.id) as DonationRow[];
    res.json({ status: "success", data: donations });
  }),
);

// POST /api/admin/fundraising/campaigns/:id/donations
router.post(
  "/campaigns/:id/donations",
  validate(fundraisingDonationSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const campaign2 = db
      .prepare(
        `SELECT id, title, description, goal_amount, raised_amount, start_date, end_date, status, school_id, created_at, updated_at FROM fundraising_campaigns WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id) as CampaignRow | undefined;
    if (!campaign2) throw new AppError("Campaign not found", 404);

    const { donor_name, donor_email, amount, is_anonymous, message } =
      req.body as {
        donor_name: string;
        donor_email?: string;
        amount: number;
        is_anonymous?: boolean;
        message?: string;
      };
    if (!donor_name || !amount)
      throw new AppError("donor_name and amount are required", 400);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO fundraising_donations (id, campaign_id, donor_name, donor_email, amount, is_anonymous, message, school_id)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      req.params.id,
      donor_name,
      donor_email ?? null,
      amount,
      is_anonymous ? 1 : 0,
      message ?? null,
      req.user.school_id,
    );

    // Update raised_amount
    db.prepare(
      `UPDATE fundraising_campaigns SET raised_amount = raised_amount + ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`,
    ).run(amount, req.params.id);

    const donation = db
      .prepare(
        `SELECT id, campaign_id, donor_name, donor_email, amount, is_anonymous, message, donated_at, school_id FROM fundraising_donations WHERE id = ?`,
      )
      .get(id) as DonationRow;
    res.status(201).json({ status: "success", data: donation });
  }),
);

export default router;
