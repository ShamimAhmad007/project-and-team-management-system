import express from "express";

import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";
import teamRoutes from "./routes/team.routes.js";
import projectRoutes from "./routes/project.routes.js";
import taskRoutes from "./routes/task.routes.js";
import commentRoutes from "./routes/comment.routes.js";
import notificationRoutes from "./routes/notification.routes.js";
import activityRoutes from "./routes/activity.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import settingsRoutes from "./routes/settings.routes.js";
import connectDB from "./config/db.js";
import corsMiddleware from "./config/cors.js";
import { errorHandler, notFound } from "./middleware/error.middleware.js";
// import db from "./config/db.js";
const app = express();

// Middleware
app.use(corsMiddleware);
app.use(express.json());

// Test route
app.get("/", (req, res) => {
  res.send("Hello World!");
});

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/teams", teamRoutes);
app.use("/api/projects", projectRoutes);
app.use("/api/tasks", taskRoutes);
app.use("/api/comments", commentRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/activities", activityRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/settings", settingsRoutes);

app.use(notFound);
app.use(errorHandler);

const startServer = async () => {
  try {
    await connectDB();
    app.listen(3000, () => {
      console.log("Server is running on port 3000");
    });
  } catch (error) {
    console.error("Failed to start server:", error.message);
    process.exit(1);
  }
};

startServer();

// import express from "express";
// import authRoutes from "./routes/auth.js";
// import userRoutes from "./routes/user.js";
// import taskRoutes from "./routes/task.js";
// import projectRoutes from "./routes/project.js";
// import notificationRoutes from "./routes/notification.js";
// import dashboardRoutes from "./routes/dashboard.js";
// import commentRoutes from "./routes/comment.js";
// import teamRoutes from "./routes/team.js";
// import activityRoutes from "./routes/activity.js";
// //  middleware
// app.use(express.json());
// const app = express();
// // Test route
// app.use("/", (req, res) => {
//   res.send("Hello World!");
// });
// // API ROUTES
// app.use("/api/auth", authRoutes);
// app.use("/api/user", userRoutes);
// app.use("/api/task", taskRoutes);
// app.use("/api/project", projectRoutes);
// app.use("/api/notification", notificationRoutes);
// app.use("/api/dashboard", dashboardRoutes);
// app.use("/api/comment", commentRoutes);
// app.use("/api/team", teamRoutes);
// app.use("/api/activity", activityRoutes);

// app.listen(3000, () => {
//   console.log("Server is running on port 3000");
// });
