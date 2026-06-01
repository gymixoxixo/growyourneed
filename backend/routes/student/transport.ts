import { Response, Router } from "express";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { getTransportAssignmentForStudent } from "../../services/school-transport";
import { AppError, catchAsync } from "../../utils/error-handler";

interface StudentIdentityRow {
  id: string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    if (!req.user.school_id) {
      throw new AppError("School-scoped access required", 403);
    }

    const student = db
      .prepare("SELECT id FROM students WHERE email = ? AND school_id = ?")
      .get(req.user.email, req.user.school_id) as StudentIdentityRow | undefined;

    const data = student
      ? getTransportAssignmentForStudent(req.user.school_id, student.id)
      : null;

    res.json({ status: "success", data });
  }),
);

export default router;
