import fs from "node:fs";
import path from "node:path";
import request from "supertest";
import { v4 as uuidv4 } from "uuid";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { TEACHER_HELP_QUERY_KEY } from "../apps/web/src/hooks/teacher/useTeacherHelp";
import db from "../backend/db";
import teacherHelpRouter from "../backend/routes/teacher/help";
import {
  teacherHelpArticleQuerySchema,
  teacherHelpArticleSlugParamSchema,
  teacherHelpCategoriesQuerySchema,
} from "../backend/validations";
import {
  type TeacherHelpArticle,
  type TeacherHelpArticleListResponse,
  type TeacherHelpArticleResponse,
  type TeacherHelpCategoriesResponse,
  teacherHelpArticleCategoryMaxLength,
  teacherHelpArticleQueryMaxLength,
} from "../shared/teacher-help";
import { buildApp, createTestUser } from "./helpers";

const RUN_ID = uuidv4().slice(0, 8);
const SCHOOL = `test-teacher-help-${RUN_ID}`;
const OTHER_SCHOOL = `test-teacher-help-other-${RUN_ID}`;
const createdArticleIds = new Set<string>();

let app: ReturnType<typeof buildApp>;

interface HelpArticleSeedOptions {
  school_id: string | null;
  audience: "teacher" | "all" | "student" | "individual";
  title: string;
  category: string;
  is_published?: number;
}

interface TeacherHelpUsers {
  admin: ReturnType<typeof createTestUser>;
  teacher: ReturnType<typeof createTestUser>;
  teacherWithoutSchool: ReturnType<typeof createTestUser>;
}

interface TeacherHelpArticleSeeds {
  globalArticle: ReturnType<typeof seedHelpArticle>;
  schoolArticle: ReturnType<typeof seedHelpArticle>;
}

function initializeTeacherHelpApp() {
  app = buildApp({
    path: "/api/teacher/help",
    router: teacherHelpRouter,
  });
}

function authorizationHeader(token: string) {
  return `Bearer ${token}`;
}

function seedSchool(id: string) {
  db.prepare(
    `INSERT OR IGNORE INTO schools (
       id,
       name,
       slug,
       tenant_type,
       plan,
       status,
       admin_email
     ) VALUES (?, ?, ?, 'school', 'starter', 'active', ?)`,
  ).run(id, id, id, `${id}@example.com`);
}

function seedHelpArticle(options: HelpArticleSeedOptions) {
  if (options.school_id) seedSchool(options.school_id);
  const id = uuidv4();
  const slug = `teacher-help-${id.slice(0, 8)}`;

  db.prepare(
    `INSERT INTO help_articles (
       id,
       school_id,
       audience,
       slug,
       title,
       summary,
       body_markdown,
       category,
       icon,
       sort_order,
       is_published
     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'book-open', 1, ?)`,
  ).run(
    id,
    options.school_id,
    options.audience,
    slug,
    options.title,
    `${options.title} summary`,
    `# ${options.title}\n\nTeacher help body.`,
    options.category,
    options.is_published ?? 1,
  );
  createdArticleIds.add(id);
  return { id, slug };
}

function cleanTeacherHelpTables() {
  for (const articleId of createdArticleIds) {
    db.prepare("DELETE FROM help_articles WHERE id = ?").run(articleId);
  }
  createdArticleIds.clear();

  for (const schoolId of [SCHOOL, OTHER_SCHOOL]) {
    db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
    db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
  }
}

function teacherHelpRequest(token: string, route: string) {
  return request(app).get(route).set("Authorization", authorizationHeader(token));
}

function expectTeacherHelpCategorySchema() {
  expect(teacherHelpCategoriesQuerySchema.safeParse({ query: {}, body: {} }).success).toBe(true);
  expect(
    teacherHelpCategoriesQuerySchema.safeParse({
      query: { audience: "student" },
      body: {},
    }).success,
  ).toBe(false);
}

function expectTeacherHelpArticleQuerySchema() {
  expect(
    teacherHelpArticleQuerySchema.safeParse({
      query: {
        q: "a".repeat(teacherHelpArticleQueryMaxLength),
        category: "b".repeat(teacherHelpArticleCategoryMaxLength),
      },
      body: {},
    }).success,
  ).toBe(true);
  expect(
    teacherHelpArticleQuerySchema.safeParse({
      query: { q: "a".repeat(teacherHelpArticleQueryMaxLength + 1) },
      body: {},
    }).success,
  ).toBe(false);
  expect(
    teacherHelpArticleQuerySchema.safeParse({
      query: { category: "b".repeat(teacherHelpArticleCategoryMaxLength + 1) },
      body: {},
    }).success,
  ).toBe(false);
}

function expectTeacherHelpSlugSchema() {
  expect(
    teacherHelpArticleSlugParamSchema.safeParse({
      params: { slug: "valid-teacher-guide" },
      query: {},
      body: {},
    }).success,
  ).toBe(true);
  expect(
    teacherHelpArticleSlugParamSchema.safeParse({
      params: { slug: "Invalid_Slug" },
      query: {},
      body: {},
    }).success,
  ).toBe(false);
}

function sampleTeacherHelpArticle(): TeacherHelpArticle {
  return {
    id: "article-1",
    slug: "teacher-guide",
    title: "Teacher guide",
    summary: "Guide summary",
    body_markdown: "# Teacher guide",
    category: "workflow",
    icon: "book-open",
    sort_order: 1,
    updated_at: "2026-06-06T10:00:00.000Z",
  };
}

function expectTeacherHelpResponseContracts() {
  const article = sampleTeacherHelpArticle();
  const listResponse = {
    status: "success",
    data: [article],
  } satisfies TeacherHelpArticleListResponse;
  const detailResponse = { status: "success", data: article } satisfies TeacherHelpArticleResponse;
  const categoriesResponse = {
    status: "success",
    data: [{ category: "workflow", article_count: 1, updated_at: "2026-06-06T10:00:00.000Z" }],
  } satisfies TeacherHelpCategoriesResponse;

  expect(listResponse.data[0].slug).toBe("teacher-guide");
  expect(detailResponse.data.category).toBe("workflow");
  expect(categoriesResponse.data[0].article_count).toBe(1);
}

function verifyTeacherHelpContractsAndValidation() {
  expect(TEACHER_HELP_QUERY_KEY).toEqual(["teacher-help"]);
  expectTeacherHelpCategorySchema();
  expectTeacherHelpArticleQuerySchema();
  expectTeacherHelpSlugSchema();
  expectTeacherHelpResponseContracts();
}

function createTeacherHelpUsers(): TeacherHelpUsers {
  return {
    teacher: createTestUser({
      role: "teacher",
      school_id: SCHOOL,
      email: `teacher-help-${RUN_ID}@test.edu`,
      name: "Help Teacher",
    }),
    admin: createTestUser({
      role: "admin",
      school_id: SCHOOL,
      email: `teacher-help-admin-${RUN_ID}@test.edu`,
      name: "Help Admin",
    }),
    teacherWithoutSchool: createTestUser({
      role: "teacher",
      school_id: null,
      email: `teacher-help-noschool-${RUN_ID}@test.edu`,
      name: "Missing School Teacher",
    }),
  };
}

function seedTeacherHelpArticles(): TeacherHelpArticleSeeds {
  const globalArticle = seedHelpArticle({
    school_id: null,
    audience: "all",
    title: "Global teacher guide",
    category: "workflow",
  });
  const schoolArticle = seedHelpArticle({
    school_id: SCHOOL,
    audience: "teacher",
    title: "School grading guide",
    category: "grading",
  });
  seedExcludedTeacherHelpArticles();
  return { globalArticle, schoolArticle };
}

function seedExcludedTeacherHelpArticles() {
  seedHelpArticle({
    school_id: SCHOOL,
    audience: "teacher",
    title: "Hidden teacher guide",
    category: "workflow",
    is_published: 0,
  });
  seedHelpArticle({
    school_id: OTHER_SCHOOL,
    audience: "teacher",
    title: "Other school teacher guide",
    category: "workflow",
  });
  seedHelpArticle({
    school_id: null,
    audience: "student",
    title: "Student-only guide",
    category: "student",
  });
  seedHelpArticle({
    school_id: null,
    audience: "individual",
    title: "Individual-only guide",
    category: "support",
  });
}

async function expectTeacherHelpRoleGuards(users: TeacherHelpUsers) {
  const adminRes = await teacherHelpRequest(users.admin.token, "/api/teacher/help/articles");
  expect(adminRes.status).toBe(403);

  const missingSchoolRes = await teacherHelpRequest(
    users.teacherWithoutSchool.token,
    "/api/teacher/help/articles",
  );
  expect(missingSchoolRes.status).toBe(403);
}

async function expectVisibleTeacherHelpArticles(token: string) {
  const listRes = await teacherHelpRequest(token, "/api/teacher/help/articles");
  expect(listRes.status).toBe(200);

  const titles = (listRes.body.data as TeacherHelpArticle[]).map((item) => item.title);
  expect(titles).toEqual(expect.arrayContaining(["Global teacher guide", "School grading guide"]));
  expect(titles).not.toContain("Hidden teacher guide");
  expect(titles).not.toContain("Other school teacher guide");
  expect(titles).not.toContain("Student-only guide");
  expect(titles).not.toContain("Individual-only guide");
}

async function expectTeacherHelpFiltering(token: string) {
  const filteredRes = await request(app)
    .get("/api/teacher/help/articles")
    .query({ q: "grading", category: "grading" })
    .set("Authorization", authorizationHeader(token));

  expect(filteredRes.status).toBe(200);
  expect(filteredRes.body.data).toHaveLength(1);
  expect(filteredRes.body.data[0].title).toBe("School grading guide");
}

async function expectTeacherHelpCategories(token: string) {
  const categoriesRes = await teacherHelpRequest(token, "/api/teacher/help/categories");
  expect(categoriesRes.status).toBe(200);
  expect(categoriesRes.body.data).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ category: "grading" }),
      expect.objectContaining({ category: "workflow" }),
    ]),
  );
}

async function expectTeacherHelpQueryRejections(token: string) {
  const invalidCategoriesQueryRes = await teacherHelpRequest(
    token,
    "/api/teacher/help/categories?audience=student",
  );
  expect(invalidCategoriesQueryRes.status).toBe(400);

  const invalidArticleQueryRes = await teacherHelpRequest(
    token,
    "/api/teacher/help/articles?audience=student",
  );
  expect(invalidArticleQueryRes.status).toBe(400);
}

async function expectTeacherHelpDetails(token: string, seeds: TeacherHelpArticleSeeds) {
  const schoolDetailRes = await teacherHelpRequest(
    token,
    `/api/teacher/help/articles/${seeds.schoolArticle.slug}`,
  );
  expect(schoolDetailRes.status).toBe(200);
  expect(schoolDetailRes.body.data.title).toBe("School grading guide");

  const globalDetailRes = await teacherHelpRequest(
    token,
    `/api/teacher/help/articles/${seeds.globalArticle.slug}`,
  );
  expect(globalDetailRes.status).toBe(200);
}

async function expectTeacherHelpDetailRejections(token: string, globalSlug: string) {
  const invalidDetailQueryRes = await teacherHelpRequest(
    token,
    `/api/teacher/help/articles/${globalSlug}?preview=true`,
  );
  expect(invalidDetailQueryRes.status).toBe(400);

  const invalidSlugRes = await teacherHelpRequest(token, "/api/teacher/help/articles/Bad_Slug");
  expect(invalidSlugRes.status).toBe(400);
}

async function returnPublishedTeacherHelpArticlesInScope() {
  seedSchool(SCHOOL);
  seedSchool(OTHER_SCHOOL);
  const users = createTeacherHelpUsers();
  const seeds = seedTeacherHelpArticles();

  await expectTeacherHelpRoleGuards(users);
  await expectVisibleTeacherHelpArticles(users.teacher.token);
  await expectTeacherHelpFiltering(users.teacher.token);
  await expectTeacherHelpCategories(users.teacher.token);
  await expectTeacherHelpQueryRejections(users.teacher.token);
  await expectTeacherHelpDetails(users.teacher.token, seeds);
  await expectTeacherHelpDetailRejections(users.teacher.token, seeds.globalArticle.slug);
}

function readProjectFile(relativePath: string) {
  return fs.readFileSync(path.join(process.cwd(), relativePath), "utf8");
}

function readTeacherHelpWireSources() {
  return {
    page: readProjectFile("apps/web/src/pages/teacher/Support/HelpCenter/index.tsx"),
    hook: readProjectFile("apps/web/src/hooks/teacher/useTeacherHelp.ts"),
    route: readProjectFile("backend/routes/teacher/help.ts"),
    server: readProjectFile("backend/server.ts"),
  };
}

function expectTeacherHelpPageWires(page: string) {
  const staticListIdentifier = ["const", "faqs"].join(" ");
  expect(page).toContain("useTeacherHelpCategories");
  expect(page).toContain("useTeacherHelpArticles");
  expect(page).toContain("useTeacherHelpArticle");
  expect(page).toContain("ReactMarkdown");
  expect(page).toContain("teacherHelpArticleQueryMaxLength");
  expect(page).not.toContain(staticListIdentifier);
  expect(page).not.toContain("Export templates are being developed");
}

function expectTeacherHelpRouteWires(sources: ReturnType<typeof readTeacherHelpWireSources>) {
  expect(sources.hook).toContain("/teacher/help/categories");
  expect(sources.hook).toContain("/teacher/help/articles");
  expect(sources.hook).toContain("TEACHER_HELP_QUERY_KEY");
  expect(sources.route).toContain("audience IN ('teacher', 'all')");
  expect(sources.route).toContain("school_id IS NULL OR school_id = ?");
  expect(sources.server).toContain("teacherHelpRouter");
  expect(sources.server).toContain('app.use("/api/teacher/help", teacherHelpRouter)');
}

function verifyTeacherHelpRouteBackedWires() {
  const sources = readTeacherHelpWireSources();
  expectTeacherHelpPageWires(sources.page);
  expectTeacherHelpRouteWires(sources);
}

beforeAll(initializeTeacherHelpApp);
afterEach(cleanTeacherHelpTables);

describe("teacher help center wires", () => {
  it(
    "keeps teacher help contracts aligned with validation and hook keys",
    verifyTeacherHelpContractsAndValidation,
  );
  it(
    "returns only published teacher or all-audience help articles in scope",
    returnPublishedTeacherHelpArticlesInScope,
  );
  it(
    "keeps Teacher Help Center route-backed through hooks and the server mount",
    verifyTeacherHelpRouteBackedWires,
  );
});
