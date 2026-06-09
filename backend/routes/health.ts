import { type Request, type Response, Router } from "express";
import { getProviderReadinessReport } from "../services/provider/infrastructure";
import { catchAsync } from "../utils/error-handler";

const router = Router();

router.get(
  "/ready",
  catchAsync<Request>(async (_req: Request, res: Response) => {
    const report = await getProviderReadinessReport();
    res.status(report.status === "ready" ? 200 : 503).json({
      status: report.status,
      data: report,
    });
  }),
);

export default router;
