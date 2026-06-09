import { type Response, Router } from "express";
import type {
  PluginListResponse,
  PluginToggleApiResponse,
  PluginToggleRequest,
} from "../../shared/plugins";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { PluginManager } from "../services/plugin-manager";
import { AppError, catchAsync } from "../utils/error-handler";
import { pluginListSchema, pluginToggleSchema } from "../validations";

const router = Router();

// Protect and restrict all plugin routes to school admins.
router.use(protect);
router.use(restrictTo("admin"));

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School context is required", 403);
  }

  return req.user.school_id;
}

// GET all loaded plugins and their status
router.get(
  "/",
  validate(pluginListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    requireSchoolId(req);
    const pm = PluginManager.getInstance();
    const plugins = pm.getPluginsList();
    const response: PluginListResponse = { status: "success", data: plugins };
    res.json(response);
  }),
);

// POST toggle a plugin's active status
router.post(
  "/:id/toggle",
  validate(pluginToggleSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    requireSchoolId(req);
    const { id } = req.params;
    const { active } = req.body as PluginToggleRequest;

    const pm = PluginManager.getInstance();
    if (!pm.hasPlugin(id)) {
      res.status(404).json({ status: "error", message: "Plugin not found" });
      return;
    }

    if (active) {
      await pm.startPlugin(id);
    } else {
      await pm.stopPlugin(id);
    }

    const response: PluginToggleApiResponse = {
      status: "success",
      data: { id, active },
    };
    res.json(response);
  }),
);

export default router;
