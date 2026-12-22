import mongoose from "mongoose";
import Activity from "../models/Activity.js";
import Project from "../models/Project.js";

export async function listActivities(req, res) {
  const page = Number.parseInt(req.query.page ?? "1", 10);
  const limit = Number.parseInt(req.query.limit ?? "30", 10);
  if (
    !Number.isInteger(page) ||
    page < 1 ||
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > 100
  ) {
    return res.status(400).json({ success: false, message: "Invalid pagination" });
  }

  const projectVisibility =
    req.user.role === "Admin"
      ? {}
      : req.user.role === "Project Manager"
        ? { projectManager: req.user.id }
        : { members: req.user.id };
  const projectIds = await Project.find(projectVisibility).distinct("_id");
  const filter =
    req.user.role === "Admin"
      ? {}
      : {
          $or: [
            { project: { $in: projectIds } },
            { audience: req.user.id },
          ],
        };
  if (req.query.project) {
    if (!mongoose.isValidObjectId(req.query.project)) {
      return res.status(400).json({ success: false, message: "Invalid project id" });
    }
    if (!projectIds.some((id) => id.toString() === req.query.project)) {
      return res.status(404).json({ success: false, message: "Project not found" });
    }
    if (filter.$or) {
      filter.$and = [{ project: req.query.project }];
    } else {
      filter.project = req.query.project;
    }
  }
  const total = await Activity.countDocuments(filter);
  const activities = await Activity.find(filter)
    .populate("actor", "name email")
    .populate("project", "name")
    .populate("task", "title")
    .sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * limit)
    .limit(limit);
  return res.json({
    success: true,
    activities,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
}