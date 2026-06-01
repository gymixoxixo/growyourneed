import db from "../db";
import type { AuthUser } from "../middleware/auth";
import { AppError } from "../utils/error-handler";

export type GradePublishStatus = "draft" | "published" | "finalized";

export interface GradeAccessRow {
  id: string;
  student_id: string;
  course_id: string;
  publish_status: GradePublishStatus | null;
}

export interface GradeSummaryInputRow {
  student_id: string;
  student_name: string | null;
  course_id: string;
  course_name: string | null;
  score: number | null;
  grade_category_id: string | null;
  category_name: string | null;
  category_weight: number | null;
  grade_weight: number | null;
}

export interface GradeCategorySummary {
  grade_category_id: string | null;
  category_name: string;
  category_weight: number;
  average_score: number | null;
  grade_count: number;
}

export interface StudentGradeSummary {
  student_id: string;
  student_name: string | null;
  percentage: number | null;
  gpa: number | null;
  grade_count: number;
  categories: GradeCategorySummary[];
}

export const VISIBLE_GRADE_SQL =
  "COALESCE(g.publish_status, 'published') IN ('published','finalized')";

export const GRADE_JOIN_COLS = `g.id, g.student_id, g.course_id, g.grade,
  g.score, g.semester, g.comments, g.grade_category_id, g.weight,
  COALESCE(g.publish_status, 'published') AS publish_status,
  g.published_at, g.finalized_at, g.school_id, s.name AS student_name,
  c.name AS course_name, gc.name AS category_name,
  gc.weight AS category_weight, g.created_at, g.updated_at`;

export const GRADE_JOINS = `LEFT JOIN students s
    ON g.student_id = s.id
   AND g.school_id = s.school_id
  LEFT JOIN courses c
    ON g.course_id = c.id
   AND g.school_id = c.school_id
  LEFT JOIN grade_categories gc
    ON g.grade_category_id = gc.id
   AND g.school_id = gc.school_id`;

export function requireGradeSchoolId(user: AuthUser): string {
  if (!user.school_id) {
    throw new AppError("School-scoped access required", 403);
  }
  return user.school_id;
}

export function normalizePublishStatus(
  value: string | null | undefined,
): GradePublishStatus {
  if (value === "draft" || value === "published" || value === "finalized") {
    return value;
  }
  return "published";
}

export function assertGradePublishStatus(
  value: string,
): asserts value is GradePublishStatus {
  if (value !== "draft" && value !== "published" && value !== "finalized") {
    throw new AppError("Invalid grade publish status", 400);
  }
}

export function assertGradeWeight(value: number | undefined) {
  if (value !== undefined && (!Number.isFinite(value) || value <= 0)) {
    throw new AppError("Grade weight must be greater than zero", 400);
  }
}

export function assertCategoryWeight(value: number) {
  if (!Number.isFinite(value) || value < 0 || value > 100) {
    throw new AppError("Category weight must be between 0 and 100", 400);
  }
}

export function canManageCourse(
  user: AuthUser,
  courseId: string,
): boolean {
  const schoolId = requireGradeSchoolId(user);
  if (user.role === "admin") {
    return Boolean(
      db
        .prepare("SELECT id FROM courses WHERE id = ? AND school_id = ?")
        .get(courseId, schoolId),
    );
  }

  if (user.role === "teacher") {
    return Boolean(
      db
        .prepare(
          "SELECT id FROM courses WHERE id = ? AND school_id = ? AND teacher_id = ?",
        )
        .get(courseId, schoolId, user.id),
    );
  }

  return false;
}

export function assertCanManageCourse(user: AuthUser, courseId: string) {
  if (!canManageCourse(user, courseId)) {
    throw new AppError("Course not found or not yours", 403);
  }
}

export function canGradeStudentInCourse(
  user: AuthUser,
  studentId: string,
  courseId: string,
): boolean {
  const schoolId = requireGradeSchoolId(user);
  if (!canManageCourse(user, courseId)) return false;

  return Boolean(
    db
      .prepare(
        `SELECT e.id
         FROM enrollments e
         INNER JOIN students s
           ON s.id = e.student_id
          AND s.school_id = e.school_id
         WHERE e.student_id = ?
           AND e.course_id = ?
           AND e.school_id = ?
           AND e.status = 'active'
           AND s.status = 'active'`,
      )
      .get(studentId, courseId, schoolId),
  );
}

export function assertCanGradeStudentInCourse(
  user: AuthUser,
  studentId: string,
  courseId: string,
) {
  if (!canGradeStudentInCourse(user, studentId, courseId)) {
    throw new AppError("Student is not actively enrolled in this course", 403);
  }
}

export function getManageableGrade(
  user: AuthUser,
  gradeId: string,
): GradeAccessRow | undefined {
  const schoolId = requireGradeSchoolId(user);

  if (user.role === "admin") {
    return db
      .prepare(
        `SELECT id, student_id, course_id,
                COALESCE(publish_status, 'published') AS publish_status
         FROM grades
         WHERE id = ? AND school_id = ?`,
      )
      .get(gradeId, schoolId) as GradeAccessRow | undefined;
  }

  if (user.role === "teacher") {
    return db
      .prepare(
        `SELECT g.id, g.student_id, g.course_id,
                COALESCE(g.publish_status, 'published') AS publish_status
         FROM grades g
         INNER JOIN courses c
           ON c.id = g.course_id
          AND c.school_id = g.school_id
         WHERE g.id = ?
           AND g.school_id = ?
           AND c.teacher_id = ?`,
      )
      .get(gradeId, schoolId, user.id) as GradeAccessRow | undefined;
  }

  return undefined;
}

export function assertGradeNotFinalizedForTeacher(
  user: AuthUser,
  grade: GradeAccessRow,
) {
  if (user.role === "teacher" && normalizePublishStatus(grade.publish_status) === "finalized") {
    throw new AppError("Finalized grades cannot be changed by teachers", 403);
  }
}

export function assertCategoryBelongsToCourse(
  user: AuthUser,
  categoryId: string | null | undefined,
  courseId: string,
) {
  if (!categoryId) return;
  const schoolId = requireGradeSchoolId(user);
  const row = db
    .prepare(
      `SELECT id
       FROM grade_categories
       WHERE id = ?
         AND school_id = ?
         AND status = 'active'
         AND (course_id IS NULL OR course_id = ?)`,
    )
    .get(categoryId, schoolId, courseId) as { id: string } | undefined;
  if (!row) {
    throw new AppError("Grade category not found for this course", 403);
  }
}

function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function scoreToGpa(score: number): number {
  return round(Math.max(0, Math.min(4, score / 25)), 2);
}

function calculateCategoryAverage(records: GradeSummaryInputRow[]): number | null {
  let weightedTotal = 0;
  let weightTotal = 0;

  for (const record of records) {
    if (record.score === null || record.score === undefined) continue;
    const gradeWeight = record.grade_weight ?? 1;
    if (gradeWeight <= 0) continue;
    weightedTotal += Number(record.score) * gradeWeight;
    weightTotal += gradeWeight;
  }

  return weightTotal > 0 ? round(weightedTotal / weightTotal, 2) : null;
}

export function buildWeightedGradeSummaries(
  records: GradeSummaryInputRow[],
): StudentGradeSummary[] {
  const byStudent = new Map<string, GradeSummaryInputRow[]>();
  for (const record of records) {
    byStudent.set(record.student_id, [
      ...(byStudent.get(record.student_id) ?? []),
      record,
    ]);
  }

  return Array.from(byStudent.entries())
    .map(([studentId, studentRecords]) => {
      const byCategory = new Map<string, GradeSummaryInputRow[]>();
      for (const record of studentRecords) {
        const key = record.grade_category_id ?? "__uncategorized__";
        byCategory.set(key, [...(byCategory.get(key) ?? []), record]);
      }

      const categories: GradeCategorySummary[] = Array.from(byCategory.values())
        .map((categoryRecords) => {
          const first = categoryRecords[0];
          return {
            grade_category_id: first?.grade_category_id ?? null,
            category_name: first?.category_name ?? "Uncategorized",
            category_weight: first?.category_weight ?? 100,
            average_score: calculateCategoryAverage(categoryRecords),
            grade_count: categoryRecords.filter(
              (record) => record.score !== null && record.score !== undefined,
            ).length,
          };
        })
        .sort((left, right) => left.category_name.localeCompare(right.category_name));

      let weightedTotal = 0;
      let weightTotal = 0;
      for (const category of categories) {
        if (category.average_score === null || category.category_weight <= 0) {
          continue;
        }
        weightedTotal += category.average_score * category.category_weight;
        weightTotal += category.category_weight;
      }

      const percentage = weightTotal > 0 ? round(weightedTotal / weightTotal, 2) : null;

      return {
        student_id: studentId,
        student_name: studentRecords[0]?.student_name ?? null,
        percentage,
        gpa: percentage === null ? null : scoreToGpa(percentage),
        grade_count: studentRecords.filter(
          (record) => record.score !== null && record.score !== undefined,
        ).length,
        categories,
      };
    })
    .sort((left, right) =>
      (left.student_name ?? "").localeCompare(right.student_name ?? ""),
    );
}
