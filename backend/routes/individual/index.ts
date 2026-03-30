import { Router } from "express";
import { protect, restrictTo } from "../../middleware/auth";
import billingRouter from "./billing";
import helpRouter from "./help";
import overviewRouter from "./overview";
import subscriptionRouter from "./subscription";

const router = Router();

router.use(protect);
router.use(restrictTo("individual"));

router.use(overviewRouter);
router.use(billingRouter);
router.use(subscriptionRouter);
router.use(helpRouter);

export default router;
