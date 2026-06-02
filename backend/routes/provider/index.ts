import { Router, type Request, type Response } from "express";
import { isProviderActivityEntityFilter } from "../../../shared/provider";
import {
  protect,
  restrictToSuperAdmin,
  type AuthRequest,
} from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  getProviderAlerts,
  getProviderOwnerCommandCenter,
  getProviderOverviewStats,
  listProviderActivity,
} from "../../services/provider-console";
import { catchAsync } from "../../utils/error-handler";
import {
  providerActivityQuerySchema,
  providerAlertsQuerySchema,
  providerStatsQuerySchema,
} from "../../validations/provider";

const router = Router();

router.use(protect);
router.use(restrictToSuperAdmin);

router.get(
  "/stats",
  validate(providerStatsQuerySchema),
  catchAsync(async (_req: Request, res: Response) => {
    res.json({
      status: "success",
      data: getProviderOverviewStats(),
    });
  }),
);

router.get(
  "/activity",
  validate(providerActivityQuerySchema),
  catchAsync(async (req: Request, res: Response) => {
    res.json({
      status: "success",
      data: listProviderActivity({
        q: typeof req.query.q === "string" ? req.query.q : undefined,
        entity_type:
          typeof req.query.entity_type === "string" &&
          isProviderActivityEntityFilter(req.query.entity_type)
            ? req.query.entity_type
            : undefined,
        page:
          typeof req.query.page === "string" ? Number(req.query.page) : undefined,
        limit:
          typeof req.query.limit === "string"
            ? Number(req.query.limit)
            : undefined,
      }),
    });
  }),
);

router.get(
  "/alerts",
  validate(providerAlertsQuerySchema),
  catchAsync(async (_req: Request, res: Response) => {
    res.json({
      status: "success",
      data: getProviderAlerts(),
    });
  }),
);

router.get(
  "/command-center",
  validate(providerStatsQuerySchema),
  catchAsync<AuthRequest>(async (req, res) => {
    res.json({
      status: "success",
      data: getProviderOwnerCommandCenter(req.user.id),
    });
  }),
);

export default router;
