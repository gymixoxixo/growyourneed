import { type Response, Router } from "express";
import { v4 as uuidv4 } from "uuid";
import type {
  AdminLibraryBook,
  AdminLibraryBookCreatePayload,
  AdminLibraryBookStatus,
  AdminLibraryBookUpdatePayload,
  AdminLibraryBorrowerType,
  AdminLibraryIssuePayload,
  AdminLibraryTransaction,
} from "../../shared/admin-library";
import { knex, qAll, qGet, qRun } from "../db-query";
import { type AuthRequest, protect, restrictTo } from "../middleware/auth";
import { validate } from "../middleware/validate";
import type { LibraryTransactionRow } from "../types/db-rows";
import { AppError, catchAsync } from "../utils/error-handler";
import {
  libraryBookIdSchema,
  libraryBookListSchema,
  libraryBookSchema,
  libraryBookUpdateSchema,
  libraryIssueSchema,
  libraryStatsSchema,
  libraryTransactionListSchema,
  libraryTransactionReturnSchema,
} from "../validations";

const BOOK_COLUMNS =
  "id, title, author, isbn, category, publisher, year_published, total_copies, available_copies, location, status, school_id, created_at, updated_at";

const TRANSACTION_SELECT = `
  SELECT
    t.id,
    t.book_id,
    t.borrower_id,
    t.borrower_type,
    t.issue_date,
    t.due_date,
    t.return_date,
    t.fine_amount,
    t.status,
    t.school_id,
    t.created_at,
    t.updated_at,
    b.title as book_title,
    b.author as book_author,
    b.isbn as book_isbn,
    COALESCE(s.name, u.name) as borrower_name
  FROM library_transactions t
  LEFT JOIN library_books b ON t.book_id = b.id AND t.school_id = b.school_id
  LEFT JOIN students s
    ON t.borrower_type = 'student'
   AND t.borrower_id = s.id
   AND t.school_id = s.school_id
  LEFT JOIN users u
    ON t.borrower_type IN ('teacher', 'staff')
   AND t.borrower_id = u.id
   AND t.school_id = u.school_id
`;

interface BorrowerRow {
  name: string | null;
}

interface CountRow {
  count: number | string | null;
}

const router = Router();
router.use(protect);

function requireSchoolId(req: AuthRequest) {
  if (!req.user.school_id) {
    throw new AppError("School-scoped library access required", 403);
  }
  return req.user.school_id;
}

function normalizeOptionalText(value: string | undefined) {
  if (value === undefined) return;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function nextOptionalText(value: string | undefined, fallback: string | null) {
  const normalized = normalizeOptionalText(value);
  return normalized === undefined ? fallback : normalized;
}

function nextRequiredText(value: string | undefined, fallback: string) {
  return value === undefined ? fallback : value.trim();
}

function nextNullableRequiredText(value: string | undefined, fallback: string | null) {
  return value === undefined ? fallback : value.trim();
}

function deriveBookStatus(totalCopies: number, availableCopies: number): AdminLibraryBookStatus {
  if (availableCopies <= 0) return "unavailable";
  return availableCopies < totalCopies ? "low-stock" : "available";
}

function todayDate(): string {
  return new Date().toISOString().split("T")[0];
}

function countValue(row: CountRow | undefined): number {
  const value = Number(row?.count ?? 0);
  if (!Number.isFinite(value)) {
    throw new AppError("Library stats could not be calculated", 500);
  }
  return value;
}

async function getBook(id: string, schoolId: string): Promise<AdminLibraryBook | undefined> {
  return qGet<AdminLibraryBook>(
    `SELECT ${BOOK_COLUMNS} FROM library_books WHERE id = ? AND school_id = ?`,
    [id, schoolId],
  );
}

async function getTransaction(
  id: string,
  schoolId: string,
): Promise<AdminLibraryTransaction | undefined> {
  return qGet<AdminLibraryTransaction>(`${TRANSACTION_SELECT} WHERE t.id = ? AND t.school_id = ?`, [
    id,
    schoolId,
  ]);
}

async function ensureBorrower(
  borrowerId: string,
  borrowerType: AdminLibraryBorrowerType,
  schoolId: string,
): Promise<BorrowerRow> {
  if (borrowerType === "student") {
    const student = await qGet<BorrowerRow>(
      "SELECT name FROM students WHERE id = ? AND school_id = ?",
      [borrowerId, schoolId],
    );
    if (!student) {
      throw new AppError("Library borrower not found for this school", 404);
    }
    return student;
  }

  const user = await qGet<BorrowerRow>(
    "SELECT name FROM users WHERE id = ? AND school_id = ? AND role = ?",
    [borrowerId, schoolId, borrowerType],
  );
  if (!user) {
    throw new AppError("Library borrower not found for this school", 404);
  }
  return user;
}

function normalizeDueDate(dueDate: string | undefined) {
  if (dueDate && dueDate.trim().length > 0) return dueDate;
  return new Date(Date.now() + 14 * 86400000).toISOString().split("T")[0];
}

router.get(
  "/books",
  validate(libraryBookListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const category = typeof req.query.category === "string" ? req.query.category.trim() : "";
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";

    let query = `SELECT ${BOOK_COLUMNS} FROM library_books WHERE school_id = ?`;
    const params: string[] = [schoolId];

    if (category) {
      query += " AND category = ?";
      params.push(category);
    }
    if (status) {
      query += " AND status = ?";
      params.push(status);
    }
    if (search) {
      query += " AND (title LIKE ? OR COALESCE(author, '') LIKE ? OR COALESCE(isbn, '') LIKE ?)";
      const pattern = `%${search}%`;
      params.push(pattern, pattern, pattern);
    }

    query += " ORDER BY title ASC";
    const data = await qAll<AdminLibraryBook>(query, params);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/books/:id",
  validate(libraryBookIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const data = await getBook(req.params.id, schoolId);
    if (!data) throw new AppError("Book not found", 404);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/books",
  restrictTo("admin", "teacher"),
  validate(libraryBookSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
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
    } = req.body as AdminLibraryBookCreatePayload;

    const id = uuidv4();
    const nextTotalCopies = total_copies ?? 1;
    const nextAvailableCopies = available_copies ?? nextTotalCopies;
    if (nextAvailableCopies > nextTotalCopies) {
      throw new AppError("Available copies cannot exceed total copies", 400);
    }
    const nextStatus = status ?? deriveBookStatus(nextTotalCopies, nextAvailableCopies);

    await qRun(
      `INSERT INTO library_books (
         id, title, author, isbn, category, publisher, year_published,
         total_copies, available_copies, location, status, school_id
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        title.trim(),
        author.trim(),
        normalizeOptionalText(isbn) ?? null,
        normalizeOptionalText(category) ?? "general",
        normalizeOptionalText(publisher) ?? null,
        year_published ?? null,
        nextTotalCopies,
        nextAvailableCopies,
        normalizeOptionalText(location) ?? null,
        nextStatus,
        schoolId,
      ],
    );

    const data = await getBook(id, schoolId);
    if (!data) throw new AppError("Book could not be loaded", 500);
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/books/:id",
  restrictTo("admin", "teacher"),
  validate(libraryBookUpdateSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getBook(req.params.id, schoolId);
    if (!existing) throw new AppError("Book not found", 404);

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
    } = req.body as Omit<AdminLibraryBookUpdatePayload, "id">;

    const nextTotalCopies = total_copies ?? existing.total_copies;
    const nextAvailableCopies = available_copies ?? existing.available_copies;
    if (nextAvailableCopies > nextTotalCopies) {
      throw new AppError("Available copies cannot exceed total copies", 400);
    }
    const stockChanged = total_copies !== undefined || available_copies !== undefined;
    const nextStatus =
      status ??
      (stockChanged ? deriveBookStatus(nextTotalCopies, nextAvailableCopies) : existing.status);

    await qRun(
      `UPDATE library_books SET
         title = ?,
         author = ?,
         isbn = ?,
         category = ?,
         publisher = ?,
         year_published = ?,
         total_copies = ?,
         available_copies = ?,
         location = ?,
         status = ?,
         updated_at = CURRENT_TIMESTAMP
       WHERE id = ? AND school_id = ?`,
      [
        nextRequiredText(title, existing.title),
        nextNullableRequiredText(author, existing.author),
        nextOptionalText(isbn, existing.isbn),
        nextOptionalText(category, existing.category),
        nextOptionalText(publisher, existing.publisher),
        year_published ?? existing.year_published,
        nextTotalCopies,
        nextAvailableCopies,
        nextOptionalText(location, existing.location),
        nextStatus,
        req.params.id,
        schoolId,
      ],
    );

    const data = await getBook(req.params.id, schoolId);
    if (!data) throw new AppError("Book could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.delete(
  "/books/:id",
  restrictTo("admin", "teacher"),
  validate(libraryBookIdSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const existing = await getBook(req.params.id, schoolId);
    if (!existing) throw new AppError("Book not found", 404);

    const transactionCount = await qGet<CountRow>(
      "SELECT COUNT(*) as count FROM library_transactions WHERE book_id = ? AND school_id = ?",
      [req.params.id, schoolId],
    );
    if (countValue(transactionCount) > 0) {
      throw new AppError("Book has lending history and cannot be deleted", 409);
    }

    await qRun("DELETE FROM library_books WHERE id = ? AND school_id = ?", [
      req.params.id,
      schoolId,
    ]);
    res.json({ status: "success", data: { id: req.params.id } });
  }),
);

router.get(
  "/transactions",
  restrictTo("admin", "teacher"),
  validate(libraryTransactionListSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const borrowerId = typeof req.query.borrower_id === "string" ? req.query.borrower_id : "";
    const borrowerType = typeof req.query.borrower_type === "string" ? req.query.borrower_type : "";
    const search = typeof req.query.search === "string" ? req.query.search.trim() : "";

    let query = `${TRANSACTION_SELECT} WHERE t.school_id = ?`;
    const params: string[] = [schoolId];

    if (status) {
      query += " AND t.status = ?";
      params.push(status);
    }
    if (borrowerId) {
      query += " AND t.borrower_id = ?";
      params.push(borrowerId);
    }
    if (borrowerType) {
      query += " AND t.borrower_type = ?";
      params.push(borrowerType);
    }
    if (search) {
      query +=
        " AND (COALESCE(b.title, '') LIKE ? OR COALESCE(b.author, '') LIKE ? OR COALESCE(s.name, u.name, '') LIKE ?)";
      const pattern = `%${search}%`;
      params.push(pattern, pattern, pattern);
    }

    query += " ORDER BY t.issue_date DESC, t.created_at DESC";
    const data = await qAll<AdminLibraryTransaction>(query, params);
    res.json({ status: "success", data });
  }),
);

router.post(
  "/transactions/issue",
  restrictTo("admin", "teacher"),
  validate(libraryIssueSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const issuePayload = req.body as AdminLibraryIssuePayload;
    const { book_id, borrower_id, due_date } = issuePayload;
    const borrower_type = issuePayload.borrower_type ?? "student";

    const book = await getBook(book_id, schoolId);
    if (!book) throw new AppError("Book not found", 404);
    if (book.available_copies <= 0) {
      throw new AppError("No copies available", 400);
    }
    await ensureBorrower(borrower_id, borrower_type, schoolId);

    const issueDate = todayDate();
    const nextDueDate = normalizeDueDate(due_date);
    if (nextDueDate < issueDate) {
      throw new AppError("Due date cannot be before the issue date", 400);
    }
    const id = uuidv4();

    await knex.transaction(async (trx) => {
      await trx.raw(
        `INSERT INTO library_transactions (
           id, book_id, borrower_id, borrower_type, issue_date, due_date,
           status, school_id
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [id, book_id, borrower_id, borrower_type, issueDate, nextDueDate, "issued", schoolId],
      );
      await trx.raw(
        `UPDATE library_books SET
           available_copies = available_copies - 1,
           status = CASE
             WHEN available_copies - 1 <= 0 THEN 'unavailable'
             WHEN available_copies - 1 < total_copies THEN 'low-stock'
             ELSE 'available'
           END,
           updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
        [book_id, schoolId],
      );
    });

    const data = await getTransaction(id, schoolId);
    if (!data) throw new AppError("Transaction could not be loaded", 500);
    res.status(201).json({ status: "success", data });
  }),
);

router.put(
  "/transactions/:id/return",
  restrictTo("admin", "teacher"),
  validate(libraryTransactionReturnSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const txn = await qGet<Pick<LibraryTransactionRow, "id" | "book_id" | "due_date" | "status">>(
      "SELECT id, book_id, due_date, status FROM library_transactions WHERE id = ? AND school_id = ?",
      [req.params.id, schoolId],
    );
    if (!txn) throw new AppError("Transaction not found", 404);
    if (txn.status === "returned") {
      throw new AppError("Book already returned", 400);
    }

    const returnDate = todayDate();
    const dueDate = new Date(txn.due_date);
    const today = new Date(returnDate);
    let fine = 0;
    if (today > dueDate) {
      const daysLate = Math.ceil((today.getTime() - dueDate.getTime()) / 86400000);
      fine = daysLate;
    }

    await knex.transaction(async (trx) => {
      await trx.raw(
        `UPDATE library_transactions SET
           return_date = ?,
           fine_amount = ?,
           status = ?,
           updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
        [returnDate, fine, "returned", req.params.id, schoolId],
      );
      await trx.raw(
        `UPDATE library_books SET
           available_copies = CASE
             WHEN available_copies + 1 > total_copies THEN total_copies
             ELSE available_copies + 1
           END,
           status = CASE
             WHEN CASE
               WHEN available_copies + 1 > total_copies THEN total_copies
               ELSE available_copies + 1
             END <= 0 THEN 'unavailable'
             WHEN CASE
               WHEN available_copies + 1 > total_copies THEN total_copies
               ELSE available_copies + 1
             END < total_copies THEN 'low-stock'
             ELSE 'available'
           END,
           updated_at = CURRENT_TIMESTAMP
         WHERE id = ? AND school_id = ?`,
        [txn.book_id, schoolId],
      );
    });

    const data = await getTransaction(req.params.id, schoolId);
    if (!data) throw new AppError("Transaction could not be loaded", 500);
    res.json({ status: "success", data });
  }),
);

router.get(
  "/stats",
  restrictTo("admin", "teacher"),
  validate(libraryStatsSchema),
  catchAsync(async (req: AuthRequest, res: Response) => {
    const schoolId = requireSchoolId(req);
    const totalBooks = await qGet<CountRow>(
      "SELECT COUNT(*) as count FROM library_books WHERE school_id = ?",
      [schoolId],
    );
    const issuedBooks = await qGet<CountRow>(
      "SELECT COUNT(*) as count FROM library_transactions WHERE school_id = ? AND status = 'issued'",
      [schoolId],
    );
    const overdueBooks = await qGet<CountRow>(
      "SELECT COUNT(*) as count FROM library_transactions WHERE school_id = ? AND status = 'issued' AND due_date < ?",
      [schoolId, todayDate()],
    );
    const totalMembers = await qGet<CountRow>(
      "SELECT COUNT(DISTINCT borrower_id) as count FROM library_transactions WHERE school_id = ?",
      [schoolId],
    );

    res.json({
      status: "success",
      data: {
        total_books: countValue(totalBooks),
        issued_books: countValue(issuedBooks),
        overdue_books: countValue(overdueBooks),
        total_members: countValue(totalMembers),
      },
    });
  }),
);

export default router;
