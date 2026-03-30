import { Router, type Request, type Response } from "express";
import { protect, restrictToProvider } from "../../middleware/auth";
import {
  getProviderMarketplaceOverview,
  updateProviderModuleCatalog,
} from "../../services/provider-console";

const router = Router();

router.use(protect as never);
router.use(restrictToProvider as never);

router.get("/overview", (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: getProviderMarketplaceOverview(),
  });
});

router.patch("/modules/:key", (req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: updateProviderModuleCatalog(req.params.key, req.body ?? {}),
  });
});

export default router;
