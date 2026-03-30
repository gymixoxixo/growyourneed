import { Router, type Request, type Response } from "express";
import { protect, restrictToProvider } from "../../middleware/auth";
import {
  getProviderComplianceOverview,
  listProviderComplianceReports,
} from "../../services/provider-console";

const router = Router();

router.use(protect as never);
router.use(restrictToProvider as never);

router.get("/overview", (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: getProviderComplianceOverview(),
  });
});

router.get("/reports", (req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: listProviderComplianceReports({
      report_type:
        typeof req.query.report_type === "string"
          ? req.query.report_type
          : undefined,
      status:
        typeof req.query.status === "string" ? req.query.status : undefined,
      year: typeof req.query.year === "string" ? req.query.year : undefined,
    }),
  });
});

export default router;
