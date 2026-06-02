import { Router, type Request, type Response } from "express";
import { protect, restrictToSuperAdmin } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import {
  getProviderSupportSummary,
  listProviderSupportTickets,
  updateProviderSupportTicket,
} from "../../services/provider-console";
import { catchAsync } from "../../utils/error-handler";
import {
  providerSupportTicketsQuerySchema,
  providerStatsQuerySchema,
  providerUpdateSupportTicketSchema,
} from "../../validations/provider";

const router = Router();

router.use(protect);
router.use(restrictToSuperAdmin);

router.get(
  "/tickets",
  validate(providerSupportTicketsQuerySchema),
  catchAsync(async (req: Request, res: Response) => {
    res.json({
      status: "success",
      data: listProviderSupportTickets({
        q: typeof req.query.q === "string" ? req.query.q : undefined,
        audience:
          typeof req.query.audience === "string" ? req.query.audience : undefined,
        school_id:
          typeof req.query.school_id === "string" ? req.query.school_id : undefined,
        status:
          typeof req.query.status === "string" ? req.query.status : undefined,
        priority:
          typeof req.query.priority === "string" ? req.query.priority : undefined,
      }),
    });
  }),
);

router.patch(
  "/tickets/:id",
  validate(providerUpdateSupportTicketSchema),
  catchAsync(async (req: Request, res: Response) => {
    res.json({
      status: "success",
      data: updateProviderSupportTicket(req.params.id, req.body ?? {}),
    });
  }),
);

router.get(
  "/summary",
  validate(providerStatsQuerySchema),
  catchAsync(async (_req: Request, res: Response) => {
    res.json({
      status: "success",
      data: getProviderSupportSummary(),
    });
  }),
);

export default router;
