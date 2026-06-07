import { Router } from "express";
import { protect, restrictTo } from "../../middleware/auth";
import individualAppsRouter from "./apps";
import billingRouter from "./billing";
import digitalTwinRouter from "./digital-twin";
import financeRouter from "./finance";
import helpRouter from "./help";
import knowledgeVaultRouter from "./knowledge-vault";
import overviewRouter from "./overview";
import subscriptionRouter from "./subscription";

const router = Router();

router.use(protect);
router.use(restrictTo("individual"));

router.use("/apps", individualAppsRouter);
router.use(overviewRouter);
router.use(digitalTwinRouter);
router.use(knowledgeVaultRouter);
router.use(billingRouter);
router.use(subscriptionRouter);
router.use(helpRouter);
router.use(financeRouter);

export default router;
