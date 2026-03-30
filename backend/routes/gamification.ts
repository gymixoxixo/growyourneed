import { Response, Router } from "express";
import db from "../db";
import { AuthRequest, protect } from "../middleware/auth";
import { catchAsync } from "../utils/error-handler";

const router = Router();
router.use(protect);

// Aggregated gamification summary for the dashboard
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = req.user.school_id;

    const totalBadges = (
      db
        .prepare("SELECT COUNT(*) as count FROM badges WHERE school_id = ?")
        .get(schoolId) as { count: number }
    ).count;
    const totalSkills = (
      db
        .prepare("SELECT COUNT(*) as count FROM skills WHERE school_id = ?")
        .get(schoolId) as { count: number }
    ).count;
    const completedObjectives = (
      db
        .prepare(
          "SELECT COUNT(*) as count FROM objectives WHERE school_id = ? AND status = 'completed'",
        )
        .get(schoolId) as { count: number }
    ).count;
    const totalObjectives = (
      db
        .prepare("SELECT COUNT(*) as count FROM objectives WHERE school_id = ?")
        .get(schoolId) as { count: number }
    ).count;
    const overallProgress =
      totalObjectives > 0
        ? Math.round((completedObjectives / totalObjectives) * 100)
        : 0;

    const recentBadges = db
      .prepare(
        "SELECT id, name, description, icon, criteria, school_id, created_at, updated_at FROM badges WHERE school_id = ? ORDER BY created_at DESC LIMIT 5",
      )
      .all(schoolId);
    const topSkills = db
      .prepare(
        "SELECT id, student_id, name, category, level, progress, verified, verified_by, notes, school_id, created_at, updated_at FROM skills WHERE school_id = ? ORDER BY progress DESC LIMIT 5",
      )
      .all(schoolId);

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

    res.json({
      status: "success",
      data: {
        totalBadges,
        totalSkills,
        completedObjectives,
        overallProgress,
        recentBadges,
        topSkills,
        streakDays,
      },
    });
  }),
);

export default router;
