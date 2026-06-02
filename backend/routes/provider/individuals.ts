import { Router, type Request, type Response } from "express";
import {
  protect,
  restrictToSuperAdmin,
  type AuthRequest,
} from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  changeProviderIndividualPlan,
  createProviderIndividual,
  getProviderIndividualBilling,
  getProviderIndividualDetail,
  getProviderIndividualSupport,
  listProviderIndividuals,
  recordProviderIndividualBillingEvent,
  setProviderIndividualLifecycle,
  updateProviderIndividual,
} from "../../services/provider-console";
import { catchAsync } from "../../utils/error-handler";
import {
  providerChangePlanSchema,
  providerCreateIndividualSchema,
  providerLifecycleActionSchema,
  providerListIndividualsQuerySchema,
  providerRecordBillingEventSchema,
  providerSchoolParamsSchema,
  providerUpdateIndividualSchema,
} from "../../validations/provider";

const router = Router();

router.use(protect);
router.use(restrictToSuperAdmin);

router.get(
  "/",
  validate(providerListIndividualsQuerySchema),
  catchAsync(async (req: Request, res: Response) => {
    res.json({
      status: "success",
      data: listProviderIndividuals({
        q: typeof req.query.q === "string" ? req.query.q : undefined,
        plan: typeof req.query.plan === "string" ? req.query.plan : undefined,
        status:
          typeof req.query.status === "string" ? req.query.status : undefined,
      }),
    });
  }),
);

router.get(
  "/:id/billing",
  validate(providerSchoolParamsSchema),
  catchAsync(async (req: Request, res: Response) => {
    res.json({
      status: "success",
      data: getProviderIndividualBilling(req.params.id),
    });
  }),
);

router.get(
  "/:id/support",
  validate(providerSchoolParamsSchema),
  catchAsync(async (req: Request, res: Response) => {
    res.json({
      status: "success",
      data: getProviderIndividualSupport(req.params.id),
    });
  }),
);

router.post(
  "/:id/activate",
  validate(providerLifecycleActionSchema),
  catchAsync<AuthRequest>(async (req, res) => {
    res.json({
      status: "success",
      data: setProviderIndividualLifecycle(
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
      data: setProviderIndividualLifecycle(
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
      data: setProviderIndividualLifecycle(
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
      data: changeProviderIndividualPlan(
        req.params.id,
        req.body ?? {},
        req.user.id,
      ),
    });
  }),
);

router.post(
  "/:id/billing-events",
  validate(providerRecordBillingEventSchema),
  catchAsync<AuthRequest>(async (req, res) => {
    res.status(201).json({
      status: "success",
      data: recordProviderIndividualBillingEvent(
        req.params.id,
        req.body ?? {},
        req.user.id,
      ),
    });
  }),
);

router.get(
  "/:id",
  validate(providerSchoolParamsSchema),
  catchAsync(async (req: Request, res: Response) => {
    res.json({
      status: "success",
      data: getProviderIndividualDetail(req.params.id),
    });
  }),
);

router.post(
  "/",
  validate(providerCreateIndividualSchema),
  catchAsync<AuthRequest>(async (req, res) => {
    const account = await createProviderIndividual(req.body ?? {}, req.user.id);
    res.status(201).json({ status: "success", data: account });
  }),
);

router.patch(
  "/:id",
  validate(providerUpdateIndividualSchema),
  catchAsync<AuthRequest>(async (req, res) => {
    res.json({
      status: "success",
      data: updateProviderIndividual(req.params.id, req.body ?? {}, req.user.id),
    });
  }),
);

export default router;
