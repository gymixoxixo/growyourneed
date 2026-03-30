import { Router, type Request, type Response } from "express";
import {
  protect,
  restrictToProvider,
  type AuthRequest,
} from "../../middleware/auth";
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

const router = Router();

router.use(protect as never);
router.use(restrictToProvider as never);

router.get("/", (req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: listProviderIndividuals({
      q: typeof req.query.q === "string" ? req.query.q : undefined,
      plan: typeof req.query.plan === "string" ? req.query.plan : undefined,
      status:
        typeof req.query.status === "string" ? req.query.status : undefined,
    }),
  });
});

router.get("/:id/billing", (req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: getProviderIndividualBilling(req.params.id),
  });
});

router.get("/:id/support", (req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: getProviderIndividualSupport(req.params.id),
  });
});

router.post("/:id/activate", (req: AuthRequest, res: Response) => {
  res.json({
    status: "ok",
    data: setProviderIndividualLifecycle(
      req.params.id,
      "active",
      req.user.id,
      typeof req.body?.notes === "string" ? req.body.notes : undefined,
    ),
  });
});

router.post("/:id/suspend", (req: AuthRequest, res: Response) => {
  res.json({
    status: "ok",
    data: setProviderIndividualLifecycle(
      req.params.id,
      "suspended",
      req.user.id,
      typeof req.body?.notes === "string" ? req.body.notes : undefined,
    ),
  });
});

router.post("/:id/cancel", (req: AuthRequest, res: Response) => {
  res.json({
    status: "ok",
    data: setProviderIndividualLifecycle(
      req.params.id,
      "cancelled",
      req.user.id,
      typeof req.body?.notes === "string" ? req.body.notes : undefined,
    ),
  });
});

router.post("/:id/plan", (req: AuthRequest, res: Response) => {
  res.json({
    status: "ok",
    data: changeProviderIndividualPlan(
      req.params.id,
      req.body ?? {},
      req.user.id,
    ),
  });
});

router.post("/:id/billing-events", (req: AuthRequest, res: Response) => {
  res.status(201).json({
    status: "ok",
    data: recordProviderIndividualBillingEvent(
      req.params.id,
      req.body ?? {},
      req.user.id,
    ),
  });
});

router.get("/:id", (req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: getProviderIndividualDetail(req.params.id),
  });
});

router.post("/", async (req: AuthRequest, res: Response) => {
  const account = await createProviderIndividual(req.body ?? {}, req.user.id);
  res.status(201).json({ status: "ok", data: account });
});

router.patch("/:id", (req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: updateProviderIndividual(req.params.id, req.body ?? {}),
  });
});

export default router;
