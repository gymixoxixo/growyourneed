import { protect, restrictTo, type AuthRequest } from "../../middleware/auth";
import { createFooterAppsRouter } from "../footer-apps/create-router";
import { AppError } from "../../utils/error-handler";

export default createFooterAppsRouter({
  middleware: [protect, restrictTo("teacher", "admin")],
  resolveContext: (req: AuthRequest) => {
    if (!req.user.school_id) {
      throw new AppError("Teacher workspace requires a school id.", 404);
    }

    return {
      workspace_role: "teacher",
      actor_role: req.user.role,
      user_id: req.user.id,
      school_id: req.user.school_id,
      individual_account_id: null,
    };
  },
});
