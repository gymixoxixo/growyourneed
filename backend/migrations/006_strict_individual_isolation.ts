import type { Knex } from "knex";

const dualOwnedTables = [
  "audit_logs",
  "notifications",
  "documents",
  "support_tickets",
  "conversations",
  "chat_messages",
  "training_sources",
  "training_jobs",
  "document_chunks",
  "chat_feedback",
  "knowledge_entities",
  "entity_relations",
  "document_summaries",
  "search_analytics",
  "uploaded_files",
  "account_billing_events",
  "billing_customers",
  "billing_subscriptions",
  "billing_invoices",
  "billing_payment_methods",
  "billing_webhook_events",
  "session_registry",
] as const;

const individualAccountSubquery = "(SELECT id FROM individual_accounts)";

export async function up(knex: Knex): Promise<void> {
  if (await knex.schema.hasTable("users")) {
    await knex.raw(
      `UPDATE users
       SET individual_account_id = CASE
             WHEN (individual_account_id IS NULL OR individual_account_id = '')
                  AND school_id IN ${individualAccountSubquery}
               THEN school_id
             ELSE individual_account_id
           END,
           school_id = NULL
       WHERE role = 'individual'
         AND (
           (individual_account_id IS NOT NULL AND individual_account_id != '')
           OR school_id IN ${individualAccountSubquery}
         )`,
    );
  }

  for (const table of dualOwnedTables) {
    if (!(await knex.schema.hasTable(table))) {
      continue;
    }

    await knex.raw(
      `UPDATE ${table}
       SET individual_account_id = CASE
             WHEN (individual_account_id IS NULL OR individual_account_id = '')
                  AND school_id IN ${individualAccountSubquery}
               THEN school_id
             ELSE individual_account_id
           END,
           school_id = NULL
       WHERE (
         (individual_account_id IS NOT NULL AND individual_account_id != '')
         OR school_id IN ${individualAccountSubquery}
       )`,
    );
  }
}

export async function down(): Promise<void> {
  // Data repair migration: no automatic rollback.
}
