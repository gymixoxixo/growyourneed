import { Router, type Request, type Response } from "express";
import {
  protect,
  restrictToProvider,
  type AuthRequest,
} from "../../middleware/auth";
import {
  createProviderBroadcast,
  listProviderBroadcasts,
} from "../../services/provider-console";

const router = Router();

router.use(protect as never);
router.use(restrictToProvider as never);

router.get("/", (req: Request, res: Response) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 300);
  res.json({
    status: "ok",
    data: listProviderBroadcasts(limit),
  });
});

router.post("/", (req: AuthRequest, res: Response) => {
  res.status(201).json({
    status: "ok",
    data: createProviderBroadcast(req.body ?? {}, req.user.id),
  });
});

export default router;
