import { Router, type Request, type Response } from "express";
import { protect, restrictToProvider } from "../../middleware/auth";
import {
  getProviderClientSummary,
  listProviderClients,
} from "../../services/provider-console";

const router = Router();

router.use(protect as never);
router.use(restrictToProvider as never);

router.get("/", (req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: listProviderClients({
      q: typeof req.query.q === "string" ? req.query.q : undefined,
      audience:
        typeof req.query.audience === "string" ? req.query.audience : undefined,
      role: typeof req.query.role === "string" ? req.query.role : undefined,
    }),
  });
});

router.get("/summary", (_req: Request, res: Response) => {
  res.json({
    status: "ok",
    data: getProviderClientSummary(),
  });
});

export default router;
