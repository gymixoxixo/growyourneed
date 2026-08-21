import { type Request, type Response, Router } from "express";
import { type AuthRequest, protect, restrictToSuperAdmin } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  createProviderBroadcast,
  listProviderBroadcasts,
  listProviderBroadcastTargets,
  previewProviderBroadcast,
} from "../../services/provider-console";
import { catchAsync } from "../../utils/error-handler";
import {
  providerBroadcastPreviewSchema,
  providerBroadcastsQuerySchema,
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
      data: await listProviderBroadcastTargets({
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
      data: await previewProviderBroadcast(req.body ?? {}),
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
      data: await listProviderBroadcasts(limit),
    });
  }),
);

router.post(
  "/",
  validate(providerCreateBroadcastSchema),
  catchAsync<AuthRequest>(async (req, res) => {
    res.status(201).json({
      status: "success",
      data: await createProviderBroadcast(req.body ?? {}, req.user.id),
    });
  }),
);

export default router;
