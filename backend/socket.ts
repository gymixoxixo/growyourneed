import { Server as HttpServer } from "http";
import jwt from "jsonwebtoken";
import { Server, Socket } from "socket.io";
import { v4 as uuidv4 } from "uuid";
import { createAdapter } from "@socket.io/redis-adapter";
import config from "./config";
import db from "./db";
import redisClient, { redisAvailable } from "./redis";

interface JwtPayload {
  id: string;
  iat: number;
  exp: number;
}

interface SocketUser {
  id: string;
  email: string;
  role: string;
  school_id: string;
}

interface AuthSocket extends Socket {
  user: SocketUser;
}

let io: Server | null = null;

export function initSocketIO(httpServer: HttpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: config.socketCorsOrigin,
      credentials: true,
    },
    path: "/socket.io",
  });

  const pubClient = redisAvailable ? redisClient.duplicate() : null;
  const subClient = redisAvailable ? redisClient.duplicate() : null;
  if (pubClient && subClient) {
    pubClient.on('error', (e) => console.warn('[Socket Redis pub]', e.message));
    subClient.on('error', (e) => console.warn('[Socket Redis sub]', e.message));
    io.adapter(createAdapter(pubClient, subClient));
    console.info('[Socket.io] Redis adapter active.');
  } else {
    console.info('[Socket.io] Using in-memory adapter (Redis unavailable).');
  }

  // JWT authentication middleware for socket connections
  io.use((socket: Socket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) return next(new Error("Authentication required"));

    try {
      const decoded = jwt.verify(token, config.jwtSecret) as JwtPayload;
      const user = db
        .prepare("SELECT id, email, role, school_id FROM users WHERE id = ?")
        .get(decoded.id) as SocketUser | undefined;
      if (!user) return next(new Error("User not found"));
      (socket as AuthSocket).user = user;
      next();
    } catch {
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket: Socket) => {
    const user = (socket as AuthSocket).user;

    // Join school room for tenant-scoped broadcasts
    socket.join(`school:${user.school_id}`);
    // Join personal room for direct notifications
    socket.join(`user:${user.id}`);

    socket.on("disconnect", () => {
      // cleanup if needed
    });
  });

  return io;
}

export function getIO(): Server {
  if (!io) throw new Error("Socket.io not initialized");
  return io;
}

/** Send a notification to a specific user (persists to DB) */
export function notifyUser(
  userId: string,
  schoolId: string,
  notification: { title: string; message: string; type?: string },
) {
  const id = uuidv4();
  const type = notification.type || "info";

  db.prepare(
    "INSERT INTO notifications (id, user_id, title, message, type, school_id) VALUES (?, ?, ?, ?, ?, ?)",
  ).run(id, userId, notification.title, notification.message, type, schoolId);

  if (io) {
    io.to(`user:${userId}`).emit("notification", {
      id,
      ...notification,
      type,
      read: false,
      created_at: new Date().toISOString(),
    });
  }
}

/** Broadcast a notification to an entire school (persists with user_id = NULL for "all") */
export function notifySchool(
  schoolId: string,
  notification: { title: string; message: string; type?: string },
) {
  const id = uuidv4();
  const type = notification.type || "info";

  db.prepare(
    "INSERT INTO notifications (id, user_id, title, message, type, school_id) VALUES (?, NULL, ?, ?, ?, ?)",
  ).run(id, notification.title, notification.message, type, schoolId);

  if (io) {
    io.to(`school:${schoolId}`).emit("notification", {
      id,
      ...notification,
      type,
      read: false,
      created_at: new Date().toISOString(),
    });
  }
}

/** Emit a real-time attendance update to the school room (no DB persistence — attendance saved by route) */
export function emitAttendanceUpdate(
  schoolId: string,
  payload: {
    id: string;
    student_id: string;
    date: string;
    status: string;
    action: "created" | "updated" | "deleted";
  },
) {
  if (io) {
    io.to(`school:${schoolId}`).emit("attendance:update", payload);
  }
}

/** Emit any event to a school room without persisting to DB */
export function emitToSchool(
  schoolId: string,
  event: string,
  payload: Record<string, unknown>,
) {
  if (io) {
    io.to(`school:${schoolId}`).emit(event, payload);
  }
}

/** Emit a real-time new-message event to the receiver's personal room */
export function emitNewMessage(
  receiverId: string,
  payload: {
    id: string;
    sender_id: string;
    subject: string;
    content: string;
    created_at: string;
  },
) {
  if (io) {
    io.to(`user:${receiverId}`).emit("message:new", payload);
  }
}
