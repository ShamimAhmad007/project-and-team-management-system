# PTM Workspace frontend

## Run locally

1. In `server`, copy `.env.example` to `.env` and set `MONGODB_URI`,
   `JWT_SECRET`, and `ADMIN_SETUP_KEY`.
2. Start the backend with `npm run dev` from `server`.
3. In `client`, run `npm install` and then `npm run dev`.
4. Open the Vite URL shown in the terminal. Vite proxies `/api` requests to
   `http://localhost:3000`.

Public registrations receive the Team Member role. To create the first Admin,
open registration and enter the server-side `ADMIN_SETUP_KEY`. After that,
Admins can assign roles from the dashboard. Never commit `.env` or share its
values.
