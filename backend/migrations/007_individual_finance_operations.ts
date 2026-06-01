import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable("finance_invoice_payments"))) {
    await knex.schema.createTable("finance_invoice_payments", (tableBuilder) => {
      tableBuilder.text("id").primary();
      tableBuilder.text("invoice_id").notNullable();
      tableBuilder.text("individual_account_id").notNullable();
      tableBuilder
        .text("entry_type")
        .notNullable()
        .defaultTo("payment");
      tableBuilder.decimal("amount", 14, 2).notNullable();
      tableBuilder.text("currency").notNullable().defaultTo("USD");
      tableBuilder.timestamp("payment_date").notNullable();
      tableBuilder.text("reference").nullable();
      tableBuilder.text("note").nullable();
      tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
      tableBuilder.index(["invoice_id", "payment_date"]);
      tableBuilder.index(["individual_account_id", "payment_date"]);
    });
  }

  if (!(await knex.schema.hasTable("finance_invoice_deliveries"))) {
    await knex.schema.createTable(
      "finance_invoice_deliveries",
      (tableBuilder) => {
        tableBuilder.text("id").primary();
        tableBuilder.text("invoice_id").notNullable();
        tableBuilder.text("individual_account_id").notNullable();
        tableBuilder.text("template_id").nullable();
        tableBuilder.text("recipient_email").notNullable();
        tableBuilder.text("subject").notNullable();
        tableBuilder.text("body_html").notNullable();
        tableBuilder.text("status").notNullable().defaultTo("recorded");
        tableBuilder.text("failure_message").nullable();
        tableBuilder.timestamp("sent_at").nullable();
        tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
        tableBuilder.index(["invoice_id", "created_at"]);
        tableBuilder.index(["individual_account_id", "created_at"]);
      },
    );
  }

  if (!(await knex.schema.hasTable("finance_client_import_runs"))) {
    await knex.schema.createTable(
      "finance_client_import_runs",
      (tableBuilder) => {
        tableBuilder.text("id").primary();
        tableBuilder.text("individual_account_id").notNullable();
        tableBuilder.text("source_name").nullable();
        tableBuilder.text("delimiter").notNullable().defaultTo(",");
        tableBuilder.text("mode").notNullable().defaultTo("skip_existing");
        tableBuilder.integer("total_rows").notNullable().defaultTo(0);
        tableBuilder.integer("imported_count").notNullable().defaultTo(0);
        tableBuilder.integer("updated_count").notNullable().defaultTo(0);
        tableBuilder.integer("skipped_count").notNullable().defaultTo(0);
        tableBuilder.integer("invalid_count").notNullable().defaultTo(0);
        tableBuilder.integer("error_count").notNullable().defaultTo(0);
        tableBuilder.text("summary_json").notNullable().defaultTo("{}");
        tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
        tableBuilder.index(["individual_account_id", "created_at"]);
      },
    );
  }
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("finance_client_import_runs");
  await knex.schema.dropTableIfExists("finance_invoice_deliveries");
  await knex.schema.dropTableIfExists("finance_invoice_payments");
}
