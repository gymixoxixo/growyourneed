import { type Response, Router } from "express";
import type {
  AdminGamificationBadgeSummary,
  AdminGamificationSkillSummary,
  AdminGamificationSummary,
} from "../../shared/admin-gamification";
import { qAll, qGet } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { adminGamificationSummaryReadSchema } from "../validations";

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

const BADGE_COLUMNS = "id, name, description, icon, criteria, school_id, created_at, updated_at";
const SKILL_COLUMNS =
  "id, student_id, name, category, level, progress, verified, verified_by, notes, school_id, created_at, updated_at";

interface CountRow {
  count: number | string | null;
}

type SkillSummaryRow = Omit<AdminGamificationSkillSummary, "progress" | "verified"> & {
  progress: number | string | null;
  verified: boolean | number | string | null;
};

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function toNumber(value: number | string | null | undefined, label: string): number {
  const numericValue = Number(value ?? 0);
  if (!Number.isFinite(numericValue)) {
    throw new AppError(`${label} is invalid`, 422);
  }
  return numericValue;
}

function normalizeStoredBoolean(value: boolean | number | string | null): 0 | 1 {
  if (value === true || value === 1 || value === "1") {
    return 1;
  }
  return 0;
}

async function readCount(sql: string, schoolId: string): Promise<number> {
  const row = await qGet<CountRow>(sql, [schoolId]);
  return toNumber(row?.count, "Gamification count");
}

function mapSkillSummary(row: SkillSummaryRow): AdminGamificationSkillSummary {
  return {
    ...row,
    progress: toNumber(row.progress, "Skill progress"),
    verified: normalizeStoredBoolean(row.verified),
  };
}

async function readObjectiveProgress(schoolId: string) {
  const completedObjectives = await readCount(
    "SELECT COUNT(*) as count FROM objectives WHERE school_id = ? AND status = 'completed'",
    schoolId,
  );
  const totalObjectives = await readCount(
    "SELECT COUNT(*) as count FROM objectives WHERE school_id = ?",
    schoolId,
  );
  const overallProgress =
    totalObjectives > 0 ? Math.round((completedObjectives / totalObjectives) * 100) : 0;

  return { completedObjectives, overallProgress };
}

function countConsecutiveAttendanceDays(recentAttendance: Array<{ date: string }>): number {
  let streakDays = 0;
  const today = new Date();
  for (let i = 0; i < recentAttendance.length; i++) {
    const expected = new Date(today);
    expected.setDate(today.getDate() - i);
    const expectedStr = expected.toISOString().split("T")[0];
    if (recentAttendance[i]?.date !== expectedStr) {
      break;
    }
    streakDays += 1;
  }
  return streakDays;
}

async function readStreakDays(schoolId: string): Promise<number> {
  const recentAttendance = await qAll<{ date: string }>(
    "SELECT DISTINCT date FROM attendance WHERE school_id = ? AND status = 'present' ORDER BY date DESC LIMIT 30",
    [schoolId],
  );
  return countConsecutiveAttendanceDays(recentAttendance);
}

async function buildGamificationSummary(schoolId: string): Promise<AdminGamificationSummary> {
  const totalBadges = await readCount(
    "SELECT COUNT(*) as count FROM badges WHERE school_id = ?",
    schoolId,
  );
  const totalSkills = await readCount(
    "SELECT COUNT(*) as count FROM skills WHERE school_id = ?",
    schoolId,
  );
  const { completedObjectives, overallProgress } = await readObjectiveProgress(schoolId);
  const recentBadges = await qAll<AdminGamificationBadgeSummary>(
    `SELECT ${BADGE_COLUMNS} FROM badges WHERE school_id = ? ORDER BY created_at DESC LIMIT 5`,
    [schoolId],
  );
  const topSkills = (
    await qAll<SkillSummaryRow>(
      `SELECT ${SKILL_COLUMNS} FROM skills WHERE school_id = ? ORDER BY progress DESC LIMIT 5`,
      [schoolId],
    )
  ).map(mapSkillSummary);

  return {
    totalBadges,
    totalSkills,
    completedObjectives,
    overallProgress,
    recentBadges,
    topSkills,
    streakDays: await readStreakDays(schoolId),
  };
}

router.get(
  "/",
  validate(adminGamificationSummaryReadSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = await buildGamificationSummary(requireSchoolId(req));
    res.json({ status: "success", data });
  }),
);

export default router;
