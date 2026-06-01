import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { AppError, catchAsync } from "../utils/error-handler";
import { buildOwnershipWhere, getOwnershipScope } from "../utils/ownership";
import { documentSchema } from "../validations";

const COLS =
  "id, title, content, type, status, file_url, uploaded_by, chunk_count, embedded, school_id, individual_account_id, created_at, updated_at";

const router = Router();
router.use(protect);

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const type =
      typeof req.query.type === "string" ? req.query.type : undefined;
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;
    const ownership = buildOwnershipWhere(req.user);
    let query = `SELECT ${COLS} FROM documents WHERE ${ownership.clause}`;
    const params: (string | number | null)[] = [...ownership.params];
    if (type) {
      query += " AND type = ?";
      params.push(type);
    }
    if (search) {
      query += " AND title LIKE ?";
      params.push(`%${search}%`);
    }
    query += " ORDER BY created_at DESC";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const ownership = buildOwnershipWhere(req.user);
    const data = db
      .prepare(`SELECT ${COLS} FROM documents WHERE id = ? AND ${ownership.clause}`)
      .get(req.params.id, ...ownership.params);
    if (!data) return next(new AppError("Document not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin", "teacher", "individual"),
  validate(documentSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const { title, content, type, file_url } = req.body;
    const id = uuidv4();
    const scope = getOwnershipScope(req.user);
    db.prepare(
      "INSERT INTO documents (id, title, content, type, file_url, uploaded_by, school_id, individual_account_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    ).run(
      id,
      title,
      content || null,
      type || null,
      file_url || null,
      req.user.id,
      scope.schoolId,
      scope.individualAccountId,
    );
    const ownership = buildOwnershipWhere(req.user);
    const document = db
      .prepare(`SELECT ${COLS} FROM documents WHERE id = ? AND ${ownership.clause}`)
      .get(id, ...ownership.params);
    res.status(201).json({ status: "success", data: document });
  }),
);

router.put(
  "/:id",
  restrictTo("admin", "teacher", "individual"),
  validate(documentSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const ownership = buildOwnershipWhere(req.user);
    const scope = getOwnershipScope(req.user);
    const existing = db
      .prepare(`SELECT id FROM documents WHERE id = ? AND ${ownership.clause}`)
      .get(req.params.id, ...ownership.params);
    if (!existing) return next(new AppError("Document not found", 404));
    const { title, content, type, file_url } = req.body;
    db.prepare(
      "UPDATE documents SET title = ?, content = ?, type = ?, file_url = ?, school_id = ?, individual_account_id = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND " +
        ownership.clause,
    ).run(
      title,
      content || null,
      type || null,
      file_url || null,
      scope.schoolId,
      scope.individualAccountId,
      req.params.id,
      ...ownership.params,
    );
    const data = db
      .prepare(`SELECT ${COLS} FROM documents WHERE id = ? AND ${ownership.clause}`)
      .get(req.params.id, ...ownership.params);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin", "individual"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const ownership = buildOwnershipWhere(req.user);
    const existing = db
      .prepare(`SELECT id FROM documents WHERE id = ? AND ${ownership.clause}`)
      .get(req.params.id, ...ownership.params);
    if (!existing) return next(new AppError("Document not found", 404));
    db.prepare(`DELETE FROM documents WHERE id = ? AND ${ownership.clause}`).run(
      req.params.id,
      ...ownership.params,
    );
    res.json({ status: "success", message: "Document deleted" });
  }),
);

export default router;
