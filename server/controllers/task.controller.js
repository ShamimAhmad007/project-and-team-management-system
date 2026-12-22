import mongoose from "mongoose";
import Activity from "../models/Activity.js";
import Comment from "../models/Comment.js";
import Notification from "../models/Notification.js";
import Project from "../models/Project.js";
import Task, { TASK_PRIORITIES, TASK_STATUSES } from "../models/Task.js";
import User from "../models/User.js";

const populatedTask = (query) =>
  query
    .populate("project", "name status")
    .populate("assignedTo", "name email role")
    .populate("createdBy", "name email");

function isAdmin(user) {
  return user.role === "Admin";
}

async function findAccessibleProject(user, projectId) {
  if (!mongoose.isValidObjectId(projectId)) return null;
  const visibility =
    user.role === "Admin"
      ? {}
      : user.role === "Project Manager"
        ? { projectManager: user.id }
        : { members: user.id };
  return Project.findOne({ _id: projectId, ...visibility });
}

export function parseTaskFields(body, { partial = false } = {}) {
  const fields = {};
  for (const [field, maxLength] of [
    ["title", 200],
    ["description", 5000],
  ]) {
    if (body[field] === undefined) continue;
    if (
      typeof body[field] !== "string" ||
      body[field].length > maxLength ||
      (field === "title" && !body[field].trim())
    ) {
      return null;
    }
    fields[field] = body[field].trim();
  }
  for (const field of ["project", "assignedTo"]) {
    if (body[field] === undefined) continue;
    if (!mongoose.isValidObjectId(body[field])) return null;
    fields[field] = body[field];
  }
  for (const field of ["startDate", "dueDate"]) {
    if (body[field] === undefined) continue;
    if (!validDate(body[field])) {
      return null;
    }
    fields[field] = new Date(body[field]);
  }
  if (body.priority !== undefined) {
    if (!TASK_PRIORITIES.includes(body.priority)) return null;
    fields.priority = body.priority;
  }
  if (body.status !== undefined) {
    if (!TASK_STATUSES.includes(body.status)) return null;
    fields.status = body.status;
  }
  if (
    (!partial &&
      (!fields.title ||
        !fields.project ||
        !fields.assignedTo ||
        !fields.startDate ||
        !fields.dueDate)) ||
    (partial && Object.keys(fields).length === 0)
  ) {
    return null;
  }
  return fields;
}

async function assignedMember(project, userId) {
  if (!project.members.some((memberId) => memberId.toString() === userId)) {
    return false;
  }
  const user = await User.findById(userId).select("role");
  return user?.role === "Team Member";
}

function validDate(value) {
  if (typeof value !== "string" || Number.isNaN(Date.parse(value))) return false;
  const datePart = value.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(datePart)) return false;
  const [year, month, day] = datePart.split("-").map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export async function listTasks(req, res) {
  const page = Number.parseInt(req.query.page ?? "1", 10);
  const limit = Number.parseInt(req.query.limit ?? "20", 10);
  const sortBy = req.query.sortBy ?? "createdAt";
  const sortOrder = req.query.sortOrder ?? "desc";
  const allowedSortFields = ["createdAt", "dueDate", "title", "priority", "status"];
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    !allowedSortFields.includes(sortBy) ||
    !["asc", "desc"].includes(sortOrder) ||
    (req.query.status && !TASK_STATUSES.includes(req.query.status)) ||
    (req.query.priority && !TASK_PRIORITIES.includes(req.query.priority))
  ) {
    return res.status(400).json({ success: false, message: "Invalid task filters or pagination" });
  }

  const projectVisibility =
    req.user.role === "Admin"
      ? {}
      : req.user.role === "Project Manager"
        ? { projectManager: req.user.id }
        : { members: req.user.id };
  const visibleProjects = await Project.find(projectVisibility).distinct("_id");
  const filter = { project: { $in: visibleProjects } };

  if (req.query.project) {
    if (!mongoose.isValidObjectId(req.query.project)) {
      return res.status(400).json({ success: false, message: "Invalid project id" });
    }
    if (!(await findAccessibleProject(req.user, req.query.project))) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }
    filter.project = req.query.project;
  }
  if (req.user.role === "Team Member") {
    filter.assignedTo = req.user.id;
  } else if (req.query.assignee) {
    if (!mongoose.isValidObjectId(req.query.assignee)) {
      return res.status(400).json({ success: false, message: "Invalid assignee id" });
    }
    filter.assignedTo = req.query.assignee;
  }
  if (req.query.status) filter.status = req.query.status;
  if (req.query.priority) filter.priority = req.query.priority;
  if (req.query.overdue === "true") {
    filter.dueDate = { $lt: new Date(), $ne: null };
    filter.status = { $ne: "Completed" };
  }
  if (req.query.search) {
    const search = req.query.search.trim();
    if (search.length > 100) {
      return res.status(400).json({ success: false, message: "Search text is too long" });
    }
    if (search) {
      const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      filter.$or = [
        { title: { $regex: escapedSearch, $options: "i" } },
        { description: { $regex: escapedSearch, $options: "i" } },
      ];
    }
  }

  const total = await Task.countDocuments(filter);
  const tasks = await populatedTask(
    Task.find(filter)
      .sort({ [sortBy]: sortOrder === "asc" ? 1 : -1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
  );
  return res.json({
    success: true,
    tasks,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
}

export async function getTask(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid task id" });
  }
  const task = await Task.findById(req.params.id);
  if (!task || !(await findAccessibleProject(req.user, task.project))) {
    return res.status(404).json({ success: false, message: "Task not found" });
  }
  if (req.user.role === "Team Member" && task.assignedTo.toString() !== req.user.id) {
    return res.status(404).json({ success: false, message: "Task not found" });
  }
  return res.json({
    success: true,
    task: await populatedTask(Task.findById(task._id)),
  });
}

export async function createTask(req, res) {
  const fields = parseTaskFields(req.body ?? {});
  if (!fields) {
    return res.status(400).json({
      success: false,
      message: "Provide a title, project, team-member assignee, and valid dates",
    });
  }
  const project = await findAccessibleProject(req.user, fields.project);
  if (!project) {
    return res.status(404).json({ success: false, message: "Project not found" });
  }
  if (!(await assignedMember(project, fields.assignedTo))) {
    return res.status(400).json({
      success: false,
      message: "The assignee must be a Team Member assigned to this project",
    });
  }
  if (fields.dueDate < fields.startDate) {
    return res.status(400).json({ success: false, message: "Due date must be on or after the start date" });
  }

  const task = await Task.create({
    ...fields,
    createdBy: req.user.id,
  });
  await Activity.create({
    actor: req.user.id,
    project: project._id,
    task: task._id,
    action: "task_created",
    message: `Task "${task.title}" created`,
    details: { status: task.status },
  });
  if (task.assignedTo.toString() !== req.user.id) {
    await Notification.create({
      user: task.assignedTo,
      type: "task_assigned",
      title: "New task assigned",
      message: `You were assigned "${task.title}"`,
      project: project._id,
      task: task._id,
    });
  }
  return res.status(201).json({
    success: true,
    message: "Task created successfully",
    task: await populatedTask(Task.findById(task._id)),
  });
}

export async function updateTask(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid task id" });
  }
  const task = await Task.findById(req.params.id);
  if (!task || !(await findAccessibleProject(req.user, task.project))) {
    return res.status(404).json({ success: false, message: "Task not found" });
  }

  const fields = parseTaskFields(req.body ?? {}, { partial: true });
  if (!fields) {
    return res.status(400).json({ success: false, message: "Provide valid task fields to update" });
  }
  const isManager =
    isAdmin(req.user) ||
    (req.user.role === "Project Manager" &&
      (await Project.exists({
        _id: task.project,
        projectManager: req.user.id,
      })));
  if (!isManager) {
    if (
      task.assignedTo.toString() !== req.user.id ||
      Object.keys(fields).some((field) => field !== "status")
    ) {
      return res.status(403).json({
        success: false,
        message: "You can only change the status of tasks assigned to you",
      });
    }
  } else {
    const nextProject = await findAccessibleProject(
      req.user,
      fields.project ?? task.project,
    );
    if (!nextProject) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }
    if (
      (fields.assignedTo || fields.project) &&
      !(await assignedMember(nextProject, fields.assignedTo ?? task.assignedTo))
    ) {
      return res.status(400).json({
        success: false,
        message: "The assignee must be a Team Member assigned to this project",
      });
    }
    const nextStartDate = fields.startDate ?? task.startDate;
    const nextDueDate = fields.dueDate ?? task.dueDate;
    if (nextDueDate < nextStartDate) {
      return res.status(400).json({ success: false, message: "Due date must be on or after the start date" });
    }
  }

  const previous = {
    title: task.title,
    description: task.description,
    priority: task.priority,
    status: task.status,
    assignedTo: task.assignedTo.toString(),
    startDate: task.startDate,
    dueDate: task.dueDate,
    project: task.project.toString(),
  };
  Object.assign(task, fields);
  await task.save();
  const changed = Object.keys(fields).filter((field) => {
    if (field === "dueDate" || field === "startDate") {
      return previous[field]?.getTime() !== task[field].getTime();
    }
    if (field === "assignedTo" || field === "project") {
      return previous[field] !== task[field].toString();
    }
    return previous[field] !== task[field];
  });
  const projectId = task.project;
  const changes = Object.fromEntries(
    changed.map((field) => [
      field,
      {
        before:
          previous[field] instanceof Date
            ? previous[field].toISOString()
            : previous[field],
        after:
          task[field] instanceof Date
            ? task[field].toISOString()
            : task[field]?.toString?.() ?? task[field],
      },
    ]),
  );
  if (changed.length) {
    const statusChanged = changed.includes("status");
    await Activity.create({
      actor: req.user.id,
      project: projectId,
      task: task._id,
      action: statusChanged ? "task_status_changed" : "task_updated",
      message: statusChanged
        ? `Task "${task.title}" moved to ${task.status}`
        : `Task "${task.title}" updated`,
      details: {
        fields: changed,
        changes,
        ...(statusChanged
          ? { previousStatus: previous.status, status: task.status }
          : {}),
      },
    });
  }
  const assignmentChanged =
    fields.assignedTo && previous.assignedTo !== task.assignedTo.toString();
  const statusChanged = fields.status && previous.status !== task.status;
  if (assignmentChanged) {
    await Notification.create({
      user: task.assignedTo,
      type: "task_reassigned",
      title: "Task reassigned to you",
      message: `You were assigned "${task.title}"`,
      project: projectId,
      task: task._id,
    });
  }
  if (statusChanged) {
    const project = await Project.findById(task.project).select("projectManager");
    const notificationUser =
      req.user.role === "Team Member"
        ? project.projectManager
        : task.assignedTo;
    if (notificationUser.toString() !== req.user.id) {
      await Notification.create({
        user: notificationUser,
        type: "task_status_changed",
        title: "Task status updated",
        message: `"${task.title}" is now ${task.status}`,
        project: project._id,
        task: task._id,
      });
    }
  }
  return res.json({
    success: true,
    message: "Task updated successfully",
    task: await populatedTask(Task.findById(task._id)),
  });
}

export async function deleteTask(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid task id" });
  }
  const task = await Task.findById(req.params.id);
  if (!task || !(await findAccessibleProject(req.user, task.project))) {
    return res.status(404).json({ success: false, message: "Task not found" });
  }
  if (
    !isAdmin(req.user) &&
    !(await Project.exists({ _id: task.project, projectManager: req.user.id }))
  ) {
    return res.status(404).json({ success: false, message: "Task not found" });
  }
  await Comment.deleteMany({ task: task._id });
  await Activity.create({
    actor: req.user.id,
    project: task.project,
    task: task._id,
    action: "task_deleted",
    message: `Task "${task.title}" deleted`,
    details: { status: task.status },
  });
  await task.deleteOne();
  return res.json({ success: true, message: "Task deleted successfully" });
}