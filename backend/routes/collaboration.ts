import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { collaborationSchema } from "../validations";

interface CollaborationRoomRow {
  id: string;
  name: string;
  description: string | null;
  owner_id: string;
  status: string;
  max_participants: number;
  participant_ids: string;
  school_id: string;
  created_at: string;
  updated_at: string;
}

const COLS =
  "id, name, description, owner_id, status, max_participants, participant_ids, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    let query = `SELECT ${COLS} FROM collaboration_rooms WHERE school_id = ?`;
    const params: string[] = [req.user.school_id];
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    query += " ORDER BY created_at DESC";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${COLS} FROM collaboration_rooms WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Collaboration room not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(collaborationSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { name, description, max_participants, participant_ids } = req.body;
    const id = uuidv4();
    const ids = participant_ids ? JSON.stringify(participant_ids) : "[]";
    db.prepare(
      "INSERT INTO collaboration_rooms (id, name, description, owner_id, max_participants, participant_ids, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      name,
      description || null,
      req.user.id,
      max_participants || 10,
      ids,
      req.user.school_id,
    );
    const room = db
      .prepare(
        `SELECT ${COLS} FROM collaboration_rooms WHERE id = ? AND school_id = ?`,
      )
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: room });
  }),
);

router.put(
  "/:id",
  validate(collaborationSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        "SELECT id, participant_ids FROM collaboration_rooms WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.school_id) as
      | Pick<CollaborationRoomRow, "id" | "participant_ids">
      | undefined;
    if (!existing)
      return next(new AppError("Collaboration room not found", 404));
    const { name, description, max_participants, participant_ids } = req.body;
    const ids = participant_ids
      ? JSON.stringify(participant_ids)
      : existing.participant_ids;
    db.prepare(
      "UPDATE collaboration_rooms SET name = ?, description = ?, max_participants = ?, participant_ids = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(
      name,
      description || null,
      max_participants || 10,
      ids,
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(
        `SELECT ${COLS} FROM collaboration_rooms WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/join",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const room = db
      .prepare(
        "SELECT id, participant_ids, max_participants FROM collaboration_rooms WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.school_id) as
      | Pick<
          CollaborationRoomRow,
          "id" | "participant_ids" | "max_participants"
        >
      | undefined;
    if (!room) return next(new AppError("Collaboration room not found", 404));
    const participants: string[] = JSON.parse(room.participant_ids || "[]");
    if (participants.includes(req.user.id))
      return next(new AppError("Already a participant", 400));
    if (participants.length >= room.max_participants)
      return next(new AppError("Room is full", 400));
    participants.push(req.user.id);
    db.prepare(
      "UPDATE collaboration_rooms SET participant_ids = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(JSON.stringify(participants), req.params.id, req.user.school_id);
    const data = db
      .prepare(
        `SELECT ${COLS} FROM collaboration_rooms WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/leave",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const room = db
      .prepare(
        "SELECT id, participant_ids FROM collaboration_rooms WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.school_id) as
      | Pick<CollaborationRoomRow, "id" | "participant_ids">
      | undefined;
    if (!room) return next(new AppError("Collaboration room not found", 404));
    const participants: string[] = JSON.parse(room.participant_ids || "[]");
    const filtered = participants.filter((id: string) => id !== req.user.id);
    db.prepare(
      "UPDATE collaboration_rooms SET participant_ids = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
    ).run(JSON.stringify(filtered), req.params.id, req.user.school_id);
    const data = db
      .prepare(
        `SELECT ${COLS} FROM collaboration_rooms WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        "SELECT id FROM collaboration_rooms WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.school_id);
    if (!existing)
      return next(new AppError("Collaboration room not found", 404));
    db.prepare(
      "DELETE FROM collaboration_rooms WHERE id = ? AND school_id = ?",
    ).run(req.params.id, req.user.school_id);
    res.json({ status: "success", message: "Collaboration room deleted" });
  }),
);

export default router;
