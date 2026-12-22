import { Router } from "express";
import {
  createTask,
  deleteTask,
  getTask,
  listTasks,
  updateTask,
} from "../controllers/task.controller.js";
import { authenticateToken } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";

const router = Router();
router.use(authenticateToken);

router.get("/", listTasks);
router.get("/:id", getTask);
router.post("/", requireRole("Admin", "Project Manager"), createTask);
router.patch("/:id", updateTask);
router.delete("/:id", requireRole("Admin", "Project Manager"), deleteTask);

export default router;
