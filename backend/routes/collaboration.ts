import { Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { z } from "zod";
import type {
  AdminCollaborationDeleteResult,
  AdminCollaborationRoom,
} from "../../shared/admin-collaboration";
import { parseAdminCollaborationParticipantIds } from "../../shared/admin-collaboration";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  collaborationCreateSchema,
  collaborationIdSchema,
  collaborationListSchema,
  collaborationUpdateSchema,
} from "../validations";

const COLLABORATION_COLUMNS =
  "id, name, description, owner_id, status, max_participants, participant_ids, school_id, created_at, updated_at";

type CollaborationListQuery = NonNullable<
  z.infer<typeof collaborationListSchema>["query"]
>;
type CollaborationCreateBody = z.infer<typeof collaborationCreateSchema>["body"];
type CollaborationUpdateBody = z.infer<typeof collaborationUpdateSchema>["body"];

type CollaborationRoomRow = Omit<AdminCollaborationRoom, "participant_count">;

interface CountRow {
  count: number;
}

function requireSchoolId(req: AuthRequest): string {
  if (!req.user.school_id) {
    throw new AppError("School-scoped admin access required", 403);
  }
  return req.user.school_id;
}

function parseCollaborationList(req: AuthRequest): CollaborationListQuery {
  return (
    collaborationListSchema.parse({
      params: req.params,
      query: req.query,
      body: req.body,
    }).query ?? {}
  );
}

function parseCollaborationCreate(req: AuthRequest): CollaborationCreateBody {
  return collaborationCreateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseCollaborationUpdate(req: AuthRequest): CollaborationUpdateBody {
  return collaborationUpdateSchema.parse({
    params: req.params,
    query: req.query,
    body: req.body,
  }).body;
}

function parseParticipantIds(participantIds: string): string[] {
  const parsed = parseAdminCollaborationParticipantIds(participantIds);
  if (!parsed) {
    throw new AppError("Collaboration participant data is invalid", 500);
  }
  return parsed;
}

function uniqueParticipantIds(participantIds: string[] | undefined): string[] {
  return Array.from(new Set(participantIds ?? []));
}

function normalizeOptionalText(value: string | undefined): string | null {
  if (value === undefined) return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function mapRoom(row: CollaborationRoomRow): AdminCollaborationRoom {
  return {
    ...row,
    participant_count: parseParticipantIds(row.participant_ids).length,
  };
}

function getRoomById(
  id: string,
  schoolId: string,
): AdminCollaborationRoom | undefined {
  const row = db
    .prepare(
      `SELECT ${COLLABORATION_COLUMNS}
       FROM collaboration_rooms
       WHERE id = ? AND school_id = ?`,
    )
    .get(id, schoolId) as CollaborationRoomRow | undefined;
  return row ? mapRoom(row) : undefined;
}

function assertParticipantsBelongToSchool(
  participantIds: string[],
  schoolId: string,
) {
  if (participantIds.length === 0) return;
  const placeholders = participantIds.map(() => "?").join(", ");
  const row = db
    .prepare(
      `SELECT COUNT(*) as count
       FROM users
       WHERE school_id = ? AND id IN (${placeholders})`,
    )
    .get(schoolId, ...participantIds) as CountRow;
  if (row.count !== participantIds.length) {
    throw new AppError("One or more participants were not found", 404);
  }
}

function assertRoomCapacity(participantCount: number, maxParticipants: number) {
  if (participantCount > maxParticipants) {
    throw new AppError("Participant count exceeds room capacity", 400);
  }
}

function deleteResult(id: string): AdminCollaborationDeleteResult {
  return { id };
}

const router = Router();
router.use(protect);
router.use(restrictTo("admin"));

router.get(
  "/",
  validate(collaborationListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const filters = parseCollaborationList(req);
    let query = `SELECT ${COLLABORATION_COLUMNS} FROM collaboration_rooms WHERE school_id = ?`;
    const params: string[] = [schoolId];

    if (filters.status) {
      query += " AND status = ?";
      params.push(filters.status);
    }

    query += " ORDER BY created_at DESC";
    const data = (db.prepare(query).all(...params) as CollaborationRoomRow[]).map(
      mapRoom,
    );
    res.json({ status: "success", data });
  }),
);

router.get(
  "/:id",
  validate(collaborationIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = getRoomById(req.params.id, schoolId);
    if (!data) throw new AppError("Collaboration room not found", 404);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  validate(collaborationCreateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const body = parseCollaborationCreate(req);
    const participantIds = uniqueParticipantIds(body.participant_ids);
    const maxParticipants = body.max_participants ?? 10;

    assertParticipantsBelongToSchool(participantIds, schoolId);
    assertRoomCapacity(participantIds.length, maxParticipants);

    const id = uuidv4();
    db.prepare(
      `INSERT INTO collaboration_rooms (
         id, name, description, owner_id, max_participants, participant_ids,
         school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      id,
      body.name,
      normalizeOptionalText(body.description),
      req.user.id,
      maxParticipants,
      JSON.stringify(participantIds),
      schoolId,
    );

    const data = getRoomById(id, schoolId);
    if (!data) {
      throw new AppError("Created collaboration room could not be loaded", 500);
    }
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/:id",
  validate(collaborationUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getRoomById(req.params.id, schoolId);
    if (!existing) throw new AppError("Collaboration room not found", 404);

    const body = parseCollaborationUpdate(req);
    const participantIds =
      body.participant_ids !== undefined
        ? uniqueParticipantIds(body.participant_ids)
        : parseParticipantIds(existing.participant_ids);
    const maxParticipants = body.max_participants ?? existing.max_participants;

    assertParticipantsBelongToSchool(participantIds, schoolId);
    assertRoomCapacity(participantIds.length, maxParticipants);

    db.prepare(
      `UPDATE collaboration_rooms
       SET name = ?,
           description = ?,
           max_participants = ?,
           participant_ids = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(
      body.name ?? existing.name,
      body.description !== undefined
        ? normalizeOptionalText(body.description)
        : existing.description,
      maxParticipants,
      JSON.stringify(participantIds),
      req.params.id,
      schoolId,
    );

    const data = getRoomById(req.params.id, schoolId);
    if (!data) {
      throw new AppError("Updated collaboration room could not be loaded", 500);
    }
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/join",
  validate(collaborationIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const room = getRoomById(req.params.id, schoolId);
    if (!room) throw new AppError("Collaboration room not found", 404);

    const participants = parseParticipantIds(room.participant_ids);
    if (participants.includes(req.user.id)) {
      throw new AppError("Already a participant", 400);
    }
    if (participants.length >= room.max_participants) {
      throw new AppError("Room is full", 400);
    }

    participants.push(req.user.id);
    db.prepare(
      `UPDATE collaboration_rooms
       SET participant_ids = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(JSON.stringify(participants), req.params.id, schoolId);

    const data = getRoomById(req.params.id, schoolId);
    if (!data) {
      throw new AppError("Joined collaboration room could not be loaded", 500);
    }
    res.json({ status: "success", data });
  }),
);

router.patch(
  "/:id/leave",
  validate(collaborationIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const room = getRoomById(req.params.id, schoolId);
    if (!room) throw new AppError("Collaboration room not found", 404);

    const participants = parseParticipantIds(room.participant_ids).filter(
      (participantId) => participantId !== req.user.id,
    );
    db.prepare(
      `UPDATE collaboration_rooms
       SET participant_ids = ?, updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
    ).run(JSON.stringify(participants), req.params.id, schoolId);

    const data = getRoomById(req.params.id, schoolId);
    if (!data) {
      throw new AppError("Left collaboration room could not be loaded", 500);
    }
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  validate(collaborationIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = getRoomById(req.params.id, schoolId);
    if (!existing) throw new AppError("Collaboration room not found", 404);

    db.prepare(
      "DELETE FROM collaboration_rooms WHERE id = ? AND school_id = ?",
    ).run(req.params.id, schoolId);
    res.json({ status: "success", data: deleteResult(req.params.id) });
  }),
);

export default router;
