import { Router } from "express";
import {
  createProject,
  deleteProject,
  getProject,
  listProjects,
  updateProject,
} from "../controllers/project.controller.js";
import { authenticateToken } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";

const router = Router();
router.use(authenticateToken);

router.get("/", listProjects);
router.get("/:id", getProject);
router.post("/", requireRole("Admin", "Project Manager"), createProject);
router.patch("/:id", requireRole("Admin", "Project Manager"), updateProject);
router.delete("/:id", requireRole("Admin", "Project Manager"), deleteProject);

export default router;
