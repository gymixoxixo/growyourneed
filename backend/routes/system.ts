import { Response, Router } from "express";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { catchAsync } from "../utils/error-handler";
import { systemSettingsSchema } from "../validations";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const data = db
      .prepare("SELECT key, value, school_id FROM settings WHERE school_id = ?")
      .all(req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(systemSettingsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { settings } = req.body;

    const insert = db.prepare(
      "INSERT OR REPLACE INTO settings (key, value, school_id) VALUES (?, ?, ?)",
    );

    const transaction = db.transaction((items) => {
      for (const item of items)
        insert.run(item.key, item.value, req.user.school_id);
    });

    transaction(settings);

    res.json({ status: "success" });
  }),
);

export default router;
