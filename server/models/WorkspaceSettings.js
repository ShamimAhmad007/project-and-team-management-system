import mongoose from "mongoose";

const workspaceSettingsSchema = new mongoose.Schema(
  {
    _id: {
      type: String,
      default: "workspace",
    },
    workspaceName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
      default: "PTM Workspace",
    },
    deadlineReminderHours: {
      type: Number,
      required: true,
      min: 1,
      max: 168,
      default: 24,
    },
  },
  { timestamps: true },
);

const WorkspaceSettings = mongoose.model(
  "WorkspaceSettings",
  workspaceSettingsSchema,
);
export default WorkspaceSettings;
