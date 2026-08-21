import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictToSuperAdmin } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  changePlanSchema,
  createSchoolSchema,
  extendTrialSchema,
  recordBillingEventSchema,
  updateSchoolSchema,
} from "../validations";

const router = Router();
router.use(protect);
router.use(restrictToSuperAdmin);

interface SchoolRow {
  id: string;
  name: string;
  slug: string;
  tenant_type: "school" | "individual";
  plan: "starter" | "professional" | "enterprise";
  status: "trial" | "active" | "suspended" | "cancelled";
  max_students: number;
  max_teachers: number;
  admin_email: string;
  logo_url: string | null;
  timezone: string;
  country: string | null;
  trial_ends_at: string | null;
  created_at: string;
  updated_at: string;
  student_count: number;
  teacher_count: number;
}

interface CreateSchoolBody {
  name: string;
  slug: string;
  plan: "starter" | "professional" | "enterprise";
  admin_email: string;
  max_students: number;
  max_teachers: number;
  timezone: string;
  country?: string;
  trial_ends_at?: string;
}

interface SchoolStatsRow {
  total_schools: number;
  active_schools: number;
  trial_schools: number;
  suspended_schools: number;
  starter_schools: number;
  professional_schools: number;
  enterprise_schools: number;
  total_students: number;
  total_teachers: number;
}

const SCHOOL_WITH_USAGE_SELECT = `
  s.id, s.name, s.slug, s.tenant_type, s.plan, s.status,
  s.max_students, s.max_teachers, s.admin_email,
  s.logo_url, s.timezone, s.country,
  s.trial_ends_at, s.created_at, s.updated_at,
  (SELECT COUNT(*) FROM students st WHERE st.school_id = s.id) AS student_count,
  (SELECT COUNT(*) FROM users u WHERE u.school_id = s.id
    AND u.role IN ('teacher','staff','admin') AND u.is_super_admin = 0) AS teacher_count
`;

// GET /api/saas — list all schools with live usage counts
router.get(
  "/",
  catchAsync(async (_req: AuthRequest, res: Response) => {
    const schools = await qAll<SchoolRow>(
      `SELECT
         s.id, s.name, s.slug, s.tenant_type, s.plan, s.status,
         s.max_students, s.max_teachers, s.admin_email,
         s.logo_url, s.timezone, s.country,
         s.trial_ends_at, s.created_at, s.updated_at,
         (SELECT COUNT(*) FROM students st WHERE st.school_id = s.id) AS student_count,
         (SELECT COUNT(*) FROM users u WHERE u.school_id = s.id
           AND u.role IN ('teacher','staff','admin') AND u.is_super_admin = 0) AS teacher_count
       FROM schools s
       WHERE s.tenant_type = 'school'
       ORDER BY s.created_at DESC`,
      [],
    );
    res.json({ status: "success", data: schools });
  }),
);

// GET /api/saas/stats — platform-wide aggregate statistics
router.get(
  "/stats",
  catchAsync(async (_req: AuthRequest, res: Response) => {
    const stats = await qGet<SchoolStatsRow>(
      `SELECT
         COUNT(*) AS total_schools,
         SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_schools,
         SUM(CASE WHEN status = 'trial' THEN 1 ELSE 0 END) AS trial_schools,
         SUM(CASE WHEN status = 'suspended' THEN 1 ELSE 0 END) AS suspended_schools,
         SUM(CASE WHEN plan = 'starter' THEN 1 ELSE 0 END) AS starter_schools,
         SUM(CASE WHEN plan = 'professional' THEN 1 ELSE 0 END) AS professional_schools,
         SUM(CASE WHEN plan = 'enterprise' THEN 1 ELSE 0 END) AS enterprise_schools,
         (SELECT COUNT(*)
            FROM students st
           WHERE EXISTS (
             SELECT 1
               FROM schools s2
              WHERE s2.id = st.school_id
                AND s2.tenant_type = 'school'
           )) AS total_students,
         (SELECT COUNT(*) FROM users
           WHERE role IN ('teacher','staff','admin')
             AND is_super_admin = 0
             AND EXISTS (
               SELECT 1
                 FROM schools s2
                WHERE s2.id = users.school_id
                  AND s2.tenant_type = 'school'
             )) AS total_teachers
       FROM schools
       WHERE tenant_type = 'school'`,
      [],
    );
    res.json({ status: "success", data: stats });
  }),
);

// GET /api/saas/:id — single school detail
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const school = await qGet<SchoolRow>(
      `SELECT
         s.id, s.name, s.slug, s.tenant_type, s.plan, s.status,
         s.max_students, s.max_teachers, s.admin_email,
         s.logo_url, s.timezone, s.country,
         s.trial_ends_at, s.created_at, s.updated_at,
         (SELECT COUNT(*) FROM students st WHERE st.school_id = s.id) AS student_count,
         (SELECT COUNT(*) FROM users u WHERE u.school_id = s.id
           AND u.role IN ('teacher','staff','admin') AND u.is_super_admin = 0) AS teacher_count
       FROM schools s
       WHERE s.id = ? AND s.tenant_type = 'school'`,
      [req.params.id],
    );
    if (!school) {
      throw new AppError("School not found.", 404);
    }
    res.json({ status: "success", data: school });
  }),
);

// POST /api/saas — create a new school tenant
router.post(
  "/",
  validate(createSchoolSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const body = req.body as CreateSchoolBody;

    const existing = await qGet<{ id: string }>(
      "SELECT id FROM schools WHERE slug = ? AND tenant_type = 'school'",
      [body.slug],
    );
    if (existing) {
      throw new AppError(`A school with slug '${body.slug}' already exists.`, 409);
    }

    const id = uuidv4();
    const now = new Date().toISOString();
    await qRun(
      `INSERT INTO schools
         (id, name, slug, tenant_type, plan, status, max_students, max_teachers,
          admin_email, timezone, country, trial_ends_at, created_at, updated_at)
       VALUES (?, ?, ?, 'school', ?, 'trial', ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        body.name,
        body.slug,
        body.plan ?? "starter",
        body.max_students ?? 500,
        body.max_teachers ?? 50,
        body.admin_email,
        body.timezone ?? "UTC",
        body.country ?? null,
        body.trial_ends_at ?? null,
        now,
        now,
      ],
    );

    const school = await qGet<SchoolRow>(
      `SELECT ${SCHOOL_WITH_USAGE_SELECT}
       FROM schools s
       WHERE s.id = ? AND s.tenant_type = 'school'`,
      [id],
    );
    res.status(201).json({ status: "success", data: school });
  }),
);

// PUT /api/saas/:id — update school metadata
router.put(
  "/:id",
  validate(updateSchoolSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const school = await qGet<{ id: string }>(
      "SELECT id FROM schools WHERE id = ? AND tenant_type = 'school'",
      [req.params.id],
    );
    if (!school) {
      throw new AppError("School not found.", 404);
    }

    const allowed = [
      "name",
      "plan",
      "status",
      "admin_email",
      "max_students",
      "max_teachers",
      "timezone",
      "country",
      "logo_url",
      "trial_ends_at",
    ] as const;

    const updates: string[] = [];
    const values: (string | number | null)[] = [];
    for (const field of allowed) {
      if (Object.hasOwn(req.body, field)) {
        updates.push(`${field} = ?`);
        values.push((req.body as Record<string, string | number | null>)[field]);
      }
    }

    if (updates.length === 0) {
      throw new AppError("No valid fields provided for update.", 400);
    }

    updates.push("updated_at = ?");
    values.push(new Date().toISOString());
    values.push(req.params.id);

    await qRun(
      `UPDATE schools SET ${updates.join(", ")} WHERE id = ? AND tenant_type = 'school'`,
      values,
    );

    const updated = await qGet<SchoolRow>(
      `SELECT
         s.id, s.name, s.slug, s.tenant_type, s.plan, s.status,
         s.max_students, s.max_teachers, s.admin_email,
         s.logo_url, s.timezone, s.country,
         s.trial_ends_at, s.created_at, s.updated_at,
         (SELECT COUNT(*) FROM students st WHERE st.school_id = s.id) AS student_count,
         (SELECT COUNT(*) FROM users u WHERE u.school_id = s.id
           AND u.role IN ('teacher','staff','admin') AND u.is_super_admin = 0) AS teacher_count
       FROM schools s WHERE s.id = ? AND s.tenant_type = 'school'`,
      [req.params.id],
    );
    res.json({ status: "success", data: updated });
  }),
);

// POST /api/saas/:id/suspend — suspend a school
router.post(
  "/:id/suspend",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const school = await qGet<{ id: string; status: string }>(
      "SELECT id, status FROM schools WHERE id = ? AND tenant_type = 'school'",
      [req.params.id],
    );
    if (!school) throw new AppError("School not found.", 404);
    if (school.status === "suspended") {
      throw new AppError("School is already suspended.", 409);
    }

    await qRun(
      "UPDATE schools SET status = 'suspended', updated_at = ? WHERE id = ? AND tenant_type = 'school'",
      [new Date().toISOString(), req.params.id],
    );
    res.json({
      status: "success",
      data: { id: req.params.id, status: "suspended" },
    });
  }),
);

// POST /api/saas/:id/activate — activate / reactivate a school
router.post(
  "/:id/activate",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const school = await qGet<{ id: string; status: string }>(
      "SELECT id, status FROM schools WHERE id = ? AND tenant_type = 'school'",
      [req.params.id],
    );
    if (!school) throw new AppError("School not found.", 404);
    if (school.status === "active") {
      throw new AppError("School is already active.", 409);
    }

    await qRun(
      "UPDATE schools SET status = 'active', updated_at = ? WHERE id = ? AND tenant_type = 'school'",
      [new Date().toISOString(), req.params.id],
    );
    res.json({
      status: "success",
      data: { id: req.params.id, status: "active" },
    });
  }),
);

// DELETE /api/saas/:id — soft-delete (set status = 'cancelled')
router.delete(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const school = await qGet<{ id: string }>(
      "SELECT id FROM schools WHERE id = ? AND tenant_type = 'school'",
      [req.params.id],
    );
    if (!school) throw new AppError("School not found.", 404);

    await qRun(
      "UPDATE schools SET status = 'cancelled', updated_at = ? WHERE id = ? AND tenant_type = 'school'",
      [new Date().toISOString(), req.params.id],
    );
    res.json({
      status: "success",
      data: { id: req.params.id, status: "cancelled" },
    });
  }),
);

// ── Billing row type ──────────────────────────────────────────────────────────

interface BillingEventRow {
  id: string;
  school_id: string;
  event_type:
    | "plan_change"
    | "trial_extension"
    | "payment"
    | "refund"
    | "suspension"
    | "reactivation"
    | "cancellation"
    | "note";
  old_value: string | null;
  new_value: string | null;
  amount: number | null;
  currency: string;
  notes: string | null;
  created_by: string;
  created_at: string;
}

const BILLING_EVENT_COLUMNS =
  "id, school_id, event_type, old_value, new_value, amount, currency, notes, created_by, created_at";

interface SchoolUsageRow {
  student_count: number | string | null;
  teacher_count: number | string | null;
  course_count: number | string | null;
  active_enrollment_count: number | string | null;
  invoice_count: number | string | null;
  revenue_total: number | string | null;
  attendance_records: number | string | null;
  assignment_count: number | string | null;
  storage_doc_count: number | string | null;
}

interface SchoolUsage {
  student_count: number;
  teacher_count: number;
  course_count: number;
  active_enrollment_count: number;
  invoice_count: number;
  revenue_total: number;
  attendance_records: number;
  assignment_count: number;
  storage_doc_count: number;
}

function toUsageNumber(value: number | string | null | undefined): number {
  if (value === null || value === undefined) return 0;
  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : 0;
}

function normalizeSchoolUsage(row: SchoolUsageRow | undefined): SchoolUsage {
  return {
    student_count: toUsageNumber(row?.student_count),
    teacher_count: toUsageNumber(row?.teacher_count),
    course_count: toUsageNumber(row?.course_count),
    active_enrollment_count: toUsageNumber(row?.active_enrollment_count),
    invoice_count: toUsageNumber(row?.invoice_count),
    revenue_total: toUsageNumber(row?.revenue_total),
    attendance_records: toUsageNumber(row?.attendance_records),
    assignment_count: toUsageNumber(row?.assignment_count),
    storage_doc_count: toUsageNumber(row?.storage_doc_count),
  };
}

// ── GET /api/saas/:id/billing — paginated billing event log ──────────────────

router.get(
  "/:id/billing",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const school = await qGet<{ id: string }>(
      "SELECT id FROM schools WHERE id = ? AND tenant_type = 'school'",
      [req.params.id],
    );
    if (!school) throw new AppError("School not found.", 404);

    const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10));
    const limit = 25;
    const offset = (page - 1) * limit;

    const events = await qAll<BillingEventRow>(
      `SELECT id, school_id, event_type, old_value, new_value,
              amount, currency, notes, created_by, created_at
       FROM school_billing_events
       WHERE school_id = ?
       ORDER BY created_at DESC
       LIMIT ? OFFSET ?`,
      [req.params.id, limit, offset],
    );

    const total = await qGet<{ count: number }>(
      "SELECT COUNT(*) as count FROM school_billing_events WHERE school_id = ?",
      [req.params.id],
    );

    res.json({
      status: "success",
      data: events,
      meta: {
        page,
        limit,
        total: total?.count ?? 0,
        totalPages: Math.ceil((total?.count ?? 0) / limit),
      },
    });
  }),
);

// ── GET /api/saas/:id/usage — live usage metrics for a school ────────────────

router.get(
  "/:id/usage",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const school = await qGet<{
      id: string;
      max_students: number;
      max_teachers: number;
    }>(
      "SELECT id, max_students, max_teachers FROM schools WHERE id = ? AND tenant_type = 'school'",
      [req.params.id],
    );
    if (!school) throw new AppError("School not found.", 404);

    const sid = req.params.id;
    const usageRow = await qGet<SchoolUsageRow>(
      `SELECT
           (SELECT COUNT(*) FROM students WHERE school_id = ?) AS student_count,
           (SELECT COUNT(*) FROM users WHERE school_id = ?
             AND role IN ('teacher','staff','admin') AND is_super_admin = 0) AS teacher_count,
           (SELECT COUNT(*) FROM courses WHERE school_id = ?) AS course_count,
           (SELECT COUNT(*) FROM enrollments WHERE school_id = ? AND status = 'active') AS active_enrollment_count,
           (SELECT COUNT(*) FROM invoices WHERE school_id = ?) AS invoice_count,
           (SELECT COALESCE(SUM(amount),0) FROM invoices WHERE school_id = ? AND status = 'paid') AS revenue_total,
           (SELECT COUNT(*) FROM attendance WHERE school_id = ?) AS attendance_records,
           (SELECT COUNT(*) FROM assignments WHERE school_id = ?) AS assignment_count,
           (SELECT COUNT(*) FROM documents WHERE school_id = ?) AS storage_doc_count`,
      [sid, sid, sid, sid, sid, sid, sid, sid, sid],
    );
    const usage = normalizeSchoolUsage(usageRow);

    res.json({
      status: "success",
      data: {
        ...usage,
        max_students: school.max_students,
        max_teachers: school.max_teachers,
        student_utilization:
          school.max_students > 0
            ? Math.round((usage.student_count / school.max_students) * 100)
            : 0,
        teacher_utilization:
          school.max_teachers > 0
            ? Math.round((usage.teacher_count / school.max_teachers) * 100)
            : 0,
      },
    });
  }),
);

// ── POST /api/saas/:id/plan — change the plan + log billing event ─────────────

router.post(
  "/:id/plan",
  validate(changePlanSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const body = req.body as {
      plan: "starter" | "professional" | "enterprise";
      max_students?: number;
      max_teachers?: number;
      notes?: string;
    };

    const school = await qGet<{
      id: string;
      plan: string;
      max_students: number;
      max_teachers: number;
    }>(
      "SELECT id, plan, max_students, max_teachers FROM schools WHERE id = ? AND tenant_type = 'school'",
      [req.params.id],
    );
    if (!school) throw new AppError("School not found.", 404);

    const PLAN_DEFAULTS: Record<
      "starter" | "professional" | "enterprise",
      { max_students: number; max_teachers: number }
    > = {
      starter: { max_students: 500, max_teachers: 50 },
      professional: { max_students: 2000, max_teachers: 200 },
      enterprise: { max_students: 10000, max_teachers: 500 },
    };

    const defaults = PLAN_DEFAULTS[body.plan];
    const newMaxStudents = body.max_students ?? defaults.max_students;
    const newMaxTeachers = body.max_teachers ?? defaults.max_teachers;
    const now = new Date().toISOString();

    await qRun(
      `UPDATE schools
       SET plan = ?, status = 'active', max_students = ?, max_teachers = ?, updated_at = ?
       WHERE id = ? AND tenant_type = 'school'`,
      [body.plan, newMaxStudents, newMaxTeachers, now, req.params.id],
    );

    await qRun(
      `INSERT INTO school_billing_events
         (id, school_id, event_type, old_value, new_value, notes, created_by, created_at)
       VALUES (?, ?, 'plan_change', ?, ?, ?, ?, ?)`,
      [uuidv4(), req.params.id, school.plan, body.plan, body.notes ?? null, req.user.id, now],
    );

    const updated = await qGet<SchoolRow>(
      `SELECT s.id, s.name, s.slug, s.plan, s.status,
              s.tenant_type,
              s.max_students, s.max_teachers, s.admin_email,
              s.logo_url, s.timezone, s.country,
              s.trial_ends_at, s.created_at, s.updated_at,
              (SELECT COUNT(*) FROM students st WHERE st.school_id = s.id) AS student_count,
              (SELECT COUNT(*) FROM users u WHERE u.school_id = s.id
                AND u.role IN ('teacher','staff','admin') AND u.is_super_admin = 0) AS teacher_count
       FROM schools s WHERE s.id = ? AND s.tenant_type = 'school'`,
      [req.params.id],
    );

    res.json({ status: "success", data: updated });
  }),
);

// ── POST /api/saas/:id/trial — extend trial expiry ───────────────────────────

router.post(
  "/:id/trial",
  validate(extendTrialSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const body = req.body as { trial_ends_at: string; notes?: string };

    const school = await qGet<{
      id: string;
      status: string;
      trial_ends_at: string | null;
    }>("SELECT id, status, trial_ends_at FROM schools WHERE id = ? AND tenant_type = 'school'", [
      req.params.id,
    ]);
    if (!school) throw new AppError("School not found.", 404);

    const now = new Date().toISOString();

    await qRun(
      "UPDATE schools SET trial_ends_at = ?, status = 'trial', updated_at = ? WHERE id = ? AND tenant_type = 'school'",
      [body.trial_ends_at, now, req.params.id],
    );

    await qRun(
      `INSERT INTO school_billing_events
         (id, school_id, event_type, old_value, new_value, notes, created_by, created_at)
       VALUES (?, ?, 'trial_extension', ?, ?, ?, ?, ?)`,
      [
        uuidv4(),
        req.params.id,
        school.trial_ends_at,
        body.trial_ends_at,
        body.notes ?? null,
        req.user.id,
        now,
      ],
    );

    res.json({
      status: "success",
      data: { id: req.params.id, trial_ends_at: body.trial_ends_at },
    });
  }),
);

// ── POST /api/saas/:id/billing — record a manual billing event (payment/note) ─

router.post(
  "/:id/billing",
  validate(recordBillingEventSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const body = req.body as {
      event_type: BillingEventRow["event_type"];
      amount?: number;
      currency?: string;
      notes?: string;
    };

    const school = await qGet<{ id: string }>(
      "SELECT id FROM schools WHERE id = ? AND tenant_type = 'school'",
      [req.params.id],
    );
    if (!school) throw new AppError("School not found.", 404);

    const id = uuidv4();
    const now = new Date().toISOString();

    await qRun(
      `INSERT INTO school_billing_events
         (id, school_id, event_type, amount, currency, notes, created_by, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        req.params.id,
        body.event_type,
        body.amount ?? null,
        body.currency ?? "USD",
        body.notes ?? null,
        req.user.id,
        now,
      ],
    );

    const event = await qGet<BillingEventRow>(
      `SELECT ${BILLING_EVENT_COLUMNS} FROM school_billing_events WHERE id = ?`,
      [id],
    );
    res.status(201).json({ status: "success", data: event });
  }),
);

export default router;
