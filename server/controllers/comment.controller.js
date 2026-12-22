import mongoose from "mongoose";
import Activity from "../models/Activity.js";
import Comment from "../models/Comment.js";
import Notification from "../models/Notification.js";
import Project from "../models/Project.js";
import Task from "../models/Task.js";

async function findAccessibleTask(user, taskId) {
  if (!mongoose.isValidObjectId(taskId)) return null;
  const task = await Task.findById(taskId);
  if (!task) return null;
  const projectFilter =
    user.role === "Admin"
      ? {}
      : user.role === "Project Manager"
        ? { projectManager: user.id }
        : { members: user.id };
  const project = await Project.findOne({
    _id: task.project,
    ...projectFilter,
  }).select("name");
  return project ? { task, project } : null;
}

async function mayModerate(user, projectId) {
  return (
    user.role === "Admin" ||
    (user.role === "Project Manager" &&
      Boolean(
        await Project.exists({
          _id: projectId,
          projectManager: user.id,
        }),
      ))
  );
}

export async function listTaskComments(req, res) {
  const accessible = await findAccessibleTask(req.user, req.params.taskId);
  if (!accessible) {
    return res.status(404).json({ success: false, message: "Task not found" });
  }
  const comments = await Comment.find({ task: accessible.task._id })
    .populate("author", "name email role")
    .sort({ createdAt: 1, _id: 1 });
  return res.json({ success: true, comments });
}

export async function createComment(req, res) {
  const accessible = await findAccessibleTask(req.user, req.params.taskId);
  if (!accessible) {
    return res.status(404).json({ success: false, message: "Task not found" });
  }
  const content = req.body?.content;
  if (typeof content !== "string" || !content.trim() || content.length > 3000) {
    return res.status(400).json({
      success: false,
      message: "Comment must contain 1 to 3000 characters",
    });
  }

  const comment = await Comment.create({
    task: accessible.task._id,
    author: req.user.id,
    content: content.trim(),
  });
  await Activity.create({
    actor: req.user.id,
    project: accessible.task.project,
    task: accessible.task._id,
    action: "comment_added",
    message: `Comment added to "${accessible.task.title}"`,
  });
  if (accessible.task.assignedTo.toString() !== req.user.id) {
    await Notification.create({
      user: accessible.task.assignedTo,
      type: "task_commented",
      title: "New task comment",
      message: `${req.user.name} commented on "${accessible.task.title}"`,
      project: accessible.task.project,
      task: accessible.task._id,
    });
  }
  return res.status(201).json({
    success: true,
    message: "Comment added",
    comment: await Comment.findById(comment._id).populate(
      "author",
      "name email role",
    ),
  });
}

export async function updateComment(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid comment id" });
  }
  const comment = await Comment.findById(req.params.id);
  if (!comment) {
    return res.status(404).json({ success: false, message: "Comment not found" });
  }
  const accessible = await findAccessibleTask(req.user, comment.task);
  if (!accessible) {
    return res.status(404).json({ success: false, message: "Comment not found" });
  }
  const isAuthor = comment.author.toString() === req.user.id;
  if (!isAuthor && !(await mayModerate(req.user, accessible.task.project))) {
    return res.status(403).json({ success: false, message: "You cannot edit this comment" });
  }
  const content = req.body?.content;
  if (typeof content !== "string" || !content.trim() || content.length > 3000) {
    return res.status(400).json({
      success: false,
      message: "Comment must contain 1 to 3000 characters",
    });
  }
  comment.content = content.trim();
  await comment.save();
  await Activity.create({
    actor: req.user.id,
    project: accessible.task.project,
    task: accessible.task._id,
    action: "comment_updated",
    message: `Comment updated on "${accessible.task.title}"`,
  });
  return res.json({
    success: true,
    message: "Comment updated",
    comment: await Comment.findById(comment._id).populate(
      "author",
      "name email role",
    ),
  });
}

export async function deleteComment(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid comment id" });
  }
  const comment = await Comment.findById(req.params.id);
  if (!comment) {
    return res.status(404).json({ success: false, message: "Comment not found" });
  }
  const accessible = await findAccessibleTask(req.user, comment.task);
  if (!accessible) {
    return res.status(404).json({ success: false, message: "Comment not found" });
  }
  const isAuthor = comment.author.toString() === req.user.id;
  if (!isAuthor && !(await mayModerate(req.user, accessible.task.project))) {
    return res.status(403).json({ success: false, message: "You cannot delete this comment" });
  }
  await comment.deleteOne();
  await Activity.create({
    actor: req.user.id,
    project: accessible.task.project,
    task: accessible.task._id,
    action: "comment_deleted",
    message: `Comment removed from "${accessible.task.title}"`,
  });
  return res.json({ success: true, message: "Comment deleted" });
}