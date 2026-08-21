import type { Server as HttpServer } from "node:http";
import { createAdapter } from "@socket.io/redis-adapter";
import jwt from "jsonwebtoken";
import { Server, type Socket } from "socket.io";
import { v4 as uuidv4 } from "uuid";
import type {
  SocketAnnouncementUpdatedEvent,
  SocketBroadcastProgressEvent,
  SocketCallEndedEvent,
  SocketCallInvitedEvent,
  SocketMedicalRecordUpdatedEvent,
  SocketMessageCreatedEvent,
  SocketMessageReadEvent,
  SocketNotificationCreatedEvent,
  SocketProviderActivityUpdatedEvent,
  SocketThreadTypingEvent,
  SocketTransportLocationUpdatedEvent,
} from "../shared/platform";
import config from "./config";
import { qGet, qRun } from "./db-query";
import redisClient, { redisAvailable } from "./redis";
import { buildCorsOriginValidator } from "./utils/cors-origins";
import logger from "./utils/logger";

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

interface ThreadMembershipRow {
  id: string;
}

function runDetached(label: string, task: Promise<unknown>): void {
  task.catch((error: unknown) => {
    logger.warn(label, { error });
  });
}

function runSocketAuth(socket: Socket, next: (err?: Error) => void): void {
  authenticateSocket(socket, next).catch((error: unknown) => {
    logger.warn("socket auth middleware failed unexpectedly", { error });
    next(new Error("Invalid token"));
  });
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

async function authenticateSocket(socket: Socket, next: (err?: Error) => void): Promise<void> {
  const rawToken: unknown = socket.handshake.auth.token;
  const token = typeof rawToken === "string" ? rawToken : null;
  if (!token) {
    next(new Error("Authentication required"));
    return;
  }

  try {
    const decoded = jwt.verify(token, config.jwtSecret) as JwtPayload;
    const user = await qGet<SocketUser>(
      "SELECT id, email, role, school_id, individual_account_id, name FROM users WHERE id = ?",
      [decoded.id],
    );

    if (!user) {
      next(new Error("User not found"));
      return;
    }

    if (user.role === "individual" && !user.individual_account_id) {
      next(new Error("Individual account not found"));
      return;
    }

    (socket as AuthSocket).user = user;
    next();
  } catch (error) {
    logger.warn("socket auth rejected connection", { error });
    next(new Error("Invalid token"));
  }
}

async function findThreadMembership(
  user: SocketUser,
  threadId: string,
): Promise<ThreadMembershipRow | undefined> {
  return qGet<ThreadMembershipRow>(
    `SELECT mt.id
       FROM message_threads mt
       JOIN message_thread_participants mtp ON mtp.thread_id = mt.id
      WHERE mt.id = ?
        AND mtp.user_id = ?
        AND (
          (? IS NOT NULL AND mt.school_id = ?)
          OR (? IS NOT NULL AND mt.individual_account_id = ?)
          OR (? = 'provider' AND mt.school_id IS NULL AND mt.individual_account_id IS NULL)
        )
      LIMIT 1`,
    [
      threadId,
      user.id,
      user.school_id,
      user.school_id,
      user.individual_account_id,
      user.individual_account_id,
      user.role,
    ],
  );
}

async function handleThreadSubscribe(
  socket: Socket,
  user: SocketUser,
  payload: { threadId?: string },
): Promise<void> {
  const threadId = payload.threadId?.trim();
  if (!threadId) return;

  try {
    const membership = await findThreadMembership(user, threadId);
    if (membership) {
      socket.join(`thread:${threadId}`);
    }
  } catch (error) {
    logger.warn("socket thread subscribe membership check failed", { error });
  }
}

async function handleThreadTyping(
  socket: Socket,
  user: SocketUser,
  payload: { threadId?: string; isTyping?: boolean },
): Promise<void> {
  const threadId = payload.threadId?.trim();
  if (!threadId) return;

  try {
    const membership = await findThreadMembership(user, threadId);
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
  } catch (error) {
    logger.warn("socket thread typing membership check failed", { error });
  }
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
    pubClient.on("error", (error) => logger.warn("Socket Redis pub error", { error }));
    subClient.on("error", (error) => logger.warn("Socket Redis sub error", { error }));
    io.adapter(createAdapter(pubClient, subClient));
    logger.info("Socket.io Redis adapter active");
  } else {
    logger.info("Socket.io using in-memory adapter because Redis is unavailable");
  }

  // JWT authentication middleware for socket connections
  io.use((socket: Socket, next) => {
    runSocketAuth(socket, next);
  });

  io.on("connection", (socket: Socket) => {
    const user = (socket as AuthSocket).user;

    for (const room of getSocketRoomsForUser(user)) {
      socket.join(room);
    }

    socket.on("thread:subscribe", (payload: { threadId?: string }) => {
      runDetached(
        "socket thread subscribe handler failed unexpectedly",
        handleThreadSubscribe(socket, user, payload),
      );
    });

    socket.on("thread:unsubscribe", (payload: { threadId?: string }) => {
      const threadId = payload.threadId?.trim();
      if (!threadId) return;
      socket.leave(`thread:${threadId}`);
    });

    socket.on("thread:typing", (payload: { threadId?: string; isTyping?: boolean }) => {
      runDetached(
        "socket thread typing handler failed unexpectedly",
        handleThreadTyping(socket, user, payload),
      );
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

  runDetached(
    "socket notify user persistence skipped",
    qRun(
      "INSERT INTO notifications (id, user_id, title, message, type, school_id) VALUES (?, ?, ?, ?, ?, ?)",
      [id, userId, notification.title, notification.message, type, schoolId],
    ),
  );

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

  runDetached(
    "socket notify school persistence skipped",
    qRun(
      "INSERT INTO notifications (id, user_id, title, message, type, school_id) VALUES (?, NULL, ?, ?, ?, ?)",
      [id, notification.title, notification.message, type, schoolId],
    ),
  );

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

export function emitMessageCreated(receiverId: string, payload: SocketMessageCreatedEvent) {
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

export function emitMessageRead(receiverId: string, payload: SocketMessageReadEvent) {
  if (io) {
    io.to(`user:${receiverId}`).emit("message.read", payload);
  }
}

export function emitThreadTyping(receiverId: string, payload: SocketThreadTypingEvent) {
  if (io) {
    io.to(`user:${receiverId}`).emit("thread.typing", payload);
  }
}

export function emitCallInvited(receiverId: string, payload: SocketCallInvitedEvent) {
  if (io) {
    io.to(`user:${receiverId}`).emit("call.invited", payload);
  }
}

export function emitCallEnded(threadId: string, payload: SocketCallEndedEvent) {
  if (io) {
    io.to(`thread:${threadId}`).emit("call.ended", payload);
    io.emit(`thread:${threadId}:call.ended`, payload);
  }
}

export function emitProviderActivityUpdated(payload: SocketProviderActivityUpdatedEvent) {
  if (io) {
    io.to("role:provider").emit("provider.activity.updated", payload);
  }
}

export function emitAnnouncementUpdated(schoolId: string, payload: SocketAnnouncementUpdatedEvent) {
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

export function emitBroadcastProgress(schoolId: string, payload: SocketBroadcastProgressEvent) {
  if (io) {
    io.to("role:provider").emit("broadcast.progress", payload);
    if (schoolId && schoolId !== "platform") {
      io.to(`school:${schoolId}`).emit("broadcast.progress", payload);
    }
  }
}
