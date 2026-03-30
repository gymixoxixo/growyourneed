import { Router, type Request, type Response } from "express";
import { protect, restrictToProvider } from "../../middleware/auth";
import {
  getProviderAlerts,
  getProviderOverviewStats,
  listProviderActivity,
} from "../../services/provider-console";

const router = Router();

router.use(protect as never);
router.use(restrictToProvider as never);

router.get("/stats", (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: getProviderOverviewStats(),
  });
});

router.get("/activity", (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: listProviderActivity(),
  });
});

router.get("/alerts", (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: getProviderAlerts(),
  });
});

export default router;
