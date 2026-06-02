import { Router, type Request, type Response } from "express";
import { protect, restrictToSuperAdmin } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  getProviderComplianceOverview,
  listProviderComplianceReports,
} from "../../services/provider-console";
import {
  providerComplianceReportsQuerySchema,
  providerStatsQuerySchema,
} from "../../validations/provider";

const router = Router();

router.use(protect as never);
router.use(restrictToSuperAdmin as never);

router.get("/overview", validate(providerStatsQuerySchema), (_req: Request, res: Response) => {
  res.json({
    status: "success",
    data: getProviderComplianceOverview(),
  });
});

router.get("/reports", validate(providerComplianceReportsQuerySchema), (req: Request, res: Response) => {
  res.json({
    status: "success",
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
