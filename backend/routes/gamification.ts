import { Response, Router } from "express";
import type {
  AdminGamificationBadgeSummary,
  AdminGamificationSkillSummary,
  AdminGamificationSummary,
} from "../../shared/admin-gamification";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import type { CountRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import { adminGamificationSummaryReadSchema } from "../validations";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

const BADGE_COLUMNS =
  "id, name, description, icon, criteria, school_id, created_at, updated_at";
const SKILL_COLUMNS =
  "id, student_id, name, category, level, progress, verified, verified_by, notes, school_id, created_at, updated_at";

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function readCount(sql: string, schoolId: string): number {
  const row = db.prepare(sql).get(schoolId) as CountRow | undefined;
  return row?.count ?? 0;
}

// Aggregated gamification summary for the dashboard
router.get(
  "/",
  validate(adminGamificationSummaryReadSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);

    const totalBadges = readCount(
      "SELECT COUNT(*) as count FROM badges WHERE school_id = ?",
      schoolId,
    );
    const totalSkills = readCount(
      "SELECT COUNT(*) as count FROM skills WHERE school_id = ?",
      schoolId,
    );
    const completedObjectives = readCount(
      "SELECT COUNT(*) as count FROM objectives WHERE school_id = ? AND status = 'completed'",
      schoolId,
    );
    const totalObjectives = readCount(
      "SELECT COUNT(*) as count FROM objectives WHERE school_id = ?",
      schoolId,
    );
    const overallProgress =
      totalObjectives > 0
        ? Math.round((completedObjectives / totalObjectives) * 100)
        : 0;

    const recentBadges = db
      .prepare(
        `SELECT ${BADGE_COLUMNS} FROM badges WHERE school_id = ? ORDER BY created_at DESC LIMIT 5`,
      )
      .all(schoolId) as AdminGamificationBadgeSummary[];
    const topSkills = db
      .prepare(
        `SELECT ${SKILL_COLUMNS} FROM skills WHERE school_id = ? ORDER BY progress DESC LIMIT 5`,
      )
      .all(schoolId) as AdminGamificationSkillSummary[];

    // Calculate streak: consecutive days with activity (attendance records)
    const recentAttendance = db
      .prepare(
        "SELECT DISTINCT date FROM attendance WHERE school_id = ? AND status = 'present' ORDER BY date DESC LIMIT 30",
      )
      .all(schoolId) as Array<{ date: string }>;
    let streakDays = 0;
    const today = new Date();
    for (let i = 0; i < recentAttendance.length; i++) {
      const expected = new Date(today);
      expected.setDate(today.getDate() - i);
      const expectedStr = expected.toISOString().split("T")[0];
      if (recentAttendance[i]?.date === expectedStr) {
        streakDays++;
      } else {
        break;
      }
    }

    const data: AdminGamificationSummary = {
      totalBadges,
      totalSkills,
      completedObjectives,
      overallProgress,
      recentBadges,
      topSkills,
      streakDays,
    };

    res.json({
      status: "success",
      data,
    });
  }),
);

export default router;
