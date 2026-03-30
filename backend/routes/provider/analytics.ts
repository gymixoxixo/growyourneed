import { Router, type Request, type Response } from "express";
import { protect, restrictToProvider } from "../../middleware/auth";
import { getProviderAnalyticsOverview } from "../../services/provider-console";

const router = Router();

router.use(protect as never);
router.use(restrictToProvider as never);

router.get("/overview", (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: getProviderAnalyticsOverview(),
  });
});

export default router;
