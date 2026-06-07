import { Response, Router } from "express";
import type {
  SchoolSystemSettingInput,
  SchoolSystemSettingRow,
  SchoolSystemSettingsResponse,
} from "../../shared/school-settings";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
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
  catchAsync(
    async (req: AuthRequest, res: Response<SchoolSystemSettingsResponse>) => {
      const schoolId = requireSchoolId(req);
      const data = db
        .prepare(
          "SELECT key, value, school_id FROM settings WHERE school_id = ? ORDER BY key ASC",
        )
        .all(schoolId) as SchoolSystemSettingRow[];
      res.json({ status: "success", data });
    },
  ),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(systemSettingsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const { settings } = req.body as { settings: SchoolSystemSettingInput[] };

    const insert = db.prepare(
      "INSERT OR REPLACE INTO settings (key, value, school_id) VALUES (?, ?, ?)",
    );

    const transaction = db.transaction((items: SchoolSystemSettingInput[]) => {
      for (const item of items)
        insert.run(item.key, item.value, schoolId);
    });

    transaction(settings);

    res.json({ status: "success" });
  }),
);

export default router;
