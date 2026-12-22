import mongoose from "mongoose";

const activitySchema = new mongoose.Schema(
  {
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Project",
      index: true,
    },
    task: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Task",
    },
    action: {
      type: String,
      required: true,
      maxlength: 80,
    },
    message: {
      type: String,
      required: true,
      maxlength: 500,
    },
    projectName: {
      type: String,
      maxlength: 150,
    },
    audience: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true },
);

activitySchema.index({ project: 1, createdAt: -1 });

const Activity = mongoose.model("Activity", activitySchema);
export default Activity;