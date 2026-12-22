import cors from "cors";

const allowedOrigins = (
  process.env.CLIENT_URL ?? "http://localhost:5173"
)
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const corsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    const error = new Error("Origin is not allowed by CORS");
    error.status = 403;
    return callback(error);
  },
  credentials: true,
};

const corsMiddleware = cors(corsOptions);
export default corsMiddleware;


