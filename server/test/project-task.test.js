import assert from "node:assert/strict";
import test from "node:test";
import { readProjectFields } from "../controllers/project.controller.js";
import { parseTaskFields } from "../controllers/task.controller.js";
import Project, {
  PROJECT_PRIORITIES,
  PROJECT_STATUSES,
} from "../models/Project.js";
import Task, { TASK_PRIORITIES, TASK_STATUSES } from "../models/Task.js";

const validId = "507f1f77bcf86cd799439011";

test("project validation accepts required fields and rejects invalid values", () => {
  const project = readProjectFields({
    name: "Website",
    team: validId,
    startDate: "2026-01-01",
    dueDate: "2026-02-01",
    priority: "High",
  });
  assert.equal(project.name, "Website");
  assert.equal(project.priority, "High");
  assert.equal(readProjectFields({ name: " ", team: validId }), null);
  assert.equal(
    readProjectFields({
      name: "Website",
      team: validId,
      startDate: "2026-02-30",
      dueDate: "2026-02-01",
    }),
    null,
  );
  assert.equal(readProjectFields({ status: "Broken" }, { partial: true }), null);
});

test("task validation enforces required fields and workflow enums", () => {
  const task = parseTaskFields({
    title: "Build login",
    project: validId,
    assignedTo: validId,
    startDate: "2026-01-01",
    dueDate: "2026-01-02",
    status: "To Do",
  });
  assert.equal(task.status, "To Do");
  assert.equal(
    parseTaskFields({ title: "Build login", project: "invalid" }),
    null,
  );
  assert.equal(
    parseTaskFields({ status: "Unknown" }, { partial: true }),
    null,
  );
  assert.equal(
    parseTaskFields(
      { startDate: "2026-02-30", dueDate: "2026-03-01" },
      { partial: true },
    ),
    null,
  );
});

test("project and task schemas expose the required workflow options", async () => {
  assert.deepEqual(PROJECT_PRIORITIES, ["Low", "Medium", "High", "Critical"]);
  assert.deepEqual(PROJECT_STATUSES, [
    "Not Started",
    "In Progress",
    "On Hold",
    "Completed",
  ]);
  assert.deepEqual(TASK_PRIORITIES, ["Low", "Medium", "High", "Critical"]);
  assert.deepEqual(TASK_STATUSES, [
    "To Do",
    "In Progress",
    "In Review",
    "Completed",
  ]);

  const project = new Project({
    name: "Website",
    projectManager: validId,
    team: validId,
    startDate: new Date("2026-01-01"),
    dueDate: new Date("2026-02-01"),
  });
  const task = new Task({
    title: "Build login",
    project: validId,
    assignedTo: validId,
    createdBy: validId,
    startDate: new Date("2026-01-01"),
    dueDate: new Date("2026-01-02"),
  });
  assert.equal(project.status, "Not Started");
  assert.equal(task.status, "To Do");
  assert.equal(await project.validate(), undefined);
  assert.equal(await task.validate(), undefined);
});
