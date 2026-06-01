import { protect, restrictTo, type AuthRequest } from "../../middleware/auth";
import { createFooterAppsRouter } from "../footer-apps/create-router";
import { AppError } from "../../utils/error-handler";

export default createFooterAppsRouter({
  middleware: [protect, restrictTo("admin")],
  resolveContext: (req: AuthRequest) => {
    if (!req.user.school_id) {
      throw new AppError("Admin workspace requires a school id.", 404);
    }

    return {
      workspace_role: "admin",
      actor_role: req.user.role,
      user_id: req.user.id,
      school_id: req.user.school_id,
      individual_account_id: null,
    };
  },
});
