import { Router, type Request, type Response } from "express";
import { protect, restrictToProvider } from "../../middleware/auth";
import { getProviderGrowthOverview } from "../../services/provider-console";

const router = Router();

router.use(protect as never);
router.use(restrictToProvider as never);

router.get("/overview", (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: getProviderGrowthOverview(),
  });
});

export default router;
