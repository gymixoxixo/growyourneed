import { type AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { AppError } from "../../utils/error-handler";
import { createFooterAppsRouter } from "../footer-apps/create-router";

export default createFooterAppsRouter({
  middleware: [protect, restrictTo("student")],
  resolveContext: (req: AuthRequest) => {
    if (!req.user.school_id) {
      throw new AppError("Student workspace requires a school id.", 404);
    }

    return {
      workspace_role: "student",
      actor_role: req.user.role,
      user_id: req.user.id,
      school_id: req.user.school_id,
      individual_account_id: null,
    };
  },
});
