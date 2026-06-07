import { Response, Router } from "express";
import type {
  StudentLibraryBook,
  StudentLibraryBookListResponse,
  StudentLibraryTransaction,
  StudentLibraryTransactionListResponse,
} from "../../../shared/student-library";
import db from "../../db";
import { AuthRequest, protect, restrictTo } from "../../middleware/auth";
import { validate } from "../../middleware/validate";
import { catchAsync } from "../../utils/error-handler";
import { getActiveStudentIdentity } from "../../utils/student-identity";
import {
  studentLibraryBooksQuerySchema,
  studentLibraryTransactionsQuerySchema,
} from "../../validations";

const BOOK_COLS =
  "id, title, author, isbn, category, publisher, year_published, total_copies, available_copies, location, status, school_id, created_at, updated_at";

const router = Router();
router.use(protect);
router.use(restrictTo("student"));

router.get(
  "/books",
  validate(studentLibraryBooksQuerySchema),
  catchAsync(
    async (req: AuthRequest, res: Response<StudentLibraryBookListResponse>) => {
      const student = getActiveStudentIdentity(req);
      if (!student) {
        const response: StudentLibraryBookListResponse = {
          status: "success",
          data: [],
        };
        res.json(response);
        return;
      }

      const search =
        typeof req.query.search === "string" ? req.query.search.trim() : "";
      const category =
        typeof req.query.category === "string" ? req.query.category.trim() : "";
      const status =
        typeof req.query.status === "string" ? req.query.status.trim() : "";

      const where = ["school_id = ?"];
      const params: Array<string | number> = [student.school_id];

      if (category) {
        where.push("LOWER(COALESCE(category, '')) = ?");
        params.push(category.toLowerCase());
      }

      if (status) {
        where.push("status = ?");
        params.push(status);
      }

      if (search) {
        const pattern = `%${search.toLowerCase()}%`;
        where.push(
          `(LOWER(title) LIKE ? OR LOWER(COALESCE(author, '')) LIKE ? OR LOWER(COALESCE(isbn, '')) LIKE ?)`,
        );
        params.push(pattern, pattern, pattern);
      }

      const books = db
        .prepare(
          `SELECT ${BOOK_COLS}
         FROM library_books
         WHERE ${where.join(" AND ")}
         ORDER BY title ASC`,
        )
        .all(...params) as StudentLibraryBook[];

      const response: StudentLibraryBookListResponse = {
        status: "success",
        data: books,
      };
      res.json(response);
    },
  ),
);

router.get(
  "/transactions",
  validate(studentLibraryTransactionsQuerySchema),
  catchAsync(
    async (
      req: AuthRequest,
      res: Response<StudentLibraryTransactionListResponse>,
    ) => {
      const student = getActiveStudentIdentity(req);
      if (!student) {
        const response: StudentLibraryTransactionListResponse = {
          status: "success",
          data: [],
        };
        res.json(response);
        return;
      }

      const transactions = db
        .prepare(
          `SELECT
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
           b.title AS book_title,
           b.author AS book_author,
           b.isbn AS book_isbn
         FROM library_transactions t
         JOIN library_books b
           ON b.id = t.book_id AND b.school_id = t.school_id
         WHERE t.school_id = ?
           AND t.borrower_type = 'student'
           AND t.borrower_id = ?
         ORDER BY COALESCE(t.return_date, t.due_date, t.issue_date) DESC,
                  t.created_at DESC`,
        )
        .all(student.school_id, student.id) as StudentLibraryTransaction[];

      const response: StudentLibraryTransactionListResponse = {
        status: "success",
        data: transactions,
      };
      res.json(response);
    },
  ),
);

export default router;
