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
import { catchAsync } from "../../utils/error-handler";
import {
  providerBroadcastsQuerySchema,
  providerCreateBroadcastSchema,
} from "../../validations/provider";

const router = Router();

router.use(protect);
router.use(restrictToSuperAdmin);

router.get(
  "/",
  validate(providerBroadcastsQuerySchema),
  catchAsync(async (req: Request, res: Response) => {
    const limit = Math.min(Math.max(Number(req.query.limit) || 100, 1), 300);
    res.json({
      status: "success",
      data: listProviderBroadcasts(limit),
    });
  }),
);

router.post(
  "/",
  validate(providerCreateBroadcastSchema),
  catchAsync<AuthRequest>(async (req, res) => {
    res.status(201).json({
      status: "success",
      data: createProviderBroadcast(req.body ?? {}, req.user.id),
    });
  }),
);

export default router;
