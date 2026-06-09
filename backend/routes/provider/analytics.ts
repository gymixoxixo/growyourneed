import { type Request, type Response, Router } from "express";
import { protect, restrictToSuperAdmin } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { getProviderAnalyticsOverview } from "../../services/provider-console";
import { catchAsync } from "../../utils/error-handler";
import { providerStatsQuerySchema } from "../../validations/provider";

const router = Router();

router.use(protect);
router.use(restrictToSuperAdmin);

router.get(
  "/overview",
  validate(providerStatsQuerySchema),
  catchAsync(async (_req: Request, res: Response) => {
    res.json({
      status: "success",
      data: await getProviderAnalyticsOverview(),
    });
  }),
);

export default router;
