import express from "express";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

import cors from "cors";
import { createServer } from "http";
import { Server } from "socket.io";
import jwt from "jsonwebtoken";

// To connect mongodb atlas 
import { DBconnection } from "./config/db.js";

// Routes
import authRoutes from "./routers/authRoutes.js";
import classRoutes from "./routers/classRoutes.js";
import requestRoutes from "./routers/requestRoutes.js";
import attendanceRoutes from "./routers/attendanceRoutes.js";
import notificationRoutes from "./routers/notificationRoutes.js";
import chatRoutes from "./routers/chatRoutes.js";

dotenv.config();

DBconnection(); // 🔥 Atlas connection

const ALLOWED_ORIGINS = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "https://smart-attendzen.netlify.app",
];

const app = express();
app.use(cors({
  origin: ALLOWED_ORIGINS,
  credentials: true,
}));

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

// Setup HTTP server for socket.io
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: {
    origin: ALLOWED_ORIGINS,
    methods: ["GET", "POST", "PUT", "DELETE"],
    credentials: true,
  },
});

// Track presence per room: roomId -> Map<socketId, { userId, name }>
const roomPresence = new Map();

const getUniqueRoomUsers = (roomId) => {
  const members = roomPresence.get(roomId);
  if (!members) return [];
  const uniqueByUser = new Map();
  for (const member of members.values()) {
    if (member?.userId) {
      uniqueByUser.set(member.userId, member);
    }
  }
  return Array.from(uniqueByUser.values());
};

const emitRoomPresence = (roomId) => {
  io.to(roomId).emit("room-presence", {
    roomId,
    onlineUsers: getUniqueRoomUsers(roomId),
  });
};

// Optional JWT handshake extraction for cleaner personal room joining
io.use((socket, next) => {
  const token = socket.handshake.auth?.token;
  if (token) {
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET || "supersecretkey");
      socket.userId = decoded.id?.toString();
    } catch {
      // Allow connection; protected REST routes still enforce auth
    }
  }
  next();
});

// Socket.IO Logic
io.on("connection", (socket) => {
  console.log(`User connected: ${socket.id}`);

  if (socket.userId) {
    socket.join(socket.userId);
  }

  // User joins their personal room to receive personal notifications
  socket.on("join-personal-room", (userId) => {
    if (!userId) return;
    socket.userId = userId.toString();
    socket.join(socket.userId);
  });

  // User joins a class or chat group room
  socket.on("join-class-room", (payload) => {
    const rooms = [];
    let userInfo = null;

    if (typeof payload === "string") {
      rooms.push(payload);
    } else if (payload && typeof payload === "object") {
      if (payload.classId) rooms.push(payload.classId.toString());
      if (payload.groupId) rooms.push(payload.groupId.toString());
      if (payload.user?._id) {
        userInfo = {
          userId: payload.user._id.toString(),
          name: payload.user.name || "Member",
        };
      }
    }

    for (const roomId of rooms) {
      socket.join(roomId);
      if (userInfo) {
        if (!roomPresence.has(roomId)) roomPresence.set(roomId, new Map());
        roomPresence.get(roomId).set(socket.id, userInfo);
        emitRoomPresence(roomId);
      }
    }
  });

  // User leaves a class or chat group room
  socket.on("leave-class-room", (payload) => {
    const rooms = [];
    if (typeof payload === "string") {
      rooms.push(payload);
    } else if (payload && typeof payload === "object") {
      if (payload.classId) rooms.push(payload.classId.toString());
      if (payload.groupId) rooms.push(payload.groupId.toString());
    }

    for (const roomId of rooms) {
      socket.leave(roomId);
      const members = roomPresence.get(roomId);
      if (members) {
        members.delete(socket.id);
        if (members.size === 0) {
          roomPresence.delete(roomId);
        } else {
          emitRoomPresence(roomId);
        }
      }
    }
  });

  // Real-time typing indicators in class chat
  socket.on("typing", ({ groupId, userId, userName }) => {
    if (!groupId || !userId) return;
    socket.to(groupId.toString()).emit("user-typing", { groupId, userId, userName });
  });

  socket.on("stop-typing", ({ groupId, userId }) => {
    if (!groupId || !userId) return;
    socket.to(groupId.toString()).emit("user-stop-typing", { groupId, userId });
  });

  socket.on("disconnect", () => {
    for (const [roomId, members] of roomPresence.entries()) {
      if (members.has(socket.id)) {
        members.delete(socket.id);
        if (members.size === 0) {
          roomPresence.delete(roomId);
        } else {
          emitRoomPresence(roomId);
        }
      }
    }
    console.log(`User disconnected: ${socket.id}`);
  });
});

// Attach socket io instance to req so controllers can use it
app.use((req, res, next) => {
  req.io = io;
  next();
});

// Serve uploaded media (images/pdfs) for chat
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

app.use("/uploads", express.static(path.join(__dirname, "uploads")));

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/classes", classRoutes);
app.use("/api/requests", requestRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/chat", chatRoutes);

const PORT = process.env.PORT || 5000;
httpServer.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
