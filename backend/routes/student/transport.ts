import { Response, Router } from "express";
import type {
  StudentTransportAssignment,
  StudentTransportResponse,
} from "../../../shared/student-transport";
import { getSafeStudentTransportDriverPhone } from "../../../shared/student-transport";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { getTransportAssignmentForStudent } from "../../services/school-transport";
import { catchAsync } from "../../utils/error-handler";
import {
  getActiveStudentIdentity,
  requireStudentSchoolId,
} from "../../utils/student-identity";
import { studentTransportQuerySchema } from "../../validations";

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

function serializeStudentTransportAssignment(
  assignment: StudentTransportAssignment,
): StudentTransportAssignment {
  return {
    ...assignment,
    driver_phone: getSafeStudentTransportDriverPhone(assignment.driver_phone),
  };
}

router.get(
  "/",
  validate(studentTransportQuerySchema),
  catchAsync(async (req: AuthRequest, res: Response<StudentTransportResponse>) => {
    const schoolId = requireStudentSchoolId(req);
    const student = getActiveStudentIdentity(req);

    const response: StudentTransportResponse = {
      status: "success",
      data: student
        ? (() => {
            const assignment = getTransportAssignmentForStudent(
              schoolId,
              student.id,
            );
            return assignment
              ? serializeStudentTransportAssignment(assignment)
              : null;
          })()
        : null,
    };

    res.json(response);
  }),
);

export default router;
