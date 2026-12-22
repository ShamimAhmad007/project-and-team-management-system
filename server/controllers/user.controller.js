import bcrypt from "bcrypt";
import mongoose from "mongoose";
import User, { USER_ROLES } from "../models/User.js";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function updateCurrentUser(req, res) {
  const { name, email, currentPassword, newPassword } = req.body ?? {};
  const updates = {};
  if (name !== undefined) {
    if (typeof name !== "string" || !name.trim() || name.trim().length > 100) {
      return res.status(400).json({ success: false, message: "Name must be 1 to 100 characters" });
    }
    updates.name = name.trim();
  }
  if (email !== undefined) {
    if (
      typeof email !== "string" ||
      email.length > 254 ||
      !emailPattern.test(email.trim())
    ) {
      return res.status(400).json({ success: false, message: "Provide a valid email address" });
    }
    updates.email = email.trim().toLowerCase();
  }
  if (newPassword !== undefined) {
    if (
      typeof newPassword !== "string" ||
      newPassword.length < 8 ||
      Buffer.byteLength(newPassword, "utf8") > 72 ||
      typeof currentPassword !== "string"
    ) {
      return res.status(400).json({
        success: false,
        message: "Provide your current password and a new password between 8 and 72 UTF-8 bytes",
      });
    }
    const userWithPassword = await User.findById(req.user.id).select("+password");
    if (!userWithPassword || !(await bcrypt.compare(currentPassword, userWithPassword.password))) {
      return res.status(401).json({ success: false, message: "Current password is incorrect" });
    }
    updates.password = await bcrypt.hash(newPassword, 10);
  } else if (currentPassword !== undefined) {
    return res.status(400).json({
      success: false,
      message: "A new password is required when providing your current password",
    });
  }
  if (Object.keys(updates).length === 0) {
    return res.status(400).json({ success: false, message: "Provide profile fields to update" });
  }
  const user = await User.findByIdAndUpdate(
    req.user.id,
    { $set: updates },
    { returnDocument: "after", runValidators: true },
  ).select("name email role");
  return res.json({
    success: true,
    message: "Profile updated",
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
    },
  });
}

export async function listUsers(req, res) {
  const users = await User.find()
    .select("name email role createdAt")
    .sort({ createdAt: -1, _id: 1 });
  return res.json({
    success: true,
    users: users.map((user) => ({
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    })),
  });
}

export async function updateUserRole(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ success: false, message: "Invalid user id" });
  }

  const { role } = req.body ?? {};
  if (!USER_ROLES.includes(role)) {
    return res.status(400).json({
      success: false,
      message: `Role must be one of: ${USER_ROLES.join(", ")}`,
    });
  }
  if (req.params.id === req.user.id) {
    return res.status(409).json({
      success: false,
      message: "You cannot change your own role",
    });
  }

  const existingUser = await User.findById(req.params.id).select("role");
  if (!existingUser) {
    return res.status(404).json({ success: false, message: "User not found" });
  }
  if (
    existingUser.role === "Admin" &&
    role !== "Admin" &&
    (await User.countDocuments({ role: "Admin" })) <= 1
  ) {
    return res.status(409).json({
      success: false,
      message: "The last Admin account cannot be demoted",
    });
  }

  const user = await User.findByIdAndUpdate(
    req.params.id,
    { $set: { role } },
    { returnDocument: "after", runValidators: true },
  ).select("name email role createdAt");

  if (!user) {
    return res.status(404).json({ success: false, message: "User not found" });
  }

  return res.json({
    success: true,
    message: "User role updated",
    user: {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      createdAt: user.createdAt,
    },
  });
}