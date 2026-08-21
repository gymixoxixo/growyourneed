import { type Request, type Response, Router } from "express";
import { type AuthRequest, protect, restrictToSuperAdmin } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  getProviderMarketplaceOverview,
  updateProviderModuleCatalog,
} from "../../services/provider-console";
import { catchAsync } from "../../utils/error-handler";
import {
  providerStatsQuerySchema,
  providerUpdateMarketplaceModuleSchema,
} from "../../validations/provider";

const router = Router();

router.use(protect);
router.use(restrictToSuperAdmin);

router.get(
  "/overview",
  validate(providerStatsQuerySchema),
  catchAsync(async (_req: Request, res: Response) => {
    res.json({
      status: "success",
      data: await getProviderMarketplaceOverview(),
    });
  }),
);

router.patch(
  "/modules/:key",
  validate(providerUpdateMarketplaceModuleSchema),
  catchAsync<AuthRequest>(async (req, res) => {
    res.json({
      status: "success",
      data: await updateProviderModuleCatalog(req.params.key, req.body ?? {}, req.user.id),
    });
  }),
);

export default router;
