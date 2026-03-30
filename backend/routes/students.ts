import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import { qAll, qGet, qRun } from "../db-query";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import { emitToSchool } from "../socket";
import type { CountRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import { dispatchWebhook } from "../utils/webhook-delivery";
import { studentSchema } from "../validations";

const COLS =
  "id, name, email, grade, status, parent_name, parent_email, parent_phone, date_of_birth, address, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

/**
 * @openapi
 * /students:
 *   get:
 *     tags: [Students]
 *     summary: List students (paginated, filterable)
 *     parameters:
 *       - in: query
 *         name: page
 *         schema: { type: integer, default: 1 }
 *       - in: query
 *         name: limit
 *         schema: { type: integer, default: 25, maximum: 100 }
 *       - in: query
 *         name: grade
 *         schema: { type: string }
 *         description: Filter by grade level
 *       - in: query
 *         name: status
 *         schema: { type: string, enum: [active, inactive, graduated, transferred] }
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *         description: Search by name or email
 *     responses:
 *       200:
 *         description: Paginated list of students
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status: { type: string, example: success }
 *                 data:
 *                   type: array
 *                   items:
 *                     $ref: '#/components/schemas/Student'
 *                 pagination:
 *                   $ref: '#/components/schemas/PaginationMeta'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *   post:
 *     tags: [Students]
 *     summary: Create a new student (admin only)
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name: { type: string, example: Alice Smith }
 *               email: { type: string, format: email }
 *               grade: { type: string, example: '10' }
 *               status: { type: string, enum: [active, inactive, graduated, transferred], default: active }
 *               parent_name: { type: string }
 *               parent_email: { type: string, format: email }
 *               parent_phone: { type: string }
 *               date_of_birth: { type: string, format: date }
 *               address: { type: string }
 *     responses:
 *       201:
 *         description: Student created
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status: { type: string, example: success }
 *                 data:
 *                   $ref: '#/components/schemas/Student'
 *       400:
 *         $ref: '#/components/responses/BadRequest'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 */
router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const grade =
      typeof req.query.grade === "string" ? req.query.grade : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;
    const page = Math.max(1, Number(req.query.page) || 1);
    const limit = Math.min(Math.max(1, Number(req.query.limit) || 25), 100);
    const offset = (page - 1) * limit;

    let whereClause = "WHERE school_id = ?";
    const params: (string | number)[] = [req.user.school_id];
    if (grade) {
      whereClause += " AND grade = ?";
      params.push(grade);
    }
    if (status) {
      whereClause += " AND status = ?";
      params.push(status);
    }
    if (search) {
      whereClause += " AND (name LIKE ? OR email LIKE ?)";
      params.push(`%${search}%`, `%${search}%`);
    }

    const countRow = await qGet<CountRow>(
      `SELECT COUNT(*) as count FROM students ${whereClause}`,
      params,
    );
    const total = Number(countRow?.count || 0);
    const data = await qAll(
      `SELECT ${COLS} FROM students ${whereClause} ORDER BY created_at DESC LIMIT ? OFFSET ?`,
      [...params, limit, offset],
    );

    res.json({
      status: "success",
      data,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    });
  }),
);

/**
 * @openapi
 * /students/{id}:
 *   get:
 *     tags: [Students]
 *     summary: Get a single student by ID
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Student record
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status: { type: string, example: success }
 *                 data:
 *                   $ref: '#/components/schemas/Student'
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 *   put:
 *     tags: [Students]
 *     summary: Update a student record (admin only)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [name]
 *             properties:
 *               name: { type: string }
 *               email: { type: string, format: email }
 *               grade: { type: string }
 *               status: { type: string, enum: [active, inactive, graduated, transferred] }
 *               parent_name: { type: string }
 *               parent_email: { type: string, format: email }
 *               parent_phone: { type: string }
 *               date_of_birth: { type: string, format: date }
 *               address: { type: string }
 *     responses:
 *       200:
 *         description: Updated student
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 *   delete:
 *     tags: [Students]
 *     summary: Delete a student record (admin only)
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string, format: uuid }
 *     responses:
 *       200:
 *         description: Student deleted
 *       401:
 *         $ref: '#/components/responses/Unauthorized'
 *       403:
 *         $ref: '#/components/responses/Forbidden'
 *       404:
 *         $ref: '#/components/responses/NotFound'
 */
router.get(
  "/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = await qGet(
      `SELECT ${COLS} FROM students WHERE id = ? AND school_id = ?`,
      [req.params.id, req.user.school_id],
    );
    if (!data) return next(new AppError("Student not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/",
  restrictTo("admin"),
  validate(studentSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      name,
      email,
      grade,
      status,
      parent_name,
      parent_email,
      parent_phone,
      date_of_birth,
      address,
    } = req.body;
    const id = uuidv4();
    await qRun(
      "INSERT INTO students (id, name, email, grade, status, parent_name, parent_email, parent_phone, date_of_birth, address, school_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [
        id,
        name,
        email || null,
        grade || null,
        status || "active",
        parent_name || null,
        parent_email || null,
        parent_phone || null,
        date_of_birth || null,
        address || null,
        req.user.school_id,
      ],
    );
    await qRun(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        uuidv4(),
        req.user.id,
        "CREATE",
        "STUDENT",
        id,
        `Created student: ${name}`,
        req.user.school_id,
      ],
    );
    const student = await qGet(
      `SELECT ${COLS} FROM students WHERE id = ? AND school_id = ?`,
      [id, req.user.school_id],
    );
    emitToSchool(req.user.school_id, "student:created", {
      id,
      name,
      action: "created",
    });
    dispatchWebhook(req.user.school_id, "student.created", {
      id,
      name,
      email: email ?? null,
      grade: grade ?? null,
      status: status ?? "active",
    }).catch(() => undefined);
    res.status(201).json({ status: "success", data: student });
  }),
);

router.put(
  "/:id",
  restrictTo("admin"),
  validate(studentSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = await qGet(
      "SELECT id FROM students WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    if (!existing) return next(new AppError("Student not found", 404));
    const {
      name,
      email,
      grade,
      status,
      parent_name,
      parent_email,
      parent_phone,
      date_of_birth,
      address,
    } = req.body;
    await qRun(
      "UPDATE students SET name = ?, email = ?, grade = ?, status = ?, parent_name = ?, parent_email = ?, parent_phone = ?, date_of_birth = ?, address = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ? AND school_id = ?",
      [
        name,
        email || null,
        grade || null,
        status || "active",
        parent_name || null,
        parent_email || null,
        parent_phone || null,
        date_of_birth || null,
        address || null,
        req.params.id,
        req.user.school_id,
      ],
    );
    await qRun(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        uuidv4(),
        req.user.id,
        "UPDATE",
        "STUDENT",
        req.params.id,
        `Updated student: ${req.params.id}`,
        req.user.school_id,
      ],
    );
    const data = await qGet(
      `SELECT ${COLS} FROM students WHERE id = ? AND school_id = ?`,
      [req.params.id, req.user.school_id],
    );
    emitToSchool(req.user.school_id, "student:updated", {
      id: req.params.id,
      action: "updated",
    });
    dispatchWebhook(req.user.school_id, "student.updated", {
      id: req.params.id,
      name,
      email: email ?? null,
      grade: grade ?? null,
      status: status ?? "active",
    }).catch(() => undefined);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/:id",
  restrictTo("admin"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = await qGet(
      "SELECT id FROM students WHERE id = ? AND school_id = ?",
      [req.params.id, req.user.school_id],
    );
    if (!existing) return next(new AppError("Student not found", 404));
    await qRun("DELETE FROM students WHERE id = ? AND school_id = ?", [
      req.params.id,
      req.user.school_id,
    ]);
    await qRun(
      "INSERT INTO audit_logs (id, user_id, action, entity_type, entity_id, details, school_id) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [
        uuidv4(),
        req.user.id,
        "DELETE",
        "STUDENT",
        req.params.id,
        `Deleted student: ${req.params.id}`,
        req.user.school_id,
      ],
    );
    emitToSchool(req.user.school_id, "student:deleted", {
      id: req.params.id,
      action: "deleted",
    });
    dispatchWebhook(req.user.school_id, "student.deleted", {
      id: req.params.id,
    }).catch(() => undefined);
    res.json({ status: "success", message: "Student deleted" });
  }),
);

export default router;
