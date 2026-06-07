/**
 * Test helpers — creates a minimal Express app with chosen routers
 * and generates valid JWT tokens for authenticated requests.
 */
import express, { Router } from "express";
import jwt from "jsonwebtoken";
import { v4 as uuidv4 } from "uuid";
import config from "../backend/config";
import db from "../backend/db";
import { errorHandler } from "../backend/utils/error-handler";

const dualOwnedWorkspaceTables = [
  "billing_payment_methods",
  "billing_invoices",
  "billing_subscriptions",
  "billing_customers",
  "billing_webhook_events",
  "chat_messages",
  "conversations",
  "training_jobs",
  "training_sources",
  "documents",
  "support_tickets",
  "notifications",
  "audit_logs",
  "account_billing_events",
  "analytics_events",
  "document_chunks",
  "chat_feedback",
  "knowledge_entities",
  "entity_relations",
  "document_summaries",
  "search_analytics",
  "session_registry",
  "uploaded_files",
];

/** Seed a test user into the DB and return a valid JWT + user id */
export function createTestUser(
  overrides: {
    role?: string;
    school_id?: string | null;
    individual_account_id?: string | null;
    email?: string;
    name?: string;
    is_super_admin?: number;
    is_active?: number;
  } = {},
) {
  const id = uuidv4();
  const role = overrides.role || "admin";
  const school_id =
    overrides.school_id === undefined
      ? role === "individual"
        ? null
        : "test-school-1"
      : overrides.school_id;
  const individual_account_id =
    overrides.individual_account_id === undefined
      ? null
      : overrides.individual_account_id;
  const email = overrides.email || `test-${id.slice(0, 8)}@school.edu`;
  const name = overrides.name || "Test User";
  const is_super_admin = overrides.is_super_admin ?? 0;
  const is_active = overrides.is_active ?? 1;

  // Insert a minimal user row (password not needed — tests use JWT directly)
  db.prepare(
    `INSERT OR IGNORE INTO users (
       id,
       email,
       password,
       name,
       role,
       school_id,
       individual_account_id,
       is_super_admin,
       is_active
     )
     VALUES (?, ?, 'not-used', ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    email,
    name,
    role,
    school_id,
    individual_account_id,
    is_super_admin,
    is_active,
  );

  const token = jwt.sign({ id }, config.jwtSecret, { expiresIn: "1h" });
  return {
    id,
    email,
    name,
    role,
    school_id,
    individual_account_id,
    is_super_admin,
    is_active,
    token,
  };
}

/** Build a lightweight Express app with the given routers mounted */
export function buildApp(...mounts: Array<{ path: string; router: Router }>) {
  const app = express();
  app.use(
    express.json({
      verify: (req: express.Request & { rawBody?: Buffer }, _res, buffer) => {
        req.rawBody = buffer;
      },
    }),
  );
  for (const m of mounts) {
    app.use(m.path, m.router);
  }
  app.use(errorHandler);
  return app;
}

/** Clean up rows created during tests (call in afterEach / afterAll) */
export function cleanTable(table: string, schoolId: string) {
  db.prepare(`DELETE FROM ${table} WHERE school_id = ?`).run(schoolId);
}

export function cleanupIndividualWorkspace(accountId: string) {
  db.prepare(
    `DELETE FROM oauth_handoffs
     WHERE user_id IN (
       SELECT id FROM users WHERE individual_account_id = ?
     )`,
  ).run(accountId);

  db.prepare(
    "DELETE FROM finance_invoice_payments WHERE individual_account_id = ?",
  ).run(accountId);
  db.prepare(
    "DELETE FROM finance_invoice_deliveries WHERE individual_account_id = ?",
  ).run(accountId);
  db.prepare(
    "DELETE FROM finance_client_import_runs WHERE individual_account_id = ?",
  ).run(accountId);
  db.prepare(
    "DELETE FROM finance_invoice_line_items WHERE invoice_id IN (SELECT id FROM finance_invoices WHERE individual_account_id = ?)",
  ).run(accountId);
  db.prepare("DELETE FROM finance_invoices WHERE individual_account_id = ?").run(
    accountId,
  );
  db.prepare("DELETE FROM finance_clients WHERE individual_account_id = ?").run(
    accountId,
  );
  db.prepare(
    "DELETE FROM finance_templates WHERE individual_account_id = ?",
  ).run(accountId);
  db.prepare(
    "DELETE FROM individual_footer_saved_items WHERE individual_account_id = ?",
  ).run(accountId);
  db.prepare(
    "DELETE FROM individual_footer_app_preferences WHERE individual_account_id = ?",
  ).run(accountId);

  for (const table of dualOwnedWorkspaceTables) {
    db.prepare(
      `DELETE FROM ${table} WHERE individual_account_id = ?`,
    ).run(accountId);
  }

  db.prepare(
    "DELETE FROM individual_profiles WHERE individual_account_id = ?",
  ).run(accountId);
  db.prepare("DELETE FROM individual_accounts WHERE id = ?").run(accountId);
  db.prepare("DELETE FROM users WHERE individual_account_id = ?").run(accountId);
}

export function cleanupUser(userId: string) {
  db.prepare("DELETE FROM role_footer_saved_items WHERE user_id = ?").run(userId);
  db.prepare("DELETE FROM role_footer_app_preferences WHERE user_id = ?").run(
    userId,
  );
  db.prepare("DELETE FROM users WHERE id = ?").run(userId);
}

export function cleanupSchoolWorkspace(schoolId: string) {
  const individualAccount = db
    .prepare("SELECT id FROM individual_accounts WHERE id = ?")
    .get(schoolId) as { id: string } | undefined;
  if (individualAccount) {
    cleanupIndividualWorkspace(schoolId);
    return;
  }

  db.prepare(
    `DELETE FROM oauth_handoffs
     WHERE user_id IN (
       SELECT id FROM users WHERE school_id = ?
     )`,
  ).run(schoolId);

  db.prepare("DELETE FROM role_footer_saved_items WHERE school_id = ?").run(
    schoolId,
  );
  db.prepare("DELETE FROM role_footer_app_preferences WHERE school_id = ?").run(
    schoolId,
  );

  for (const table of dualOwnedWorkspaceTables) {
    db.prepare(`DELETE FROM ${table} WHERE school_id = ?`).run(schoolId);
  }

  db.prepare("DELETE FROM school_billing_events WHERE school_id = ?").run(
    schoolId,
  );
  db.prepare("DELETE FROM compliance_exports WHERE school_id = ?").run(schoolId);
  db.prepare("DELETE FROM users WHERE school_id = ?").run(schoolId);
  db.prepare("DELETE FROM schools WHERE id = ?").run(schoolId);
}

export function createIndividualTestWorkspace(
  overrides: {
    email?: string;
    name?: string;
    accountId?: string;
    accountName?: string;
  } = {},
) {
  const id = uuidv4();
  const individual_account_id =
    overrides.accountId || `test-individual-account-${id.slice(0, 8)}`;
  const email = overrides.email || `individual-${id.slice(0, 8)}@example.com`;
  const name = overrides.name || "Individual Test User";
  const accountName = overrides.accountName || `${name} Account`;
  const slug = `individual-${id.slice(0, 8)}`;

  db.prepare(
    `INSERT INTO users (
       id,
       email,
       password,
       name,
       role,
       school_id,
       individual_account_id
     )
     VALUES (?, ?, 'not-used', ?, 'individual', NULL, ?)`,
  ).run(id, email, name, individual_account_id);

  db.prepare(
    `INSERT INTO individual_accounts (
      id,
      user_id,
      slug,
      display_name,
      status,
      plan,
      billing_email,
      timezone,
      country
    ) VALUES (?, ?, ?, ?, 'active', 'starter', ?, 'UTC', 'US')`,
  ).run(individual_account_id, id, slug, accountName, email);

  db.prepare(
    `INSERT INTO individual_profiles (
       user_id,
       individual_account_id,
       display_name,
       timezone,
       country,
       marketing_opt_in
     ) VALUES (?, ?, ?, 'UTC', 'US', 0)`,
  ).run(id, individual_account_id, name);

  const token = jwt.sign({ id }, config.jwtSecret, { expiresIn: "1h" });
  return {
    id,
    email,
    name,
    role: "individual" as const,
    school_id: null,
    individual_account_id,
    token,
  };
}
