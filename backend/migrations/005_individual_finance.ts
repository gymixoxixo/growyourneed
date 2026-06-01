import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable("finance_clients"))) {
    await knex.schema.createTable("finance_clients", (tableBuilder) => {
      tableBuilder.text("id").primary();
      tableBuilder.text("individual_account_id").nullable();
      tableBuilder.text("name").notNullable();
      tableBuilder.text("email").nullable();
      tableBuilder.text("phone").nullable();
      tableBuilder.text("billing_address_json").notNullable().defaultTo("{}");
      tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
      tableBuilder.timestamp("updated_at").defaultTo(knex.fn.now());
      tableBuilder.index(["individual_account_id", "created_at"]);
    });
  }

  if (!(await knex.schema.hasTable("finance_invoices"))) {
    await knex.schema.createTable("finance_invoices", (tableBuilder) => {
      tableBuilder.text("id").primary();
      tableBuilder.text("invoice_number").notNullable();
      tableBuilder.text("client_id").nullable();
      tableBuilder.text("individual_account_id").nullable();
      tableBuilder.text("status").notNullable().defaultTo("draft");
      tableBuilder.decimal("total_amount", 14, 2).nullable();
      tableBuilder.text("currency").notNullable().defaultTo("USD");
      tableBuilder.date("due_date").nullable();
      tableBuilder.text("metadata_json").notNullable().defaultTo("{}");
      tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
      tableBuilder.timestamp("updated_at").defaultTo(knex.fn.now());
      tableBuilder.index(["individual_account_id", "created_at"]);
      tableBuilder.index(["client_id"]);
    });
  }

  if (!(await knex.schema.hasTable("finance_invoice_line_items"))) {
    await knex.schema.createTable(
      "finance_invoice_line_items",
      (tableBuilder) => {
        tableBuilder.text("id").primary();
        tableBuilder.text("invoice_id").notNullable();
        tableBuilder.text("description").notNullable();
        tableBuilder.decimal("quantity", 14, 4).notNullable().defaultTo(1);
        tableBuilder.decimal("unit_amount", 14, 2).notNullable().defaultTo(0);
        tableBuilder.decimal("tax_amount", 14, 2).notNullable().defaultTo(0);
        tableBuilder.decimal("line_total", 14, 2).notNullable().defaultTo(0);
        tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
        tableBuilder.index(["invoice_id"]);
      },
    );
  }

  if (!(await knex.schema.hasTable("finance_templates"))) {
    await knex.schema.createTable("finance_templates", (tableBuilder) => {
      tableBuilder.text("id").primary();
      tableBuilder.text("individual_account_id").nullable();
      tableBuilder.text("name").notNullable();
      tableBuilder.text("subject").nullable();
      tableBuilder.text("body_html").nullable();
      tableBuilder.text("template_json").nullable();
      tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
      tableBuilder.index(["individual_account_id"]);
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("finance_templates");
  await knex.schema.dropTableIfExists("finance_invoice_line_items");
  await knex.schema.dropTableIfExists("finance_invoices");
  await knex.schema.dropTableIfExists("finance_clients");
}
