import { protect, restrictToSuperAdmin, type AuthRequest } from "../../middleware/auth";
import { createFooterAppsRouter } from "../footer-apps/create-router";

export default createFooterAppsRouter({
  middleware: [protect as never, restrictToSuperAdmin as never],
  resolveContext: (req: AuthRequest) => ({
    workspace_role: "provider",
    actor_role: req.user.role,
    user_id: req.user.id,
    school_id: null,
    individual_account_id: null,
  }),
});
