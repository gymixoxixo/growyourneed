import { type Request, type Response, Router } from "express";
import { type AuthRequest, protect, restrictToSuperAdmin } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  changeProviderSchoolPlan,
  createProviderSchool,
  extendProviderSchoolTrial,
  getProviderSchoolBilling,
  getProviderSchoolDetail,
  getProviderSchoolUsage,
  listProviderSchools,
  recordProviderSchoolBillingEvent,
  setProviderSchoolLifecycle,
  updateProviderSchool,
  updateProviderSchoolTransportLocation,
} from "../../services/provider-console";
import { catchAsync } from "../../utils/error-handler";
import {
  providerChangePlanSchema,
  providerCreateSchoolSchema,
  providerExtendTrialSchema,
  providerLifecycleActionSchema,
  providerListSchoolsQuerySchema,
  providerRecordBillingEventSchema,
  providerSchoolParamsSchema,
  providerSchoolTransportLocationSchema,
  providerUpdateSchoolSchema,
} from "../../validations/provider";

const router = Router();

router.use(protect);
router.use(restrictToSuperAdmin);

router.get(
  "/",
  validate(providerListSchoolsQuerySchema),
  catchAsync(async (req: Request, res: Response) => {
    res.json({
      status: "success",
      data: await listProviderSchools({
        q: typeof req.query.q === "string" ? req.query.q : undefined,
        plan: typeof req.query.plan === "string" ? req.query.plan : undefined,
        status: typeof req.query.status === "string" ? req.query.status : undefined,
      }),
    });
  }),
);

router.get(
  "/:id/usage",
  validate(providerSchoolParamsSchema),
  catchAsync(async (req: Request, res: Response) => {
    res.json({
      status: "success",
      data: await getProviderSchoolUsage(req.params.id),
    });
  }),
);

router.get(
  "/:id/billing",
  validate(providerSchoolParamsSchema),
  catchAsync(async (req: Request, res: Response) => {
    res.json({
      status: "success",
      data: await getProviderSchoolBilling(req.params.id),
    });
  }),
);

router.put(
  "/:id/transport/:routeId/location",
  validate(providerSchoolTransportLocationSchema),
  catchAsync<AuthRequest>(async (req, res) => {
    res.json({
      status: "success",
      data: await updateProviderSchoolTransportLocation(
        req.params.id,
        req.params.routeId,
        req.body ?? {},
        req.user.id,
      ),
    });
  }),
);

router.post(
  "/:id/activate",
  validate(providerLifecycleActionSchema),
  catchAsync<AuthRequest>(async (req, res) => {
    res.json({
      status: "success",
      data: await setProviderSchoolLifecycle(
        req.params.id,
        "active",
        req.user.id,
        typeof req.body?.notes === "string" ? req.body.notes : undefined,
      ),
    });
  }),
);

router.post(
  "/:id/suspend",
  validate(providerLifecycleActionSchema),
  catchAsync<AuthRequest>(async (req, res) => {
    res.json({
      status: "success",
      data: await setProviderSchoolLifecycle(
        req.params.id,
        "suspended",
        req.user.id,
        typeof req.body?.notes === "string" ? req.body.notes : undefined,
      ),
    });
  }),
);

router.post(
  "/:id/cancel",
  validate(providerLifecycleActionSchema),
  catchAsync<AuthRequest>(async (req, res) => {
    res.json({
      status: "success",
      data: await setProviderSchoolLifecycle(
        req.params.id,
        "cancelled",
        req.user.id,
        typeof req.body?.notes === "string" ? req.body.notes : undefined,
      ),
    });
  }),
);

router.post(
  "/:id/plan",
  validate(providerChangePlanSchema),
  catchAsync<AuthRequest>(async (req, res) => {
    res.json({
      status: "success",
      data: await changeProviderSchoolPlan(req.params.id, req.body ?? {}, req.user.id),
    });
  }),
);

router.post(
  "/:id/trial",
  validate(providerExtendTrialSchema),
  catchAsync<AuthRequest>(async (req, res) => {
    res.json({
      status: "success",
      data: await extendProviderSchoolTrial(req.params.id, req.body ?? {}, req.user.id),
    });
  }),
);

router.post(
  "/:id/billing-events",
  validate(providerRecordBillingEventSchema),
  catchAsync<AuthRequest>(async (req, res) => {
    res.status(201).json({
      status: "success",
      data: await recordProviderSchoolBillingEvent(req.params.id, req.body ?? {}, req.user.id),
    });
  }),
);

router.get(
  "/:id",
  validate(providerSchoolParamsSchema),
  catchAsync(async (req: Request, res: Response) => {
    res.json({
      status: "success",
      data: await getProviderSchoolDetail(req.params.id),
    });
  }),
);

router.post(
  "/",
  validate(providerCreateSchoolSchema),
  catchAsync<AuthRequest>(async (req, res) => {
    const school = await createProviderSchool(req.body ?? {}, req.user.id);
    res.status(201).json({ status: "success", data: school });
  }),
);

router.patch(
  "/:id",
  validate(providerUpdateSchoolSchema),
  catchAsync<AuthRequest>(async (req, res) => {
    res.json({
      status: "success",
      data: await updateProviderSchool(req.params.id, req.body ?? {}, req.user.id),
    });
  }),
);

router.delete(
  "/:id",
  validate(providerSchoolParamsSchema),
  catchAsync<AuthRequest>(async (req, res) => {
    res.json({
      status: "success",
      data: await setProviderSchoolLifecycle(
        req.params.id,
        "cancelled",
        req.user.id,
        "Cancelled from the provider console.",
      ),
    });
  }),
);

export default router;
