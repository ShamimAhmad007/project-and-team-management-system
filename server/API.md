# PTM Workspace API

The API is served from `/api`. Protected endpoints require:

```http
Authorization: Bearer <JWT>
```

Successful responses use `{ "success": true, ... }`; errors use
`{ "success": false, "message": "..." }`.

## Authentication

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| POST | `/auth/register` | Public | Register a Team Member; the first Admin requires `adminSetupKey` |
| POST | `/auth/login` | Public | Sign in |
| GET | `/auth/me` | Authenticated | Validate the session and return the current user |
| POST | `/auth/logout` | Authenticated | Revoke the current session |

## Users and profile

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/users` | Admin | List users |
| PATCH | `/users/me` | Authenticated | Update own name/email; password changes require current and new passwords |
| PATCH | `/users/:id/role` | Admin | Change a user's role |

## Teams

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/teams` | Authenticated | List visible teams |
| POST | `/teams` | Admin, Project Manager | Create a team |
| GET | `/teams/:id/available-members` | Team manager | Find users not already on the team |
| PATCH | `/teams/:id` | Team manager | Update team name or description |
| DELETE | `/teams/:id` | Team manager | Delete a team with no projects |
| PATCH | `/teams/:id/members` | Team manager | Add a member (`{ "userId": "..." }`) |
| DELETE | `/teams/:id/members/:userId` | Team manager | Remove a member when their tasks are reassigned |
| PATCH | `/teams/:id/leader` | Team manager | Assign a team member as leader |

## Projects

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/projects` | Authenticated | List accessible projects |
| GET | `/projects/:id` | Admin, project manager, or project member | Read project details |
| POST | `/projects` | Admin, Project Manager | Create a project |
| PATCH | `/projects/:id` | Project manager or Admin | Update project |
| DELETE | `/projects/:id` | Project manager or Admin | Delete project and its tasks/comments |

Project list query parameters: `search`, `status`, `priority`, `manager`,
`dueBefore`, `dueAfter`, `page`, `limit`, `sortBy`, and `sortOrder`.

Project priorities are `Low`, `Medium`, `High`, and `Critical`. Project statuses
are `Not Started`, `In Progress`, `On Hold`, and `Completed`. A project body
includes `name`, `team`, `startDate`, and `dueDate`; Admin-created projects also
require `projectManager`. Optional fields include `description`, `members`,
`priority`, and `status`.

## Tasks and comments

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/tasks` | Authenticated | List accessible tasks |
| GET | `/tasks/:id` | Admin, project manager, or assigned member | Read task details |
| POST | `/tasks` | Admin, Project Manager | Create and assign a task |
| PATCH | `/tasks/:id` | Project manager or assigned member | Update task; members may update status only |
| DELETE | `/tasks/:id` | Project manager or Admin | Delete task and its comments |
| GET | `/comments/task/:taskId` | Project member | List task comments |
| POST | `/comments/task/:taskId` | Project member | Add a task comment |
| PATCH | `/comments/:id` | Author or project moderator | Edit a comment |
| DELETE | `/comments/:id` | Author or project moderator | Delete a comment |

Task query parameters: `project`, `assignee`, `status`, `priority`, `search`,
`overdue=true`, `page`, `limit`, `sortBy`, and `sortOrder`.

Task priorities are `Low`, `Medium`, `High`, and `Critical`. Task statuses are
`To Do`, `In Progress`, `In Review`, and `Completed`. Creating a task requires
`title`, `project`, `assignedTo`, `startDate`, and `dueDate`. The assignee must
be a Team Member assigned to that project.

## Notifications, activity, dashboard, and settings

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| GET | `/notifications` | Authenticated | List own notifications; supports `unread=true`, `page`, and `limit` |
| PATCH | `/notifications/:id/read` | Notification owner | Mark one notification read |
| PATCH | `/notifications/read-all` | Authenticated | Mark all own notifications read |
| GET | `/activities` | Authenticated | List activity for accessible projects; supports `project`, `page`, and `limit` |
| GET | `/dashboard` | Authenticated | Role-aware statistics and project progress |
| GET | `/settings` | Authenticated | Read workspace display settings |
| PATCH | `/settings` | Admin | Update `workspaceName` and `deadlineReminderHours` |

## Validation and access notes

- Admins can view and manage all projects; Project Managers manage their own;
  Team Members can view projects they are assigned to.
- Task permissions are checked on each API request, independently of frontend
  visibility.
- Project and task list endpoints support pagination and sorting. `limit` is
  capped at 100.
