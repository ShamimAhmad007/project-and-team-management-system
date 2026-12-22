import { Router } from "express";
import { listActivities } from "../controllers/activity.controller.js";
import { authenticateToken } from "../middleware/auth.middleware.js";

const router = Router();
router.use(authenticateToken);

router.get("/", listActivities);

export default router;
