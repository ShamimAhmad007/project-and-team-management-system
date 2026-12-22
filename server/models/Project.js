import mongoose from "mongoose";

export const PROJECT_PRIORITIES = ["Low", "Medium", "High", "Critical"];
export const PROJECT_STATUSES = [
  "Not Started",
  "In Progress",
  "On Hold",
  "Completed",
];

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 3000,
      default: "",
    },
    projectManager: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      required: true,
      index: true,
    },
    members: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
      },
    ],
    startDate: {
      type: Date,
      required: true,
    },
    dueDate: {
      type: Date,
      required: true,
    },
    priority: {
      type: String,
      enum: PROJECT_PRIORITIES,
      default: "Medium",
      required: true,
    },
    status: {
      type: String,
      enum: PROJECT_STATUSES,
      default: "Not Started",
      required: true,
    },
  },
  { timestamps: true },
);

projectSchema.index({ name: "text", description: "text" });
projectSchema.index({ status: 1, priority: 1, dueDate: 1 });

const Project = mongoose.model("Project", projectSchema);
export default Project;