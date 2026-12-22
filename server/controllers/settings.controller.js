import WorkspaceSettings from "../models/WorkspaceSettings.js";

async function getOrCreateSettings() {
  const settings = await WorkspaceSettings.findByIdAndUpdate(
    "workspace",
    { $setOnInsert: { workspaceName: "PTM Workspace", deadlineReminderHours: 24 } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );
  return settings;
}

export async function getSettings(req, res) {
  const settings = await getOrCreateSettings();
  return res.json({ success: true, settings });
}

export async function updateSettings(req, res) {
  const { workspaceName, deadlineReminderHours } = req.body ?? {};
  const updates = {};
  if (workspaceName !== undefined) {
    if (
      typeof workspaceName !== "string" ||
      !workspaceName.trim() ||
      workspaceName.trim().length > 100
    ) {
      return res.status(400).json({
        success: false,
        message: "Workspace name must be 1 to 100 characters",
      });
    }
    updates.workspaceName = workspaceName.trim();
  }
  if (deadlineReminderHours !== undefined) {
    if (
      !Number.isInteger(deadlineReminderHours) ||
      deadlineReminderHours < 1 ||
      deadlineReminderHours > 168
    ) {
      return res.status(400).json({
        success: false,
        message: "Deadline reminder must be between 1 and 168 hours",
      });
    }
    updates.deadlineReminderHours = deadlineReminderHours;
  }
  if (Object.keys(updates).length === 0) {
    return res.status(400).json({
      success: false,
      message: "Provide at least one valid setting to update",
    });
  }
  const settings = await WorkspaceSettings.findByIdAndUpdate(
    "workspace",
    { $set: updates },
    {
      upsert: true,
      returnDocument: "after",
      runValidators: true,
      setDefaultsOnInsert: true,
    },
  );
  return res.json({ success: true, message: "Settings saved", settings });
}
