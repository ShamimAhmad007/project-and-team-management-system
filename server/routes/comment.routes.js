import { Router } from "express";
import {
  createComment,
  deleteComment,
  listTaskComments,
  updateComment,
} from "../controllers/comment.controller.js";
import { authenticateToken } from "../middleware/auth.middleware.js";

const router = Router();
router.use(authenticateToken);

router.get("/task/:taskId", listTaskComments);
router.post("/task/:taskId", createComment);
router.patch("/:id", updateComment);
router.delete("/:id", deleteComment);

export default router;
