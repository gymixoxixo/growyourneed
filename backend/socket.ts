import { Server as HttpServer } from "http";
import jwt from "jsonwebtoken";
import { Server, Socket } from "socket.io";
import { v4 as uuidv4 } from "uuid";
import { createAdapter } from "@socket.io/redis-adapter";
import config from "./config";
import db from "./db";
import redisClient, { redisAvailable } from "./redis";
import { buildCorsOriginValidator } from "./utils/cors-origins";
import type {
  SocketAnnouncementUpdatedEvent,
  SocketBroadcastProgressEvent,
  SocketCallEndedEvent,
  SocketCallInvitedEvent,
  SocketMessageCreatedEvent,
  SocketMessageReadEvent,
  SocketMedicalRecordUpdatedEvent,
  SocketNotificationCreatedEvent,
  SocketProviderActivityUpdatedEvent,
  SocketThreadTypingEvent,
  SocketTransportLocationUpdatedEvent,
} from "../shared/platform";

interface JwtPayload {
  id: string;
  iat: number;
  exp: number;
}

interface SocketUser {
  id: string;
  email: string;
  role: string;
  school_id: string | null;
  individual_account_id: string | null;
  name: string | null;
}

interface AuthSocket extends Socket {
  user: SocketUser;
}

let io: Server | null = null;

interface SocketRoomUser {
  id: string;
  role: string;
  school_id: string | null;
  individual_account_id: string | null;
}

export function getSocketRoomsForUser(user: SocketRoomUser): string[] {
  const rooms = [`user:${user.id}`, `role:${user.role}`];

  if (user.role === "individual") {
    if (user.individual_account_id) {
      rooms.push(`individual:${user.individual_account_id}`);
    }
    return rooms;
  }

  if (user.school_id) {
    rooms.unshift(`school:${user.school_id}`);
  }

  return rooms;
}

export function initSocketIO(httpServer: HttpServer) {
  const originValidator = buildCorsOriginValidator({
    isProduction: config.isProduction,
    configuredOrigins: config.corsOrigins,
  });

  io = new Server(httpServer, {
    cors: {
      origin: originValidator,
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
        .prepare(
          "SELECT id, email, role, school_id, individual_account_id, name FROM users WHERE id = ?",
        )
        .get(decoded.id) as SocketUser | undefined;
      if (!user) return next(new Error("User not found"));
      if (user.role === "individual" && !user.individual_account_id) {
        return next(new Error("Individual account not found"));
      }
      (socket as AuthSocket).user = user;
      next();
    } catch {
      next(new Error("Invalid token"));
    }
  });

  io.on("connection", (socket: Socket) => {
    const user = (socket as AuthSocket).user;

    getSocketRoomsForUser(user).forEach((room) => {
      socket.join(room);
    });

    socket.on("thread:subscribe", (payload: { threadId?: string }) => {
      const threadId = payload.threadId?.trim();
      if (!threadId) return;

      const membership = db
        .prepare(
          `SELECT mt.id
           FROM message_threads mt
           JOIN message_thread_participants mtp ON mtp.thread_id = mt.id
           WHERE mt.id = ?
             AND mtp.user_id = ?
             AND (
               (? IS NOT NULL AND mt.school_id = ?)
               OR (? IS NULL AND mt.individual_account_id IS NULL)
             )
           LIMIT 1`,
        )
        .get(
          threadId,
          user.id,
          user.school_id,
          user.school_id,
          user.school_id,
        ) as { id: string } | undefined;

      if (!membership) {
        return;
      }

      socket.join(`thread:${threadId}`);
    });

    socket.on("thread:unsubscribe", (payload: { threadId?: string }) => {
      const threadId = payload.threadId?.trim();
      if (!threadId) return;
      socket.leave(`thread:${threadId}`);
    });

    socket.on(
      "thread:typing",
      (payload: { threadId?: string; isTyping?: boolean }) => {
        const threadId = payload.threadId?.trim();
        if (!threadId) return;

        const membership = db
          .prepare(
            `SELECT mt.id
             FROM message_threads mt
             JOIN message_thread_participants mtp ON mtp.thread_id = mt.id
             WHERE mt.id = ?
               AND mtp.user_id = ?
               AND (
                 (? IS NOT NULL AND mt.school_id = ?)
                 OR (? IS NULL AND mt.individual_account_id IS NULL)
               )
             LIMIT 1`,
          )
          .get(
            threadId,
            user.id,
            user.school_id,
            user.school_id,
            user.school_id,
          ) as { id: string } | undefined;

        if (!membership) {
          return;
        }

        const typingPayload: SocketThreadTypingEvent = {
          thread_id: threadId,
          user_id: user.id,
          user_name: user.name,
          is_typing: Boolean(payload.isTyping),
        };

        socket.to(`thread:${threadId}`).emit("thread.typing", typingPayload);
      },
    );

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

  const payload: SocketNotificationCreatedEvent = {
    id,
    ...notification,
    type,
    read: false,
    created_at: new Date().toISOString(),
  };

  try {
    db.prepare(
      "INSERT INTO notifications (id, user_id, title, message, type, school_id) VALUES (?, ?, ?, ?, ?, ?)",
    ).run(id, userId, notification.title, notification.message, type, schoolId);
  } catch (error) {
    console.warn("[socket.notifyUser] persistence skipped:", error);
  }

  if (io) {
    io.to(`user:${userId}`).emit("notification", payload);
    io.to(`user:${userId}`).emit("notification.created", payload);
  }
}

/** Broadcast a notification to an entire school (persists with user_id = NULL for "all") */
export function notifySchool(
  schoolId: string,
  notification: { title: string; message: string; type?: string },
) {
  const id = uuidv4();
  const type = notification.type || "info";

  const payload: SocketNotificationCreatedEvent = {
    id,
    ...notification,
    type,
    read: false,
    created_at: new Date().toISOString(),
  };

  try {
    db.prepare(
      "INSERT INTO notifications (id, user_id, title, message, type, school_id) VALUES (?, NULL, ?, ?, ?, ?)",
    ).run(id, notification.title, notification.message, type, schoolId);
  } catch (error) {
    console.warn("[socket.notifySchool] persistence skipped:", error);
  }

  if (io) {
    io.to(`school:${schoolId}`).emit("notification", payload);
    io.to(`school:${schoolId}`).emit("notification.created", payload);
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

/** Emit a named event to a school room without persisting to DB */
export function emitToSchool(
  schoolId: string,
  event: string,
  payload: Record<string, string | number | boolean | null>,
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

export function emitMessageCreated(
  receiverId: string,
  payload: SocketMessageCreatedEvent,
) {
  if (io) {
    io.to(`user:${receiverId}`).emit("message.created", payload);
    io.to(`user:${receiverId}`).emit("message:new", {
      id: payload.message.id,
      sender_id: payload.message.sender_id,
      subject: payload.message.subject ?? "",
      content: payload.message.content,
      created_at: payload.message.created_at,
    });
  }
}

export function emitMessageRead(
  receiverId: string,
  payload: SocketMessageReadEvent,
) {
  if (io) {
    io.to(`user:${receiverId}`).emit("message.read", payload);
  }
}

export function emitThreadTyping(
  receiverId: string,
  payload: SocketThreadTypingEvent,
) {
  if (io) {
    io.to(`user:${receiverId}`).emit("thread.typing", payload);
  }
}

export function emitCallInvited(
  receiverId: string,
  payload: SocketCallInvitedEvent,
) {
  if (io) {
    io.to(`user:${receiverId}`).emit("call.invited", payload);
  }
}

export function emitCallEnded(
  threadId: string,
  payload: SocketCallEndedEvent,
) {
  if (io) {
    io.to(`thread:${threadId}`).emit("call.ended", payload);
    io.emit(`thread:${threadId}:call.ended`, payload);
  }
}

export function emitProviderActivityUpdated(
  payload: SocketProviderActivityUpdatedEvent,
) {
  if (io) {
    io.to("role:provider").emit("provider.activity.updated", payload);
  }
}

export function emitAnnouncementUpdated(
  schoolId: string,
  payload: SocketAnnouncementUpdatedEvent,
) {
  if (io) {
    io.to(`school:${schoolId}`).emit("announcement.updated", payload);
  }
}

export function emitMedicalRecordUpdated(
  schoolId: string,
  payload: SocketMedicalRecordUpdatedEvent,
) {
  if (io) {
    io.to(`school:${schoolId}`).emit("medical.record.updated", payload);
    io.to("role:provider").emit("medical.record.updated", payload);
  }
}

export function emitTransportLocationUpdated(
  schoolId: string,
  payload: SocketTransportLocationUpdatedEvent,
) {
  if (io) {
    io.to(`school:${schoolId}`).emit("transport.location.updated", payload);
    io.to("role:provider").emit("transport.location.updated", payload);
  }
}

export function emitBroadcastProgress(
  schoolId: string,
  payload: SocketBroadcastProgressEvent,
) {
  if (io) {
    io.to("role:provider").emit("broadcast.progress", payload);
    if (schoolId && schoolId !== "platform") {
      io.to(`school:${schoolId}`).emit("broadcast.progress", payload);
    }
  }
}
