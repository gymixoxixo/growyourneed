import { NextFunction, Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import db from "../db";
import { AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import type {
  CountRow,
  LibraryBookRow,
  LibraryTransactionRow,
} from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import { libraryBookSchema, libraryIssueSchema } from "../validations";

const BOOK_COLS =
  "id, title, author, isbn, category, publisher, year_published, total_copies, available_copies, location, status, school_id, created_at, updated_at";
const TXN_COLS =
  "id, book_id, borrower_id, borrower_type, issue_date, due_date, return_date, fine_amount, status, school_id, created_at, updated_at";

const router = Router();
router.use(protect);

// ── Books CRUD ──
router.get(
  "/books",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const category =
      typeof req.query.category === "string" ? req.query.category : undefined;
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const search =
      typeof req.query.search === "string" ? req.query.search : undefined;
    let query = `SELECT ${BOOK_COLS} FROM library_books WHERE school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (category) {
      query += " AND category = ?";
      params.push(category);
    }
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    if (search) {
      query += " AND (title LIKE ? OR author LIKE ? OR isbn LIKE ?)";
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }
    query += " ORDER BY title ASC";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

router.get(
  "/books/:id",
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const data = db
      .prepare(
        `SELECT ${BOOK_COLS} FROM library_books WHERE id = ? AND school_id = ?`,
      )
      .get(req.params.id, req.user.school_id);
    if (!data) return next(new AppError("Book not found", 404));
    res.json({ status: "success", data });
  }),
);

router.post(
  "/books",
  restrictTo("admin", "teacher"),
  validate(libraryBookSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const {
      title,
      author,
      isbn,
      category,
      publisher,
      year_published,
      total_copies,
      location,
    } = req.body;
    const id = uuidv4();
    db.prepare(
      `INSERT INTO library_books (id, title, author, isbn, category, publisher, year_published, total_copies, available_copies, location, school_id) VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      title,
      author,
      isbn || null,
      category || "general",
      publisher || null,
      year_published || null,
      total_copies || 1,
      total_copies || 1,
      location || null,
      req.user.school_id,
    );
    const book = db
      .prepare(`SELECT ${BOOK_COLS} FROM library_books WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id);
    res.status(201).json({ status: "success", data: book });
  }),
);

router.put(
  "/books/:id",
  restrictTo("admin", "teacher"),
  validate(libraryBookSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare(
        "SELECT id, available_copies FROM library_books WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.school_id) as
      | Pick<LibraryBookRow, "id" | "available_copies">
      | undefined;
    if (!existing) return next(new AppError("Book not found", 404));
    const {
      title,
      author,
      isbn,
      category,
      publisher,
      year_published,
      total_copies,
      available_copies,
      location,
      status,
    } = req.body;
    db.prepare(
      `UPDATE library_books SET title=?, author=?, isbn=?, category=?, publisher=?, year_published=?, total_copies=?, available_copies=?, location=?, status=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?`,
    ).run(
      title,
      author,
      isbn || null,
      category || "general",
      publisher || null,
      year_published || null,
      total_copies || 1,
      available_copies ?? existing.available_copies,
      location || null,
      status || "available",
      req.params.id,
      req.user.school_id,
    );
    const data = db
      .prepare(`SELECT ${BOOK_COLS} FROM library_books WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/books/:id",
  restrictTo("admin", "teacher"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const existing = db
      .prepare("SELECT id FROM library_books WHERE id = ? AND school_id = ?")
      .get(req.params.id, req.user.school_id);
    if (!existing) return next(new AppError("Book not found", 404));
    db.prepare("DELETE FROM library_books WHERE id = ? AND school_id = ?").run(
      req.params.id,
      req.user.school_id,
    );
    res.json({ status: "success", message: "Book deleted" });
  }),
);

// ── Transactions (Issue / Return) ──
router.get(
  "/transactions",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const status =
      typeof req.query.status === "string" ? req.query.status : undefined;
    const borrower_id =
      typeof req.query.borrower_id === "string"
        ? req.query.borrower_id
        : undefined;
    let query = `SELECT t.id, t.book_id, t.borrower_id, t.borrower_type, t.issue_date, t.due_date, t.return_date, t.fine_amount, t.status, t.school_id, t.created_at, t.updated_at, b.title as book_title, b.author as book_author FROM library_transactions t LEFT JOIN library_books b ON t.book_id = b.id WHERE t.school_id = ?`;
    const params: (string | number)[] = [req.user.school_id];
    if (status) {
      query += " AND t.status = ?";
      params.push(status);
    }
    if (borrower_id) {
      query += " AND t.borrower_id = ?";
      params.push(borrower_id);
    }
    query += " ORDER BY t.issue_date DESC";
    const data = db.prepare(query).all(...params);
    res.json({ status: "success", results: data.length, data });
  }),
);

router.post(
  "/transactions/issue",
  restrictTo("admin", "teacher"),
  validate(libraryIssueSchema),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const { book_id, borrower_id, borrower_type, due_date } = req.body;
    const book = db
      .prepare(
        "SELECT id, available_copies FROM library_books WHERE id = ? AND school_id = ?",
      )
      .get(book_id, req.user.school_id) as
      | Pick<LibraryBookRow, "id" | "available_copies">
      | undefined;
    if (!book) return next(new AppError("Book not found", 404));
    if (book.available_copies <= 0)
      return next(new AppError("No copies available", 400));
    const id = uuidv4();
    const issueDate = new Date().toISOString().split("T")[0];
    const dueDate =
      due_date ||
      new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0];
    db.prepare(
      `INSERT INTO library_transactions (id, book_id, borrower_id, borrower_type, issue_date, due_date, status, school_id) VALUES (?,?,?,?,?,?,?,?)`,
    ).run(
      id,
      book_id,
      borrower_id,
      borrower_type || "student",
      issueDate,
      dueDate,
      "issued",
      req.user.school_id,
    );
    db.prepare(
      "UPDATE library_books SET available_copies = available_copies - 1 WHERE id = ? AND school_id = ?",
    ).run(book_id, req.user.school_id);
    const data = db
      .prepare(`SELECT ${TXN_COLS} FROM library_transactions WHERE id = ? AND school_id = ?`)
      .get(id, req.user.school_id) as LibraryTransactionRow | undefined;
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/transactions/:id/return",
  restrictTo("admin", "teacher"),
  catchAsync(async (req: AuthRequest, res: Response, next: NextFunction) => {
    const txn = db
      .prepare(
        "SELECT id, book_id, due_date, status FROM library_transactions WHERE id = ? AND school_id = ?",
      )
      .get(req.params.id, req.user.school_id) as
      | Pick<LibraryTransactionRow, "id" | "book_id" | "due_date" | "status">
      | undefined;
    if (!txn) return next(new AppError("Transaction not found", 404));
    if (txn.status === "returned")
      return next(new AppError("Book already returned", 400));
    const returnDate = new Date().toISOString().split("T")[0];
    const dueDate = new Date(txn.due_date);
    const today = new Date(returnDate);
    let fine = 0;
    if (today > dueDate) {
      const daysLate = Math.ceil(
        (today.getTime() - dueDate.getTime()) / 86400000,
      );
      fine = daysLate * 1; // $1 per day late
    }
    db.prepare(
      "UPDATE library_transactions SET return_date=?, fine_amount=?, status=?, updated_at=CURRENT_TIMESTAMP WHERE id=? AND school_id=?",
    ).run(returnDate, fine, "returned", req.params.id, req.user.school_id);
    db.prepare(
      "UPDATE library_books SET available_copies = available_copies + 1 WHERE id = ? AND school_id = ?",
    ).run(txn.book_id, req.user.school_id);
    const data = db
      .prepare(`SELECT ${TXN_COLS} FROM library_transactions WHERE id = ? AND school_id = ?`)
      .get(req.params.id, req.user.school_id) as LibraryTransactionRow | undefined;
    res.json({ status: "success", data });
  }),
);

// ── Stats ──
router.get(
  "/stats",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const totalBooks = db
      .prepare(
        "SELECT COUNT(*) as count FROM library_books WHERE school_id = ?",
      )
      .get(req.user.school_id) as CountRow;
    const issuedBooks = db
      .prepare(
        "SELECT COUNT(*) as count FROM library_transactions WHERE school_id = ? AND status = 'issued'",
      )
      .get(req.user.school_id) as CountRow;
    const overdueBooks = db
      .prepare(
        "SELECT COUNT(*) as count FROM library_transactions WHERE school_id = ? AND status = 'issued' AND due_date < date('now')",
      )
      .get(req.user.school_id) as CountRow;
    const totalMembers = db
      .prepare(
        "SELECT COUNT(DISTINCT borrower_id) as count FROM library_transactions WHERE school_id = ?",
      )
      .get(req.user.school_id) as CountRow;
    res.json({
      status: "success",
      data: {
        total_books: totalBooks.count,
        issued_books: issuedBooks.count,
        overdue_books: overdueBooks.count,
        total_members: totalMembers.count,
      },
    });
  }),
);

export default router;
