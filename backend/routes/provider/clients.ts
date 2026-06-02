import { Router, type Request, type Response } from "express";
import { protect, restrictToSuperAdmin } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  getProviderClientSummary,
  listProviderClients,
} from "../../services/provider-console";
import { catchAsync } from "../../utils/error-handler";
import {
  providerListClientsQuerySchema,
  providerStatsQuerySchema,
} from "../../validations/provider";

const router = Router();

router.use(protect);
router.use(restrictToSuperAdmin);

router.get(
  "/",
  validate(providerListClientsQuerySchema),
  catchAsync(async (req: Request, res: Response) => {
    res.json({
      status: "success",
      data: listProviderClients({
        q: typeof req.query.q === "string" ? req.query.q : undefined,
        audience:
          typeof req.query.audience === "string" ? req.query.audience : undefined,
        role: typeof req.query.role === "string" ? req.query.role : undefined,
      }),
    });
  }),
);

router.get(
  "/summary",
  validate(providerStatsQuerySchema),
  catchAsync(async (_req: Request, res: Response) => {
    res.json({
      status: "success",
      data: getProviderClientSummary(),
    });
  }),
);

export default router;
