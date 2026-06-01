import { protect, restrictTo, type AuthRequest } from "../../../middleware/auth";
import { createFooterAppsRouter } from "../../footer-apps/create-router";
import { AppError } from "../../../utils/error-handler";

export default createFooterAppsRouter({
  middleware: [protect, restrictTo("individual")],
  resolveContext: (req: AuthRequest) => {
    if (!req.user.individual_account_id) {
      throw new AppError("Individual account not found.", 404);
    }

    return {
      workspace_role: "individual",
      actor_role: req.user.role,
      user_id: req.user.id,
      school_id: null,
      individual_account_id: req.user.individual_account_id,
    };
  },
});
