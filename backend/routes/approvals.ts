import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type { z } from "zod";
import type {
  AdminApplicationApproval,
  AdminApproval,
  AdminApprovalDecision,
  AdminApprovalListFilters,
  AdminApprovalStatus,
  AdminApprovalType,
  AdminLeaveApproval,
} from "../../shared/admin-approvals";
import { qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { approvalActionSchema, approvalListSchema } from "../validations";

type ApprovalListQuery = NonNullable<z.infer<typeof approvalListSchema>["query"]>;
type ApprovalActionBody = z.infer<typeof approvalActionSchema>["body"];

type LeaveApprovalRow = {
  id: string;
  user_id: string;
  leave_type: string;
  start_date: string;
  end_date: string;
  reason: string | null;
  status: "pending" | "approved" | "rejected";
  approved_by: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
  user_name: string | null;
};

type ApplicationApprovalRow = {
  id: string;
  student_name: string;
  parent_name: string;
  email: string;
  phone: string | null;
  grade_applying_for: string | null;
  status: string;
  notes: string | null;
  school_id: string;
  created_at: string;
  updated_at: string;
};

type ApprovalAuditInput = {
  req: AuthRequest;
  type: AdminApprovalType;
  id: string;
  decision: AdminApprovalDecision;
  reason: string | null;
  schoolId: string;
};

const LEAVE_COLUMNS =
  "l.id, l.user_id, l.type AS leave_type, l.start_date, l.end_date, l.reason, l.status, l.approved_by, l.school_id, l.created_at, l.updated_at, u.name AS user_name";
const APPLICATION_COLUMNS =
  "id, student_name, parent_name, email, phone, grade_applying_for, status, notes, school_id, created_at, updated_at";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped access required", 403);
  }
  return req.user.school_id;
}

function parseListQuery(req: AuthRequest): ApprovalListQuery {
  return (
    approvalListSchema.parse({
      params: req.params,
      query: req.query,
      body: req.body,
    }).query ?? {}
  );
}

function parseActionBody(req: AuthRequest): ApprovalActionBody {
  return approvalActionSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function normalizeOptionalReason(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function mapApplicationStatus(status: string): AdminApprovalStatus | null {
  if (status === "submitted") return "pending";
  if (status === "accepted") return "approved";
  if (status === "rejected") return "rejected";
  return null;
}

function mapLeaveApproval(row: LeaveApprovalRow): AdminLeaveApproval {
  return {
    id: `leave:${row.id}`,
    entity_id: row.id,
    type: "leave",
    status: row.status,
    source_status: row.status,
    requested_by: row.user_id,
    requested_by_name: row.user_name,
    decided_by: row.approved_by,
    reason: row.reason,
    school_id: row.school_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
    leave_type: row.leave_type,
    start_date: row.start_date,
    end_date: row.end_date,
  };
}

function mapApplicationApproval(row: ApplicationApprovalRow): AdminApplicationApproval | null {
  const status = mapApplicationStatus(row.status);
  if (!status) return null;

  return {
    id: `application:${row.id}`,
    entity_id: row.id,
    type: "application",
    status,
    source_status: row.status,
    requested_by: row.email,
    requested_by_name: row.parent_name,
    decided_by: null,
    reason: row.notes,
    school_id: row.school_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
    student_name: row.student_name,
    parent_name: row.parent_name,
    email: row.email,
    phone: row.phone,
    grade_applying_for: row.grade_applying_for,
    notes: row.notes,
  };
}

function matchesFilters(item: AdminApproval, filters: AdminApprovalListFilters): boolean {
  if (filters.type && item.type !== filters.type) return false;
  if (filters.status && item.status !== filters.status) return false;
  return true;
}

async function getLeaveApproval(
  id: string,
  schoolId: string,
): Promise<AdminLeaveApproval | undefined> {
  const row = await qGet<LeaveApprovalRow>(
    `SELECT ${LEAVE_COLUMNS}
       FROM leave_requests l
       LEFT JOIN users u ON u.id = l.user_id AND u.school_id = l.school_id
       WHERE l.id = ? AND l.school_id = ?`,
    [id, schoolId],
  );
  return row ? mapLeaveApproval(row) : undefined;
}

async function getApplicationApproval(
  id: string,
  schoolId: string,
): Promise<AdminApplicationApproval | undefined> {
  const row = await qGet<ApplicationApprovalRow>(
    `SELECT ${APPLICATION_COLUMNS}
       FROM applications
       WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
  if (!row) return;
  return mapApplicationApproval(row) ?? undefined;
}

async function getApproval(
  type: AdminApprovalType,
  id: string,
  schoolId: string,
): Promise<AdminApproval | undefined> {
  return type === "leave" ? getLeaveApproval(id, schoolId) : getApplicationApproval(id, schoolId);
}

async function getApprovalRows(
  schoolId: string,
  filters: AdminApprovalListFilters,
): Promise<AdminApproval[]> {
  const approvals: AdminApproval[] = [];

  if (!filters.type || filters.type === "leave") {
    const leaves = await qAll<LeaveApprovalRow>(
      `SELECT ${LEAVE_COLUMNS}
       FROM leave_requests l
       LEFT JOIN users u ON u.id = l.user_id AND u.school_id = l.school_id
       WHERE l.school_id = ?
       ORDER BY l.created_at DESC`,
      [schoolId],
    );
    approvals.push(...leaves.map(mapLeaveApproval));
  }

  if (!filters.type || filters.type === "application") {
    const applications = await qAll<ApplicationApprovalRow>(
      `SELECT ${APPLICATION_COLUMNS}
       FROM applications
       WHERE school_id = ?
       ORDER BY created_at DESC`,
      [schoolId],
    );
    approvals.push(
      ...applications
        .map(mapApplicationApproval)
        .filter((item): item is AdminApplicationApproval => item !== null),
    );
  }

  return approvals
    .filter((item) => matchesFilters(item, filters))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
}

function nextApplicationStatus(decision: AdminApprovalDecision) {
  return decision === "approved" ? "accepted" : "rejected";
}

async function writeApprovalAudit({
  req,
  type,
  id,
  decision,
  reason,
  schoolId,
}: ApprovalAuditInput) {
  await qRun(
    `INSERT INTO audit_logs (
       id, user_id, action, entity_type, entity_id, details, school_id
     ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      uuidv4(),
      req.user.id,
      "APPROVAL",
      type.toUpperCase(),
      id,
      `${decision}${reason ? `: ${reason}` : ""}`,
      schoolId,
    ],
  );
}

router.get(
  "/",
  validate(approvalListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const filters = parseListQuery(req);
    const data = await getApprovalRows(schoolId, filters);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/:type/:id",
  validate(approvalActionSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const type = req.params.type as AdminApprovalType;
    const id = req.params.id;
    const existing = await getApproval(type, id, schoolId);
    if (!existing) throw new AppError("Approval record not found", 404);

    const { decision, reason } = parseActionBody(req);
    const normalizedReason = normalizeOptionalReason(reason);

    if (type === "leave") {
      await qRun(
        `UPDATE leave_requests
         SET status = ?,
             approved_by = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
        [decision, req.user.id, id, schoolId],
      );
    } else {
      await qRun(
        `UPDATE applications
         SET status = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
        [nextApplicationStatus(decision), id, schoolId],
      );
    }

    await writeApprovalAudit({
      req,
      type,
      id,
      decision,
      reason: normalizedReason,
      schoolId,
    });

    const data = await getApproval(type, id, schoolId);
    if (!data) throw new AppError("Updated approval could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

export default router;
