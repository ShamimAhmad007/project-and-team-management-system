import Project from "../models/Project.js";
import Activity from "../models/Activity.js";
import Task from "../models/Task.js";
import Team from "../models/Team.js";
import User from "../models/User.js";

async function taskStatusCounts(taskFilter) {
  const rows = await Task.aggregate([
    { $match: taskFilter },
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  return Object.fromEntries(rows.map((row) => [row._id, row.count]));
}

async function taskPriorityCounts(taskFilter) {
  const rows = await Task.aggregate([
    { $match: taskFilter },
    { $group: { _id: "$priority", count: { $sum: 1 } } },
  ]);
  return Object.fromEntries(rows.map((row) => [row._id, row.count]));
}

async function projectProgress(projects) {
  const projectIds = projects.map((project) => project._id);
  const rows = projectIds.length
    ? await Task.aggregate([
        { $match: { project: { $in: projectIds } } },
        {
          $group: {
            _id: "$project",
            total: { $sum: 1 },
            completed: {
              $sum: { $cond: [{ $eq: ["$status", "Completed"] }, 1, 0] },
            },
          },
        },
      ])
    : [];
  const byProject = new Map(rows.map((row) => [row._id.toString(), row]));
  return projects.map((project) => {
    const counts = byProject.get(project._id.toString());
    return {
      id: project._id.toString(),
      name: project.name,
      status: project.status,
      progress: counts ? Math.round((counts.completed / counts.total) * 100) : 0,
      taskCount: counts?.total ?? 0,
    };
  });
}

async function progressTimeline(projects) {
  if (projects.length === 0) return [];
  const projectIds = projects.map((project) => project._id);
  const events = await Activity.find({
    project: { $in: projectIds },
    action: {
      $in: ["task_created", "task_status_changed", "task_deleted"],
    },
  })
    .select("action task details createdAt")
    .sort({ createdAt: 1, _id: 1 })
    .lean();
  const taskStatuses = new Map();
  const snapshots = new Map();
  let total = 0;
  let completed = 0;

  for (const event of events) {
    const taskId = event.task?.toString();
    if (!taskId) continue;
    if (event.action === "task_created" && !taskStatuses.has(taskId)) {
      const status = event.details?.status ?? "To Do";
      taskStatuses.set(taskId, status);
      total += 1;
      if (status === "Completed") completed += 1;
    } else if (event.action === "task_status_changed") {
      const previousStatus = event.details?.previousStatus;
      const nextStatus = event.details?.status;
      if (!taskStatuses.has(taskId)) {
        taskStatuses.set(taskId, previousStatus ?? "To Do");
        total += 1;
        if (previousStatus === "Completed") completed += 1;
      }
      if (previousStatus !== nextStatus) {
        if (previousStatus === "Completed") completed -= 1;
        if (nextStatus === "Completed") completed += 1;
        taskStatuses.set(taskId, nextStatus);
      }
    } else if (event.action === "task_deleted" && taskStatuses.has(taskId)) {
      if (taskStatuses.get(taskId) === "Completed") completed -= 1;
      taskStatuses.delete(taskId);
      total -= 1;
    }

    const month = event.createdAt.toISOString().slice(0, 7);
    snapshots.set(month, { month, totalTasks: total, completedTasks: completed });
  }

  const thisMonth = new Date();
  const start = new Date(thisMonth.getFullYear(), thisMonth.getMonth() - 11, 1);
  const currentKey = thisMonth.toISOString().slice(0, 7);
  let currentSnapshot = { totalTasks: 0, completedTasks: 0 };
  for (const [month, snapshot] of snapshots) {
    if (month < start.toISOString().slice(0, 7)) {
      currentSnapshot = snapshot;
    }
  }
  const result = [];
  for (let offset = 0; offset < 12; offset += 1) {
    const monthDate = new Date(start.getFullYear(), start.getMonth() + offset, 1);
    const month = `${monthDate.getFullYear()}-${String(monthDate.getMonth() + 1).padStart(2, "0")}`;
    if (snapshots.has(month)) currentSnapshot = snapshots.get(month);
    result.push({
      month,
      ...currentSnapshot,
      progress: currentSnapshot.totalTasks
        ? Math.round(
            (currentSnapshot.completedTasks / currentSnapshot.totalTasks) * 100,
          )
        : 0,
    });
    if (month === currentKey) break;
  }
  return result;
}

function summaryFromCounts(statusCounts) {
  const totalTasks = Object.values(statusCounts).reduce(
    (total, count) => total + count,
    0,
  );
  const completedTasks = statusCounts.Completed ?? 0;
  return {
    totalTasks,
    completedTasks,
    pendingTasks: statusCounts["To Do"] ?? 0,
    inProgressTasks: statusCounts["In Progress"] ?? 0,
    inReviewTasks: statusCounts["In Review"] ?? 0,
  };
}

export async function getDashboard(req, res) {
  const now = new Date();
  const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
  let projects;
  let taskFilter = {};
  const stats = {};

  if (req.user.role === "Admin") {
    const [
      userCount,
      teamCount,
      projectCount,
      activeProjects,
      completedProjects,
    ] = await Promise.all([
      User.countDocuments(),
      Team.countDocuments(),
      Project.countDocuments(),
      Project.countDocuments({ status: "In Progress" }),
      Project.countDocuments({ status: "Completed" }),
    ]);
    projects = await Project.find().select("name status createdAt");
    stats.registeredUsers = userCount;
    stats.totalTeams = teamCount;
    stats.totalProjects = projectCount;
    stats.activeProjects = activeProjects;
    stats.completedProjects = completedProjects;
  } else if (req.user.role === "Project Manager") {
    projects = await Project.find({ projectManager: req.user.id }).select(
      "name status createdAt",
    );
    taskFilter = { project: { $in: projects.map((project) => project._id) } };
    stats.managedProjects = projects.length;
    stats.activeProjects = projects.filter(
      (project) => project.status === "In Progress",
    ).length;
    stats.completedProjects = projects.filter(
      (project) => project.status === "Completed",
    ).length;
  } else {
    projects = await Project.find({ members: req.user.id }).select(
      "name status createdAt",
    );
    taskFilter = { assignedTo: req.user.id };
    stats.assignedProjects = projects.length;
    stats.activeProjects = projects.filter(
      (project) => project.status === "In Progress",
    ).length;
    stats.completedProjects = projects.filter(
      (project) => project.status === "Completed",
    ).length;
    stats.upcomingDeadlines = await Task.countDocuments({
      ...taskFilter,
      status: { $ne: "Completed" },
      dueDate: { $gte: now, $lte: nextWeek },
    });
  }

  const [
    statusCounts,
    priorityCounts,
    overdueTasks,
    projectProgressRows,
    progressOverTime,
    workloadRows,
  ] = await Promise.all([
    taskStatusCounts(taskFilter),
    taskPriorityCounts(taskFilter),
    Task.countDocuments({
      ...taskFilter,
      status: { $ne: "Completed" },
      dueDate: { $lt: now },
    }),
    projectProgress(projects),
    progressTimeline(projects),
    Task.aggregate([
      { $match: taskFilter },
      { $group: { _id: "$assignedTo", taskCount: { $sum: 1 } } },
      {
        $lookup: {
          from: "users",
          localField: "_id",
          foreignField: "_id",
          as: "user",
        },
      },
      { $unwind: { path: "$user", preserveNullAndEmptyArrays: true } },
      {
        $project: {
          _id: 0,
          userId: { $toString: "$_id" },
          name: "$user.name",
          taskCount: 1,
        },
      },
      { $sort: { taskCount: -1, name: 1 } },
      { $limit: 10 },
    ]),
  ]);

  Object.assign(stats, summaryFromCounts(statusCounts), {
    overdueTasks,
    tasksByStatus: statusCounts,
    tasksByPriority: priorityCounts,
    projectProgress: projectProgressRows,
    progressOverTime,
    teamWorkload: workloadRows,
  });

  return res.json({ success: true, stats });
}