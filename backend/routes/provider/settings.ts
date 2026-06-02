import { Router, type Response } from "express";
import {
  protect,
  restrictToSuperAdmin,
  type AuthRequest,
} from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  getProviderIntegrationHealth,
  testProviderIntegration,
} from "../../services/provider/infrastructure";
import {
  getProviderSettingsOverview,
  updateProviderProfileSettings,
  updateProviderThemeSettings,
} from "../../services/provider-console";
import { catchAsync } from "../../utils/error-handler";
import {
  providerIntegrationParamsSchema,
  providerSettingsProfileSchema,
  providerSettingsThemeSchema,
  providerStatsQuerySchema,
} from "../../validations/provider";

const router = Router();

router.use(protect);
router.use(restrictToSuperAdmin);

router.get(
  "/overview",
  validate(providerStatsQuerySchema),
  catchAsync<AuthRequest>(async (req, res) => {
    res.json({
      status: "success",
      data: getProviderSettingsOverview(req.user.id),
    });
  }),
);

router.get(
  "/integrations/health",
  validate(providerStatsQuerySchema),
  catchAsync<AuthRequest>(async (_req, res) => {
    res.json({
      status: "success",
      data: await getProviderIntegrationHealth(),
    });
  }),
);

router.post(
  "/integrations/:key/test",
  validate(providerIntegrationParamsSchema),
  catchAsync<AuthRequest>(async (req, res) => {
    res.json({
      status: "success",
      data: await testProviderIntegration(req.params.key),
    });
  }),
);

router.patch(
  "/profile",
  validate(providerSettingsProfileSchema),
  catchAsync<AuthRequest>(async (req, res) => {
    res.json({
      status: "success",
      data: updateProviderProfileSettings(req.user.id, req.body ?? {}),
    });
  }),
);

router.patch(
  "/theme",
  validate(providerSettingsThemeSchema),
  catchAsync<AuthRequest>(async (req, res) => {
    res.json({
      status: "success",
      data: updateProviderThemeSettings(req.user.id, req.body ?? {}),
    });
  }),
);

export default router;
