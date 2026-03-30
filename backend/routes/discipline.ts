import { Router, Response, NextFunction } from 'express';
import db from '../db';
import { catchAsync, AppError } from '../utils/error-handler';
import { AuthRequest, protect, restrictTo } from '../middleware/auth';
import type { CountRow } from '../types/db-rows';
import { validate } from '../middleware/validate';
import { disciplineSchema } from '../validations';
import { v4 as uuidv4 } from 'uuid';

const COLS = 'id, student_id, incident_type, category, title, description, action_taken, reported_by, date, parent_notified, status, school_id, created_at, updated_at';

const router = Router();
router.use(protect);

// GET all discipline records
router.get('/', catchAsync(async (req: AuthRequest, res: Response) => {
  const student_id = typeof req.query.student_id === 'string' ? req.query.student_id : undefined;
  const category = typeof req.query.category === 'string' ? req.query.category : undefined;
  const status = typeof req.query.status === 'string' ? req.query.status : undefined;
  let query = `SELECT ${COLS} FROM discipline_records WHERE school_id = ?`;
  const params: (string | number)[] = [req.user.school_id];
  if (student_id) { query += ' AND student_id = ?'; params.push(student_id); }
  if (category) { query += ' AND category = ?'; params.push(category); }
  if (status) { query += ' AND status = ?'; params.push(status); }
  query += ' ORDER BY date DESC';
  const data = db.prepare(query).all(...params);
  res.json({ status: 'success', results: data.length, data });
}));

// GET single record
router.get('/:id', catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
  const data = db.prepare(`SELECT ${COLS} FROM discipline_records WHERE id = ? AND school_id = ?`).get(req.params.id, req.user.school_id);
  if (!data) return next(new AppError('Discipline record not found', 404));
  res.json({ status: 'success', data });
}));

// POST create record
router.post('/', restrictTo('admin'), validate(disciplineSchema), catchAsync(async (req: AuthRequest, res: Response) => {
  const { student_id, incident_type, category, title, description, action_taken, reported_by, date, parent_notified } = req.body;
  const id = uuidv4();
  db.prepare(`INSERT INTO discipline_records (id, student_id, incident_type, category, title, description, action_taken, reported_by, date, parent_notified, school_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, student_id, incident_type || 'behavioral', category || 'minor', title, description || null, action_taken || null, reported_by || req.user.id, date || new Date().toISOString().split('T')[0], parent_notified ? 1 : 0, req.user.school_id);
  const data = db.prepare(`SELECT ${COLS} FROM discipline_records WHERE id = ? AND school_id = ?`).get(id, req.user.school_id);
  res.status(201).json({ status: 'success', data });
}));

// PUT update record
router.put('/:id', restrictTo('admin'), validate(disciplineSchema), catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
  const existing = db.prepare('SELECT id FROM discipline_records WHERE id = ? AND school_id = ?').get(req.params.id, req.user.school_id);
  if (!existing) return next(new AppError('Discipline record not found', 404));
  const { incident_type, category, title, description, action_taken, parent_notified, status } = req.body;
  db.prepare(`UPDATE discipline_records SET incident_type=?, category=?, title=?, description=?, action_taken=?, parent_notified=?, status=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`)
    .run(incident_type || 'behavioral', category || 'minor', title, description || null, action_taken || null, parent_notified ? 1 : 0, status || 'open', req.params.id, req.user.school_id);
  const data = db.prepare(`SELECT ${COLS} FROM discipline_records WHERE id = ? AND school_id = ?`).get(req.params.id, req.user.school_id);
  res.json({ status: 'success', data });
}));

// DELETE record
router.delete('/:id', restrictTo('admin'), catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
  const existing = db.prepare('SELECT id FROM discipline_records WHERE id = ? AND school_id = ?').get(req.params.id, req.user.school_id);
  if (!existing) return next(new AppError('Discipline record not found', 404));
  db.prepare('DELETE FROM discipline_records WHERE id = ? AND school_id = ?').run(req.params.id, req.user.school_id);
  res.json({ status: 'success', message: 'Discipline record deleted' });
}));

// GET stats
router.get('/stats/summary', catchAsync(async (req: AuthRequest, res: Response) => {
  const total = db.prepare('SELECT COUNT(*) as count FROM discipline_records WHERE school_id = ?').get(req.user.school_id) as CountRow;
  const open = db.prepare("SELECT COUNT(*) as count FROM discipline_records WHERE school_id = ? AND status = 'open'").get(req.user.school_id) as CountRow;
  const thisMonth = db.prepare("SELECT COUNT(*) as count FROM discipline_records WHERE school_id = ? AND date >= date('now', 'start of month')").get(req.user.school_id) as CountRow;
  const byCategory = db.prepare('SELECT category, COUNT(*) as count FROM discipline_records WHERE school_id = ? GROUP BY category').all(req.user.school_id);
  res.json({ status: 'success', data: { total: total.count, open: open.count, this_month: thisMonth.count, by_category: byCategory } });
}));

export default router;
