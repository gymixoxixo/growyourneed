import { Router, type Request, type Response } from "express";
import {
  protect,
  restrictToSuperAdmin,
  type AuthRequest,
} from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  createProviderBroadcast,
  listProviderBroadcastTargets,
  listProviderBroadcasts,
  previewProviderBroadcast,
} from "../../services/provider-console";
import { catchAsync } from "../../utils/error-handler";
import {
  providerBroadcastsQuerySchema,
  providerBroadcastPreviewSchema,
  providerBroadcastTargetsQuerySchema,
  providerCreateBroadcastSchema,
} from "../../validations/provider";

const router = Router();

router.use(protect);
router.use(restrictToSuperAdmin);

router.get(
  "/targets",
  validate(providerBroadcastTargetsQuerySchema),
  catchAsync(async (req: Request, res: Response) => {
    res.json({
      status: "success",
      data: listProviderBroadcastTargets({
        q: typeof req.query.q === "string" ? req.query.q : undefined,
        limit: Number(req.query.limit) || 200,
      }),
    });
  }),
);

router.post(
  "/preview",
  validate(providerBroadcastPreviewSchema),
  catchAsync(async (req: Request, res: Response) => {
    res.json({
      status: "success",
      data: previewProviderBroadcast(req.body ?? {}),
    });
  }),
);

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
