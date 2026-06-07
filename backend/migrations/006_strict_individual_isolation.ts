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

async function safeAddColumn(
  knex: Knex,
  table: string,
  column: string,
  definer: (tableBuilder: Knex.AlterTableBuilder) => void,
): Promise<void> {
  if (!(await knex.schema.hasTable(table))) {
    return;
  }

  if (await knex.schema.hasColumn(table, column)) {
    return;
  }

  await knex.schema.alterTable(table, (tableBuilder) => definer(tableBuilder));
}

async function hasColumns(
  knex: Knex,
  table: string,
  columns: readonly string[],
): Promise<boolean> {
  if (!(await knex.schema.hasTable(table))) {
    return false;
  }

  for (const column of columns) {
    if (!(await knex.schema.hasColumn(table, column))) {
      return false;
    }
  }

  return true;
}

async function ensureIndividualIdentityTables(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable("individual_accounts"))) {
    await knex.schema.createTable("individual_accounts", (tableBuilder) => {
      tableBuilder.text("id").primary();
      tableBuilder.text("user_id").notNullable().unique();
      tableBuilder.text("slug").notNullable().unique();
      tableBuilder.text("display_name").notNullable();
      tableBuilder.text("status").notNullable().defaultTo("active");
      tableBuilder.text("plan").notNullable().defaultTo("starter");
      tableBuilder.text("billing_email").notNullable();
      tableBuilder.text("timezone").notNullable().defaultTo("UTC");
      tableBuilder.text("country").nullable();
      tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
      tableBuilder.timestamp("updated_at").defaultTo(knex.fn.now());
      tableBuilder.foreign("user_id").references("users.id").onDelete("CASCADE");
      tableBuilder.index(["plan", "status"]);
    });
  }

  if (!(await knex.schema.hasTable("individual_profiles"))) {
    await knex.schema.createTable("individual_profiles", (tableBuilder) => {
      tableBuilder.text("user_id").primary();
      tableBuilder.text("individual_account_id").notNullable().unique();
      tableBuilder.text("display_name").nullable();
      tableBuilder.text("timezone").nullable();
      tableBuilder.text("country").nullable();
      tableBuilder.integer("marketing_opt_in").notNullable().defaultTo(0);
      tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
      tableBuilder.timestamp("updated_at").defaultTo(knex.fn.now());
      tableBuilder.foreign("user_id").references("users.id").onDelete("CASCADE");
      tableBuilder
        .foreign("individual_account_id")
        .references("individual_accounts.id")
        .onDelete("CASCADE");
      tableBuilder.index(["individual_account_id"]);
    });
  }
}

async function ensureIndividualOwnershipColumns(knex: Knex): Promise<void> {
  await safeAddColumn(knex, "users", "individual_account_id", (tableBuilder) =>
    tableBuilder.text("individual_account_id").nullable(),
  );

  if (
    (await knex.schema.hasTable("users")) &&
    (await knex.schema.hasColumn("users", "school_id"))
  ) {
    await knex.schema.alterTable("users", (tableBuilder) => {
      tableBuilder.text("school_id").nullable().alter();
    });
  }

  for (const table of dualOwnedTables) {
    await safeAddColumn(knex, table, "individual_account_id", (tableBuilder) =>
      tableBuilder.text("individual_account_id").nullable(),
    );
  }
}

async function normalizeIndividualOwnership(
  knex: Knex,
  table: string,
): Promise<void> {
  if (!(await hasColumns(knex, table, ["school_id", "individual_account_id"]))) {
    return;
  }

  await knex.raw(
    `UPDATE ??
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
    [table],
  );
}

export async function up(knex: Knex): Promise<void> {
  await ensureIndividualIdentityTables(knex);
  await ensureIndividualOwnershipColumns(knex);

  if (await hasColumns(knex, "users", ["school_id", "individual_account_id"])) {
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
    await normalizeIndividualOwnership(knex, table);
  }
}

export async function down(): Promise<void> {
  // Data repair migration: no automatic rollback.
}
