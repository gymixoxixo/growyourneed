import { type Response, Router } from "express";
import type {
  SchoolSystemSettingInput,
  SchoolSystemSettingRow,
  SchoolSystemSettingsResponse,
} from "../../shared/school-settings";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { listSchoolSettings, upsertSchoolSettings } from "../services/school-settings";
import { AppError, catchAsync } from "../utils/error-handler";
import { schoolSettingsReadSchema, systemSettingsSchema } from "../validations";

const router = Router();
router.use(protect);

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School context is required", 403);
  }
  return req.user.school_id;
}

router.get(
  "/",
  restrictTo("admin"),
  validate(schoolSettingsReadSchema),
  catchAsync(async (req: AuthRequest, res: Response<SchoolSystemSettingsResponse>) => {
    const schoolId = requireSchoolId(req);
    const data: SchoolSystemSettingRow[] = await listSchoolSettings(schoolId);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(systemSettingsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { settings } = req.body as { settings: SchoolSystemSettingInput[] };
    await upsertSchoolSettings(schoolId, settings);

    res.json({ status: "success" });
  }),
);

export default router;
