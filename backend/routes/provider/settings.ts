import { Router, type Response } from "express";
import {
  protect,
  restrictToProvider,
  type AuthRequest,
} from "../../middleware/auth";
import {
  getProviderSettingsOverview,
  updateProviderProfileSettings,
  updateProviderThemeSettings,
} from "../../services/provider-console";

const router = Router();

router.use(protect as never);
router.use(restrictToProvider as never);

router.get("/overview", (req: AuthRequest, res: Response) => {
  res.json({
    status: "ok",
    data: getProviderSettingsOverview(req.user.id),
  });
});

router.patch("/profile", (req: AuthRequest, res: Response) => {
  res.json({
    status: "ok",
    data: updateProviderProfileSettings(req.user.id, req.body ?? {}),
  });
});

router.patch("/theme", (req: AuthRequest, res: Response) => {
  res.json({
    status: "ok",
    data: updateProviderThemeSettings(req.user.id, req.body ?? {}),
  });
});

export default router;
