import { Router, type Request, type Response } from "express";
import {
  protect,
  restrictToSuperAdmin,
  type AuthRequest,
} from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  createProviderBroadcast,
  listProviderBroadcasts,
} from "../../services/provider-console";
import {
  providerBroadcastsQuerySchema,
  providerCreateBroadcastSchema,
} from "../../validations/provider";

const router = Router();

router.use(protect as never);
router.use(restrictToSuperAdmin as never);

router.get("/", validate(providerBroadcastsQuerySchema), (req: Request, res: Response) => {
  const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 300);
  res.json({
    status: "success",
    data: listProviderBroadcasts(limit),
  });
});

router.post("/", validate(providerCreateBroadcastSchema), (req: AuthRequest, res: Response) => {
  res.status(201).json({
    status: "success",
    data: createProviderBroadcast(req.body ?? {}, req.user.id),
  });
});

export default router;
