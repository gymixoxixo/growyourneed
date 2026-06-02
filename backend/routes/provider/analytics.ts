import { Router, type Request, type Response } from "express";
import { protect, restrictToSuperAdmin } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { getProviderAnalyticsOverview } from "../../services/provider-console";
import { providerStatsQuerySchema } from "../../validations/provider";

const router = Router();

router.use(protect);
router.use(restrictToSuperAdmin);

router.get("/overview", validate(providerStatsQuerySchema), (_req: Request, res: Response) => {
  res.json({
    status: "success",
    data: getProviderAnalyticsOverview(),
  });
});

export default router;
