import { Router, Response } from "express";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { catchAsync } from "../utils/error-handler";
import { PluginManager } from "../services/plugin-manager";

const router = Router();

// Protect and restrict all plugin routes to school admins / sysadmins
router.use(protect);
router.use(restrictTo("admin"));

// GET all loaded plugins and their status
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const pm = PluginManager.getInstance();
    const plugins = pm.getPluginsList();
    res.json({ status: "success", data: plugins });
  })
);

// POST toggle a plugin's active status
router.post(
  "/:id/toggle",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { id } = req.params;
    const { active } = req.body;
    
    const pm = PluginManager.getInstance();
    if (active) {
      await pm.startPlugin(id);
    } else {
      await pm.stopPlugin(id);
    }
    
    res.json({ status: "success", data: { id, active } });
  })
);

export default router;
