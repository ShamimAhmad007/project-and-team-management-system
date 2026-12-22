import mongoose from "mongoose";
import Project, {
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
} from "../models/Project.js";
import Activity from "../models/Activity.js";
import Comment from "../models/Comment.js";
import Notification from "../models/Notification.js";
import Task from "../models/Task.js";
import Team from "../models/Team.js";
import User from "../models/User.js";

const populatedProject = (query) =>
  query
    .populate("projectManager", "name email role")
    .populate("team", "name")
    .populate("members", "name email role");

function isAdmin(user) {
  return user.role === "Admin";
}

function canManageProject(user, project) {
  return (
    isAdmin(user) ||
    (user.role === "Project Manager" &&
      project.projectManager.toString() === user.id)
  );
}

function projectVisibility(user) {
  if (isAdmin(user)) return {};
  if (user.role === "Project Manager") return { projectManager: user.id };
  return { members: user.id };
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

export function readProjectFields(body, { partial = false } = {}) {
  const fields = {};
  const stringFields = [
    ["name", 150],
    ["description", 3000],
  ];

  for (const [field, maxLength] of stringFields) {
    if (body[field] === undefined) continue;
    if (
      typeof body[field] !== "string" ||
      body[field].length > maxLength ||
      (field === "name" && !body[field].trim())
    ) {
      return null;
    }
    fields[field] = body[field].trim();
  }

  for (const field of ["projectManager", "team"]) {
    if (body[field] === undefined) continue;
    if (!mongoose.isValidObjectId(body[field])) return null;
    fields[field] = body[field];
  }

  if (body.members !== undefined) {
    if (
      !Array.isArray(body.members) ||
      body.members.some((memberId) => !mongoose.isValidObjectId(memberId))
    ) {
      return null;
    }
    fields.members = [...new Set(body.members.map(String))];
  }

  for (const field of ["startDate", "dueDate"]) {
    if (body[field] === undefined) continue;
    if (!validDate(body[field])) return null;
    fields[field] = new Date(body[field]);
  }

  if (body.priority !== undefined) {
    if (!PROJECT_PRIORITIES.includes(body.priority)) return null;
    fields.priority = body.priority;
  }
  if (body.status !== undefined) {
    if (!PROJECT_STATUSES.includes(body.status)) return null;
    fields.status = body.status;
  }

  if (
    (!partial &&
      (!fields.name ||
        !fields.team ||
        !fields.startDate ||
        !fields.dueDate)) ||
    (partial && Object.keys(fields).length === 0)
  ) {
    return null;
  }
  return fields;
}

async function validateProjectAssignments(fields, { current, user }) {
  const teamId = fields.team ?? current?.team;
  const managerId =
    fields.projectManager ?? current?.projectManager ?? user.id;
  const memberIds = fields.members ?? current?.members ?? [];

  const team = await Team.findById(teamId).select("members createdBy");
  if (!team) return "The selected team does not exist";

  if (
    user.role === "Project Manager" &&
    team.createdBy.toString() !== user.id
  ) {
    return "You can only use teams you manage";
  }

  const manager = await User.findById(managerId).select("role");
  if (!manager || manager.role !== "Project Manager") {
    return "The project manager must be a registered Project Manager";
  }
  if (user.role === "Project Manager" && managerId.toString() !== user.id) {
    return "You can only assign projects to yourself";
  }

  const teamMemberIds = new Set(team.members.map((id) => id.toString()));
  if (memberIds.some((id) => !teamMemberIds.has(id.toString()))) {
    return "Every project member must belong to the selected team";
  }
  return null;
}

function listFilter(query, user) {
  const filter = projectVisibility(user);
  for (const field of ["status", "priority"]) {
    if (query[field]) {
      const allowed = field === "status" ? PROJECT_STATUSES : PROJECT_PRIORITIES;
      if (!allowed.includes(query[field])) return null;
      filter[field] = query[field];
    }
  }
  if (query.manager) {
    if (!mongoose.isValidObjectId(query.manager)) return null;
    if (user.role !== "Admin" && query.manager !== user.id) return null;
    filter.projectManager = query.manager;
  }
  if (query.search) {
    const search = query.search.trim();
    if (search.length > 100) return null;
    if (search) filter.name = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
  }
  if (query.dueBefore || query.dueAfter) {
    filter.dueDate = {};
    if (query.dueBefore) {
      if (!validDate(query.dueBefore)) return null;
      filter.dueDate.$lte = new Date(query.dueBefore);
    }
    if (query.dueAfter) {
      if (!validDate(query.dueAfter)) return null;
      filter.dueDate.$gte = new Date(query.dueAfter);
    }
  }
  return filter;
}

export async function listProjects(req, res) {
  const filter = listFilter(req.query, req.user);
  const page = Number.parseInt(req.query.page ?? "1", 10);
  const limit = Number.parseInt(req.query.limit ?? "20", 10);
  const sortBy = req.query.sortBy ?? "createdAt";
  const sortOrder = req.query.sortOrder ?? "desc";
  const allowedSortFields = ["createdAt", "dueDate", "name", "priority", "status"];

  if (
    !filter ||
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100 ||
    !allowedSortFields.includes(sortBy) ||
    !["asc", "desc"].includes(sortOrder)
  ) {
    return res.status(400).json({ success: false, message: "Invalid project filters or pagination" });
  }

  const total = await Project.countDocuments(filter);
  const projects = await populatedProject(
    Project.find(filter)
      .sort({ [sortBy]: sortOrder === "asc" ? 1 : -1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
  );
  return res.json({
    success: true,
    projects,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
}

export async function getProject(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid project id" });
  }
  const project = await populatedProject(
    Project.findOne({ _id: req.params.id, ...projectVisibility(req.user) }),
  );
  if (!project) {
    return res.status(404).json({ success: false, message: "Project not found" });
  }
  return res.json({ success: true, project });
}

export async function createProject(req, res) {
  const fields = readProjectFields(req.body ?? {});
  if (!fields || (req.user.role === "Admin" && !fields.projectManager)) {
    return res.status(400).json({
      success: false,
      message:
        "Provide a name, team, project manager, valid dates, and valid project fields",
    });
  }
  if (fields.dueDate < fields.startDate) {
    return res.status(400).json({ success: false, message: "Due date must be on or after the start date" });
  }
  const assignmentError = await validateProjectAssignments(fields, { user: req.user });
  if (assignmentError) {
    return res.status(400).json({ success: false, message: assignmentError });
  }

  const project = await Project.create({
    ...fields,
    projectManager: fields.projectManager ?? req.user.id,
  });
  await Activity.create({
    actor: req.user.id,
    project: project._id,
    action: "project_created",
    message: `Project "${project.name}" created`,
  });
  const projectNotifications = (fields.members ?? [])
    .filter((memberId) => memberId.toString() !== req.user.id)
    .map((memberId) => ({
      user: memberId,
      type: "project_added",
      title: "Added to a project",
      message: `You were added to "${project.name}"`,
      project: project._id,
    }));
  if (projectNotifications.length) {
    await Notification.insertMany(projectNotifications);
  }
  return res.status(201).json({
    success: true,
    message: "Project created successfully",
    project: await populatedProject(Project.findById(project._id)),
  });
}

export async function updateProject(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid project id" });
  }
  const project = await Project.findById(req.params.id);
  if (!project || !canManageProject(req.user, project)) {
    return res.status(404).json({ success: false, message: "Project not found" });
  }

  const fields = readProjectFields(req.body ?? {}, { partial: true });
  if (!fields) {
    return res.status(400).json({ success: false, message: "Provide valid project fields to update" });
  }
  const startDate = fields.startDate ?? project.startDate;
  const dueDate = fields.dueDate ?? project.dueDate;
  if (dueDate < startDate) {
    return res.status(400).json({ success: false, message: "Due date must be on or after the start date" });
  }
  const assignmentError = await validateProjectAssignments(fields, {
    current: project,
    user: req.user,
  });
  if (assignmentError) {
    return res.status(400).json({ success: false, message: assignmentError });
  }

  const previous = {
    name: project.name,
    description: project.description,
    status: project.status,
    priority: project.priority,
    team: project.team.toString(),
    startDate: project.startDate,
    dueDate: project.dueDate,
    projectManager: project.projectManager.toString(),
    members: project.members.map((memberId) => memberId.toString()),
  };
  Object.assign(project, fields);
  await project.save();
  const changed = Object.keys(fields).filter((field) => {
    if (field === "members") {
      return (
        previous.members.length !== project.members.length ||
        previous.members.some(
          (memberId) => !project.members.some((item) => item.toString() === memberId),
        )
      );
    }
    if (field === "dueDate") {
      return previous.dueDate.getTime() !== project.dueDate.getTime();
    }
    if (field === "projectManager") {
      return previous.projectManager !== project.projectManager.toString();
    }
    return previous[field] !== project[field];
  });
  if (changed.length) {
    const changes = Object.fromEntries(
      changed.map((field) => [
        field,
        {
          before:
            previous[field] instanceof Date
              ? previous[field].toISOString()
              : previous[field],
          after:
            project[field] instanceof Date
              ? project[field].toISOString()
              : Array.isArray(project[field])
                ? project[field].map((id) => id.toString())
                : project[field]?.toString?.() ?? project[field],
        },
      ]),
    );
    await Activity.create({
      actor: req.user.id,
      project: project._id,
      action: "project_updated",
      message: `Project "${project.name}" updated`,
      details: { fields: changed, changes },
    });
  }
  const addedMembers = project.members
    .map((memberId) => memberId.toString())
    .filter(
      (memberId) =>
        !previous.members.includes(memberId) && memberId !== req.user.id,
    );
  if (addedMembers.length) {
    await Notification.insertMany(
      addedMembers.map((memberId) => ({
        user: memberId,
        type: "project_added",
        title: "Added to a project",
        message: `You were added to "${project.name}"`,
        project: project._id,
      })),
    );
  }
  return res.json({
    success: true,
    message: "Project updated successfully",
    project: await populatedProject(Project.findById(project._id)),
  });
}

export async function deleteProject(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid project id" });
  }
  const project = await Project.findById(req.params.id);
  if (!project || !canManageProject(req.user, project)) {
    return res.status(404).json({ success: false, message: "Project not found" });
  }
  const tasks = await Task.find({ project: project._id }).select("_id");
  const taskIds = tasks.map((task) => task._id);
  await Comment.deleteMany({ task: { $in: taskIds } });
  await Task.deleteMany({ project: project._id });
  await Activity.create({
    actor: req.user.id,
    project: project._id,
    projectName: project.name,
    audience: [project.projectManager, ...project.members],
    action: "project_deleted",
    message: `Project "${project.name}" deleted`,
  });
  await project.deleteOne();
  return res.json({ success: true, message: "Project deleted successfully" });
}