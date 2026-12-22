import assert from "node:assert/strict";
import test from "node:test";
import {
  matchesSetupKey,
  validateRegistration,
} from "../controllers/auth.controller.js";
import { requireRole } from "../middleware/role.middleware.js";
import { USER_ROLES, default as User } from "../models/User.js";

function createResponse() {
  return {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("registration validates email, name, and password limits", () => {
  assert.equal(
    validateRegistration({
      name: "Member",
      email: "member@example.com",
      password: "correct-horse-1",
    }),
    null,
  );
  assert.notEqual(
    validateRegistration({
      name: "Member",
      email: "not-an-email",
      password: "correct-horse-1",
    }),
    null,
  );
  assert.notEqual(
    validateRegistration({
      name: "Member",
      email: "member@example.com",
      password: "short",
    }),
    null,
  );
});

test("admin setup key comparison ignores surrounding whitespace", () => {
  assert.equal(matchesSetupKey("  setup-secret \n", "setup-secret"), true);
  assert.equal(matchesSetupKey("wrong-secret", "setup-secret"), false);
  assert.equal(matchesSetupKey("", "setup-secret"), false);
});

test("user schema supports the three roles and defaults to Team Member", () => {
  assert.deepEqual(USER_ROLES, ["Admin", "Project Manager", "Team Member"]);
  const user = new User({
    name: "Member",
    email: "member@example.com",
    password: "hashed-password",
  });
  assert.equal(user.role, "Team Member");
});

test("role middleware denies a role that is not allowed", () => {
  const response = createResponse();
  let nextCalled = false;

  requireRole("Admin")(
    { user: { role: "Team Member" } },
    response,
    () => {
      nextCalled = true;
    },
  );

  assert.equal(response.statusCode, 403);
  assert.equal(response.body.success, false);
  assert.equal(nextCalled, false);
});

test("role middleware allows an explicitly permitted role", () => {
  const response = createResponse();
  let nextCalled = false;

  requireRole("Admin", "Project Manager")(
    { user: { role: "Project Manager" } },
    response,
    () => {
      nextCalled = true;
    },
  );

  assert.equal(nextCalled, true);
});

test("role middleware rejects invalid role configuration", () => {
  assert.throws(() => requireRole("Superuser"), /valid application roles/);
});
