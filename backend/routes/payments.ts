import { type Response, Router } from "express";
import type { PaymentProvidersResponse } from "../../shared/payments";
import { type AuthRequest, protect } from "../middleware/auth";
import { getPaymentProviderDescriptors } from "../services/payments/providers";
import { catchAsync } from "../utils/error-handler";

const router = Router();

router.use(protect);

router.get(
  "/providers",
  catchAsync(async (_req: AuthRequest, res: Response<PaymentProvidersResponse>) => {
    res.json({
      status: "success",
      data: getPaymentProviderDescriptors(),
    });
  }),
);

export default router;
