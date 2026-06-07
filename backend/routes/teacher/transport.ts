import { Response, Router } from "express";
import { getSafeStudentTransportDriverPhone } from "../../../shared/student-transport";
import type {
  TeacherTransportAssignment,
  TeacherTransportResponse,
} from "../../../shared/teacher-transport";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { listTransportAssignmentsForStudents } from "../../services/school-transport";
import { AppError, catchAsync } from "../../utils/error-handler";
import { schoolRoleStudentQuerySchema } from "../../validations";

interface StudentIdRow {
  id: string;
}

const router = Router();
router.use(protect);
router.use(restrictTo("teacher"));

function serializeTeacherTransportAssignment(
  assignment: TeacherTransportAssignment,
): TeacherTransportAssignment {
  return {
    ...assignment,
    driver_phone: getSafeStudentTransportDriverPhone(assignment.driver_phone),
  };
}

router.get(
  "/",
  validate(schoolRoleStudentQuerySchema),
  catchAsync(
    async (req: AuthRequest, res: Response<TeacherTransportResponse>) => {
      if (!req.user.school_id) {
        throw new AppError("School-scoped access required", 403);
      }
      const studentId =
        typeof req.query.student_id === "string"
          ? req.query.student_id
          : undefined;

      let sql = `
      SELECT DISTINCT s.id
      FROM students s
      INNER JOIN enrollments e
        ON e.student_id = s.id
       AND e.school_id = s.school_id
      INNER JOIN courses c
        ON c.id = e.course_id
       AND c.school_id = s.school_id
      WHERE s.school_id = ?
        AND c.teacher_id = ?
    `;
      const params: string[] = [req.user.school_id, req.user.id];

      if (studentId) {
        sql += " AND s.id = ?";
        params.push(studentId);
      }

      const studentIds = (db.prepare(sql).all(...params) as StudentIdRow[]).map(
        (row) => row.id,
      );
      const data = listTransportAssignmentsForStudents(
        req.user.school_id,
        studentIds,
      ).map(serializeTeacherTransportAssignment);
      const response: TeacherTransportResponse = {
        status: "success",
        results: data.length,
        data,
      };
      res.json(response);
    },
  ),
);

export default router;
