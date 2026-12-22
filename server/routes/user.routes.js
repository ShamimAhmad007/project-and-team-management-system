import { Router } from "express";
import {
  listUsers,
  updateCurrentUser,
  updateUserRole,
} from "../controllers/user.controller.js";
import { authenticateToken } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";

const router = Router();

router.use(authenticateToken);
router.patch("/me", updateCurrentUser);
router.get("/", requireRole("Admin"), listUsers);
router.patch("/:id/role", requireRole("Admin"), updateUserRole);

export default router;
