import express from "express";
import mongoose from "mongoose";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import { createServer } from "http";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";

import authRoutes from "./src/routes/authRoutes.js";
import postRoutes from "./src/routes/postRoutes.js";
import userRoutes from "./src/routes/userRoutes.js";
import { errorHandler } from "./src/middleware/errorHandler.js";

dotenv.config();

const app = express();
const httpServer = createServer(app);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:5173";

// Middleware
app.use(cors({ origin: CLIENT_URL }));
app.use(express.json({ limit: "1mb" }));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// Socket.IO setup
const io = new Server(httpServer, {
  cors: {
    origin: CLIENT_URL,
    methods: ["GET", "POST"],
  },
});

// Authenticate Socket.IO connections using JWT
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;

  if (!token) {
    return next(new Error("Authentication required."));
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);

    if (!payload.id) {
      return next(new Error("Invalid authentication token."));
    }

    socket.user = {
      id: String(payload.id),
      username: payload.username,
    };

    next();
  } catch {
    next(new Error("Invalid or expired authentication token."));
  }
});

// Join each connected user to their personal room
io.on("connection", (socket) => {
  socket.join(`user:${socket.user.id}`);

  console.log(`User connected to Socket.IO: ${socket.user.username}`);
});

// Make Socket.IO accessible inside controllers
app.set("io", io);

// Health check
app.get("/api/health", (_req, res) =>
  res.json({
    success: true,
    message: "Nook API is running",
  }),
);

// API routes
app.use("/api/auth", authRoutes);
app.use("/api/posts", postRoutes);
app.use("/api/users", userRoutes);

// Error handler
app.use(errorHandler);

// Start server
const PORT = process.env.PORT || 5000;

mongoose
  .connect(process.env.MONGO_URI)
  .then(() => {
    console.log("MongoDB connected");

    httpServer.listen(PORT, () => {
      console.log(`Nook API and Socket.IO running on port ${PORT}`);
    });
  })
  .catch((error) => {
    console.error("MongoDB connection failed:", error.message);
    process.exit(1);
  });
