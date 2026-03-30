import { Router, type Request, type Response } from "express";
import { protect, restrictToProvider } from "../../middleware/auth";
import {
  getProviderBillingSummary,
  listProviderBillingInvoices,
  listProviderBillingPlans,
} from "../../services/provider-console";

const router = Router();

router.use(protect as never);
router.use(restrictToProvider as never);

router.get("/summary", (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: getProviderBillingSummary(),
  });
});

router.get("/invoices", (req: Request, res: Response) => {
  const limit = Math.min(
    Math.max(Number(req.query.limit) || 200, 1),
    500,
  );
  res.json({
    status: "ok",
    data: listProviderBillingInvoices(limit),
  });
});

router.get("/plans", (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: listProviderBillingPlans(),
  });
});

export default router;
