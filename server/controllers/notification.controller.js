import mongoose from "mongoose";
import Notification from "../models/Notification.js";
import Task from "../models/Task.js";
import WorkspaceSettings from "../models/WorkspaceSettings.js";

async function createUpcomingDeadlineNotifications(userId) {
  const now = new Date();
  const settings = await WorkspaceSettings.findById("workspace");
  const reminderHours = settings?.deadlineReminderHours ?? 24;
  const deadline = new Date(now.getTime() + reminderHours * 60 * 60 * 1000);
  const tasks = await Task.find({
    assignedTo: userId,
    status: { $ne: "Completed" },
    dueDate: { $gte: now, $lte: deadline },
  }).select("_id project title dueDate");
  for (const task of tasks) {
    const dueKey = task.dueDate.toISOString();
    await Notification.updateOne(
      { dedupeKey: `deadline:${task._id}:${dueKey}` },
      {
        $setOnInsert: {
          user: userId,
          type: "deadline_approaching",
          title: "Task deadline approaching",
          message: `"${task.title}" is due within ${reminderHours} hours`,
          project: task.project,
          task: task._id,
          dedupeKey: `deadline:${task._id}:${dueKey}`,
        },
      },
      { upsert: true },
    );
  }
}

export async function listNotifications(req, res) {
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
  await createUpcomingDeadlineNotifications(req.user.id);
  const filter = { user: req.user.id };
  if (req.query.unread === "true") filter.readAt = null;
  const total = await Notification.countDocuments(filter);
  const notifications = await Notification.find(filter)
    .populate("project", "name")
    .populate("task", "title")
    .sort({ createdAt: -1, _id: -1 })
    .skip((page - 1) * limit)
    .limit(limit);
  const unreadCount = await Notification.countDocuments({
    user: req.user.id,
    readAt: null,
  });
  return res.json({
    success: true,
    notifications,
    unreadCount,
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  });
}

export async function markNotificationRead(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid notification id" });
  }
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.id, user: req.user.id },
    { $set: { readAt: new Date() } },
    { returnDocument: "after" },
  );
  if (!notification) {
    return res.status(404).json({ success: false, message: "Notification not found" });
  }
  return res.json({ success: true, notification });
}

export async function markAllNotificationsRead(req, res) {
  await Notification.updateMany(
    { user: req.user.id, readAt: null },
    { $set: { readAt: new Date() } },
  );
  return res.json({ success: true, message: "Notifications marked as read" });
}