import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { randomUUID, timingSafeEqual } from "node:crypto";
import Session from "../models/Session.js";
import User, { USER_ROLES } from "../models/User.js";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const sessionDurationMs = 60 * 60 * 1000;

export function validateRegistration({ name, email, password }) {
  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof email !== "string" ||
    !emailPattern.test(email.trim()) ||
    typeof password !== "string" ||
    password.length < 8 ||
    Buffer.byteLength(password, "utf8") > 72
  ) {
    return "Provide a name, valid email, and password between 8 and 72 UTF-8 bytes";
  }
  return null;
}

export function matchesSetupKey(providedKey, configuredKey) {
  if (typeof providedKey !== "string" || typeof configuredKey !== "string") {
    return false;
  }
  const provided = Buffer.from(providedKey.trim());
  const configured = Buffer.from(configuredKey.trim());
  if (provided.length === 0 || configured.length === 0) return false;
  return (
    provided.length === configured.length &&
    timingSafeEqual(provided, configured)
  );
}

function publicUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
  };
}

async function createToken(user) {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
  }

  const tokenId = randomUUID();
  const expiresAt = new Date(Date.now() + sessionDurationMs);
  await Session.create({ tokenId, user: user._id, expiresAt });

  return jwt.sign({ id: user._id.toString() }, process.env.JWT_SECRET, {
    jwtid: tokenId,
    expiresIn: "1h",
  });
}

export async function register(req, res) {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
  }

  const { name, email, password, adminSetupKey } = req.body ?? {};
  const validationError = validateRegistration({ name, email, password });
  if (validationError) {
    return res.status(400).json({ success: false, message: validationError });
  }

  let role = "Team Member";
  if (adminSetupKey !== undefined) {
    if (!matchesSetupKey(adminSetupKey, process.env.ADMIN_SETUP_KEY)) {
      return res.status(403).json({
        success: false,
        message: "Invalid admin setup key",
      });
    }

    if (await User.exists({ role: "Admin" })) {
      return res.status(409).json({
        success: false,
        message: "The first Admin account has already been created",
      });
    }
    role = "Admin";
  }

  const normalizedEmail = email.trim().toLowerCase();
  if (await User.exists({ email: normalizedEmail })) {
    return res.status(409).json({
      success: false,
      message: "An account with this email already exists",
    });
  }

  let user;
  try {
    user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: await bcrypt.hash(password, 10),
      role,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "An account with this email already exists",
      });
    }
    throw error;
  }

  return res.status(201).json({
    success: true,
    message: "Registration successful",
    token: await createToken(user),
    user: publicUser(user),
  });
}

export async function login(req, res) {
  if (!process.env.JWT_SECRET) {
    throw new Error("JWT_SECRET is not configured");
  }

  const { email, password } = req.body ?? {};
  if (typeof email !== "string" || typeof password !== "string") {
    return res.status(400).json({
      success: false,
      message: "Provide email and password",
    });
  }

  const user = await User.findOne({
    email: email.trim().toLowerCase(),
  }).select("+password");
  if (!user || !(await bcrypt.compare(password, user.password))) {
    return res.status(401).json({
      success: false,
      message: "Invalid email or password",
    });
  }

  return res.json({
    success: true,
    message: "Login successful",
    token: await createToken(user),
    user: publicUser(user),
  });
}

export function getCurrentUser(req, res) {
  return res.json({
    success: true,
    user: {
      id: req.user.id,
      name: req.user.name,
      email: req.user.email,
      role: USER_ROLES.includes(req.user.role) ? req.user.role : "Team Member",
    },
  });
}

export async function logout(req, res) {
  await Session.deleteOne({
    tokenId: req.user.sessionId,
    user: req.user.id,
  });
  return res.json({ success: true, message: "Logged out successfully" });
}
