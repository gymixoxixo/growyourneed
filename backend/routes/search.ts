import { Response, Router } from "express";
import db from "../db";
import { AuthRequest, protect } from "../middleware/auth";
import type {
  ProviderSearchResultRow,
  ProviderSearchResultType,
  SearchResultRow,
} from "../types/db-rows";
import { catchAsync } from "../utils/error-handler";
import { getOwnershipScope, isIndividualRole, isProviderRole } from "../utils/ownership";

const router = Router();
router.use(protect);

const providerSearchPathByType: Record<ProviderSearchResultType, string> = {
  school: "/pv/schools/all",
  individual: "/pv/clients/individuals",
  user: "/pv/clients/directory",
};

router.get(
  "/",
  catchAsync(async (req: AuthRequest, res: Response) => {
    const q = String(req.query.q || "").trim();
    if (!q || q.length < 2) {
      return res.json({ status: "success", data: [] });
    }

    const pattern = `%${q}%`;
    const limit = 5;

    if (isProviderRole(req.user.role)) {
      const schools = db
        .prepare(
          "SELECT id, name, admin_email as email, 'school' as type FROM schools WHERE tenant_type = 'school' AND (name LIKE ? OR admin_email LIKE ?) LIMIT ?",
        )
        .all(pattern, pattern, limit) as ProviderSearchResultRow[];
      const individuals = db
        .prepare(
          "SELECT id, display_name as name, billing_email as email, 'individual' as type FROM individual_accounts WHERE display_name LIKE ? OR billing_email LIKE ? LIMIT ?",
        )
        .all(pattern, pattern, limit) as ProviderSearchResultRow[];
      const users = db
        .prepare(
          "SELECT id, name, email, 'user' as type FROM users WHERE name LIKE ? OR email LIKE ? LIMIT ?",
        )
        .all(pattern, pattern, limit) as ProviderSearchResultRow[];

      const data = [...schools, ...individuals, ...users].map((r) => ({
        ...r,
        path: providerSearchPathByType[r.type],
      }));

      return res.json({ status: "success", data });
    }

    if (isIndividualRole(req.user.role)) {
      const ownership = getOwnershipScope(req.user);
      const documents = db
        .prepare(
          "SELECT id, title as name, NULL as email, 'document' as type FROM documents WHERE individual_account_id = ? AND title LIKE ? LIMIT ?",
        )
        .all(ownership.scopeId, pattern, limit) as SearchResultRow[];
      const conversations = db
        .prepare(
          "SELECT id, title as name, NULL as email, 'conversation' as type FROM conversations WHERE individual_account_id = ? AND user_id = ? AND title LIKE ? LIMIT ?",
        )
        .all(ownership.scopeId, req.user.id, pattern, limit) as SearchResultRow[];
      const trainingSources = db
        .prepare(
          "SELECT id, title as name, NULL as email, 'knowledge' as type FROM training_sources WHERE individual_account_id = ? AND title LIKE ? LIMIT ?",
        )
        .all(ownership.scopeId, pattern, limit) as SearchResultRow[];

      const data = [...documents, ...conversations, ...trainingSources].map(
        (r) => ({
          ...r,
          path:
            r.type === "conversation"
              ? "/i/assistant/chat"
              : r.type === "knowledge"
                ? "/i/assistant/knowledge"
                : "/i/documents/library",
        }),
      );

      return res.json({ status: "success", data });
    }

    const sid = req.user.school_id;

    const students = db
      .prepare(
        "SELECT id, name, email, 'student' as type FROM students WHERE school_id = ? AND (name LIKE ? OR email LIKE ?) LIMIT ?",
      )
      .all(sid, pattern, pattern, limit) as SearchResultRow[];

    const users = db
      .prepare(
        "SELECT id, name, email, 'user' as type FROM users WHERE school_id = ? AND (name LIKE ? OR email LIKE ?) LIMIT ?",
      )
      .all(sid, pattern, pattern, limit) as SearchResultRow[];

    const courses = db
      .prepare(
        "SELECT id, name, NULL as email, 'course' as type FROM courses WHERE school_id = ? AND name LIKE ? LIMIT ?",
      )
      .all(sid, pattern, limit) as SearchResultRow[];

    const documents = db
      .prepare(
        "SELECT id, title as name, NULL as email, 'document' as type FROM documents WHERE school_id = ? AND title LIKE ? LIMIT ?",
      )
      .all(sid, pattern, limit) as SearchResultRow[];

    const events = db
      .prepare(
        "SELECT id, title as name, NULL as email, 'event' as type FROM events WHERE school_id = ? AND title LIKE ? LIMIT ?",
      )
      .all(sid, pattern, limit) as SearchResultRow[];

    const typePathMap: Record<string, string> =
      req.user.role === "individual"
        ? {
            student: "/i/home/overview",
            user: "/i/account/profile",
            course: "/i/home/overview",
            document: "/i/documents/library",
            event: "/i/home/activity",
          }
        : {
            student: "/student/academics",
            user: "/platform/profiles",
            course: "/student/courses",
            document: "/admissions/documents",
            event: "/school-life/calendar",
          };

    const data = [
      ...students,
      ...users,
      ...courses,
      ...documents,
      ...events,
    ].map((r) => ({
      ...r,
      path: typePathMap[r.type] || "/",
    }));

    res.json({ status: "success", data });
  }),
);

export default router;
