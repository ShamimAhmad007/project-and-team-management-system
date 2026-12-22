import mongoose from "mongoose";
import Project from "../models/Project.js";
import Task from "../models/Task.js";
import Team from "../models/Team.js";
import User from "../models/User.js";

function isManager(user) {
  return user.role === "Admin" || user.role === "Project Manager";
}

function visibleTeamsFilter(user) {
  return isManager(user) ? {} : { members: user.id };
}

function populatedTeam(query) {
  return query
    .populate("teamLeader", "name email role")
    .populate("members", "name email role")
    .populate("createdBy", "name email");
}

function validTeamFields(body, { partial = false } = {}) {
  const fields = {};

  if (body.name !== undefined) {
    if (
      typeof body.name !== "string" ||
      !body.name.trim() ||
      body.name.trim().length > 100
    ) {
      return null;
    }
    fields.name = body.name.trim();
  }

  if (body.description !== undefined) {
    if (typeof body.description !== "string" || body.description.length > 500) {
      return null;
    }
    fields.description = body.description.trim();
  }

  if (!partial && !fields.name) return null;
  if (partial && Object.keys(fields).length === 0) return null;
  return fields;
}

function canManageTeam(user, team) {
  return (
    user.role === "Admin" ||
    (user.role === "Project Manager" &&
      team.createdBy?.toString() === user.id)
  );
}

export async function listTeams(req, res) {
  const teams = await populatedTeam(
    Team.find(visibleTeamsFilter(req.user)).sort({ name: 1, _id: 1 }),
  );
  return res.json({ success: true, teams });
}

export async function createTeam(req, res) {
  if (!isManager(req.user)) {
    return res.status(403).json({
      success: false,
      message: "Only Admins and Project Managers can create teams",
    });
  }

  const fields = validTeamFields(req.body ?? {});
  if (!fields) {
    return res.status(400).json({
      success: false,
      message: "Provide a team name up to 100 characters and valid description",
    });
  }

  let team;
  try {
    team = await Team.create({
      ...fields,
      createdBy: req.user.id,
      teamLeader: req.user.id,
      members: [req.user.id],
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A team with this name already exists",
      });
    }
    throw error;
  }

  return res.status(201).json({
    success: true,
    message: "Team created successfully",
    team: await populatedTeam(Team.findById(team._id)),
  });
}

export async function updateTeam(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid team id" });
  }
  if (!isManager(req.user)) {
    return res.status(403).json({
      success: false,
      message: "Only Admins and Project Managers can update teams",
    });
  }

  const fields = validTeamFields(req.body ?? {}, { partial: true });
  if (!fields) {
    return res.status(400).json({
      success: false,
      message: "Provide a valid team name or description",
    });
  }

  const team = await Team.findById(req.params.id);
  if (!team || !canManageTeam(req.user, team)) {
    return res.status(404).json({ success: false, message: "Team not found" });
  }

  try {
    await Team.updateOne(
      { _id: team._id },
      { $set: fields },
      { runValidators: true },
    );
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A team with this name already exists",
      });
    }
    throw error;
  }

  return res.json({
    success: true,
    message: "Team updated successfully",
    team: await populatedTeam(Team.findById(team._id)),
  });
}

export async function deleteTeam(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid team id" });
  }
  if (!isManager(req.user)) {
    return res.status(403).json({
      success: false,
      message: "Only Admins and Project Managers can delete teams",
    });
  }

  const team = await Team.findById(req.params.id);
  if (!team || !canManageTeam(req.user, team)) {
    return res.status(404).json({ success: false, message: "Team not found" });
  }

  if (await Project.exists({ team: team._id })) {
    return res.status(409).json({
      success: false,
      message: "Delete or move this team's projects before deleting the team",
    });
  }
  await team.deleteOne();
  return res.json({ success: true, message: "Team deleted successfully" });
}

export async function listAvailableTeamMembers(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid team id" });
  }
  if (!isManager(req.user)) {
    return res.status(403).json({
      success: false,
      message: "Only Admins and Project Managers can add team members",
    });
  }

  const team = await Team.findById(req.params.id);
  if (!team || !canManageTeam(req.user, team)) {
    return res.status(404).json({ success: false, message: "Team not found" });
  }

  const users = await User.find({ _id: { $nin: team.members } })
    .select("name email role")
    .sort({ name: 1, _id: 1 });
  return res.json({
    success: true,
    users: users.map((user) => ({
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
    })),
  });
}

export async function addTeamMember(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid team id" });
  }
  if (!isManager(req.user)) {
    return res.status(403).json({
      success: false,
      message: "Only Admins and Project Managers can add team members",
    });
  }

  const { userId } = req.body ?? {};
  if (!mongoose.isValidObjectId(userId)) {
    return res.status(400).json({ success: false, message: "Invalid user id" });
  }

  const team = await Team.findById(req.params.id);
  if (!team || !canManageTeam(req.user, team)) {
    return res.status(404).json({ success: false, message: "Team not found" });
  }

  if (!(await User.exists({ _id: userId }))) {
    return res.status(404).json({ success: false, message: "User not found" });
  }

  await Team.updateOne(
    { _id: team._id },
    { $addToSet: { members: userId } },
  );

  return res.json({
    success: true,
    message: "Team member added",
    team: await populatedTeam(Team.findById(team._id)),
  });
}

export async function removeTeamMember(req, res) {
  if (
    !mongoose.isValidObjectId(req.params.id) ||
    !mongoose.isValidObjectId(req.params.userId)
  ) {
    return res.status(400).json({ success: false, message: "Invalid team or user id" });
  }
  if (!isManager(req.user)) {
    return res.status(403).json({
      success: false,
      message: "Only Admins and Project Managers can remove team members",
    });
  }
  const team = await Team.findById(req.params.id);
  if (!team || !canManageTeam(req.user, team)) {
    return res.status(404).json({ success: false, message: "Team not found" });
  }
  const memberExists = team.members.some(
    (memberId) => memberId.toString() === req.params.userId,
  );
  if (!memberExists) {
    return res.status(404).json({ success: false, message: "Team member not found" });
  }
  if (team.teamLeader.toString() === req.params.userId) {
    return res.status(409).json({
      success: false,
      message: "Assign a new team leader before removing this member",
    });
  }

  const projectIds = await Project.find({ team: team._id }).distinct("_id");
  if (await Task.exists({ project: { $in: projectIds }, assignedTo: req.params.userId })) {
    return res.status(409).json({
      success: false,
      message: "Reassign this member's tasks before removing them from the team",
    });
  }
  await Project.updateMany(
    { team: team._id },
    { $pull: { members: req.params.userId } },
  );
  await Team.updateOne(
    { _id: team._id },
    { $pull: { members: req.params.userId } },
  );
  return res.json({
    success: true,
    message: "Team member removed",
    team: await populatedTeam(Team.findById(team._id)),
  });
}

export async function updateTeamLeader(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid team id" });
  }
  if (!isManager(req.user)) {
    return res.status(403).json({
      success: false,
      message: "Only Admins and Project Managers can assign a team leader",
    });
  }

  const { userId } = req.body ?? {};
  if (!mongoose.isValidObjectId(userId)) {
    return res.status(400).json({ success: false, message: "Invalid user id" });
  }

  const team = await Team.findById(req.params.id);
  if (!team || !canManageTeam(req.user, team)) {
    return res.status(404).json({ success: false, message: "Team not found" });
  }
  if (!team.members.some((memberId) => memberId.toString() === userId)) {
    return res.status(400).json({
      success: false,
      message: "The team leader must be a member of this team",
    });
  }

  team.teamLeader = userId;
  await team.save();

  return res.json({
    success: true,
    message: "Team leader updated",
    team: await populatedTeam(Team.findById(team._id)),
  });
}