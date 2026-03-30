import { Router, type Request, type Response } from "express";
import {
  protect,
  restrictToProvider,
  type AuthRequest,
} from "../../middleware/auth";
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
} from "../../services/provider-console";

const router = Router();

router.use(protect as never);
router.use(restrictToProvider as never);

router.get("/", (req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: listProviderSchools({
      q: typeof req.query.q === "string" ? req.query.q : undefined,
      plan: typeof req.query.plan === "string" ? req.query.plan : undefined,
      status:
        typeof req.query.status === "string" ? req.query.status : undefined,
    }),
  });
});

router.get("/:id/usage", (req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: getProviderSchoolUsage(req.params.id),
  });
});

router.get("/:id/billing", (req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: getProviderSchoolBilling(req.params.id),
  });
});

router.post("/:id/activate", (req: AuthRequest, res: Response) => {
  res.json({
    status: "ok",
    data: setProviderSchoolLifecycle(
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
    data: setProviderSchoolLifecycle(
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
    data: setProviderSchoolLifecycle(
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
    data: changeProviderSchoolPlan(req.params.id, req.body ?? {}, req.user.id),
  });
});

router.post("/:id/trial", (req: AuthRequest, res: Response) => {
  res.json({
    status: "ok",
    data: extendProviderSchoolTrial(req.params.id, req.body ?? {}, req.user.id),
  });
});

router.post("/:id/billing-events", (req: AuthRequest, res: Response) => {
  res.status(201).json({
    status: "ok",
    data: recordProviderSchoolBillingEvent(
      req.params.id,
      req.body ?? {},
      req.user.id,
    ),
  });
});

router.get("/:id", (req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: getProviderSchoolDetail(req.params.id),
  });
});

router.post("/", async (req: AuthRequest, res: Response) => {
  const school = await createProviderSchool(req.body ?? {}, req.user.id);
  res.status(201).json({ status: "ok", data: school });
});

router.patch("/:id", (req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: updateProviderSchool(req.params.id, req.body ?? {}),
  });
});

router.delete("/:id", (req: AuthRequest, res: Response) => {
  res.json({
    status: "ok",
    data: setProviderSchoolLifecycle(
      req.params.id,
      "cancelled",
      req.user.id,
      "Cancelled from the provider console.",
    ),
  });
});

export default router;
