import { Router } from "express";
import {
  createTeam,
  deleteTeam,
  addTeamMember,
  listTeams,
  listAvailableTeamMembers,
  removeTeamMember,
  updateTeam,
  updateTeamLeader,
} from "../controllers/team.controller.js";
import { authenticateToken } from "../middleware/auth.middleware.js";
import { requireRole } from "../middleware/role.middleware.js";

const router = Router();
router.use(authenticateToken);

router.get("/", listTeams);
router.get(
  "/:id/available-members",
  requireRole("Admin", "Project Manager"),
  listAvailableTeamMembers,
);
router.post("/", requireRole("Admin", "Project Manager"), createTeam);
router.patch("/:id", requireRole("Admin", "Project Manager"), updateTeam);
router.delete("/:id", requireRole("Admin", "Project Manager"), deleteTeam);
router.patch(
  "/:id/members",
  requireRole("Admin", "Project Manager"),
  addTeamMember,
);
router.delete(
  "/:id/members/:userId",
  requireRole("Admin", "Project Manager"),
  removeTeamMember,
);
router.patch(
  "/:id/leader",
  requireRole("Admin", "Project Manager"),
  updateTeamLeader,
);

export default router;
