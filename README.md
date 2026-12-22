# PTM Workspace

PTM Workspace is a full-stack Project and Team Management application built
with React, Express, and MongoDB. It supports Admin, Project Manager, and Team
Member roles.

## Run locally

1. Install server dependencies and create the environment file:

   ```powershell
   cd server
   npm install
   Copy-Item .env.example .env
   ```

2. Set `MONGODB_URI`, `JWT_SECRET`, `ADMIN_SETUP_KEY`, and `CLIENT_URL` in
   `server/.env`. Use a private random value for each secret; do not commit
   `.env`.
3. Start the API:

   ```powershell
   npm run dev
   ```

4. In another terminal, start the React app:

   ```powershell
   cd client
   npm install
   npm run dev
   ```

   Open the Vite URL shown in the terminal. The development server proxies
   `/api` requests to `http://localhost:3000`.

Public registrations are Team Members. To create the first Admin, enter the
server-side `ADMIN_SETUP_KEY` during registration. Admins can then assign
workspace roles.

## Main features

- Token-based authentication, user roles, and protected APIs.
- Team membership and team-leader management.
- Project creation, assignment, filtering, sorting, and pagination.
- Task assignment, due dates, priorities, and a four-stage Kanban board.
- Task comments, notifications, and project/task activity history.
- Role-aware dashboard metrics calculated from MongoDB records.
- Admin settings for workspace name and deadline reminder window.

See [server/API.md](./server/API.md) for endpoint details. Run backend tests
from `server` with `npm test`; run frontend checks from `client` with
`npm run lint` and `npm run build`.
