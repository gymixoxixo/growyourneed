import { Router, type Request, type Response } from "express";
import { protect, restrictToSuperAdmin } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  getProviderBillingSummary,
  listProviderBillingInvoices,
  listProviderBillingPlans,
} from "../../services/provider-console";
import {
  providerBillingInvoicesQuerySchema,
  providerStatsQuerySchema,
} from "../../validations/provider";

const router = Router();

router.use(protect as never);
router.use(restrictToSuperAdmin as never);

router.get("/summary", validate(providerStatsQuerySchema), (_req: Request, res: Response) => {
  res.json({
    status: "success",
    data: getProviderBillingSummary(),
  });
});

router.get("/invoices", validate(providerBillingInvoicesQuerySchema), (req: Request, res: Response) => {
  const limit = Math.min(
    Math.max(Number(req.query.limit) || 200, 1),
    500,
  );
  res.json({
    status: "success",
    data: listProviderBillingInvoices(limit),
  });
});

router.get("/plans", validate(providerStatsQuerySchema), (_req: Request, res: Response) => {
  res.json({
    status: "success",
    data: listProviderBillingPlans(),
  });
});

export default router;
