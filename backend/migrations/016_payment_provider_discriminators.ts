import type { Knex } from "knex";

async function addTextColumnIfMissing(
  knex: Knex,
  tableName: string,
  columnName: string,
  nullable = true,
): Promise<void> {
  if (!(await knex.schema.hasTable(tableName))) {
    return;
  }

  if (await knex.schema.hasColumn(tableName, columnName)) {
    return;
  }

  await knex.schema.alterTable(tableName, (tableBuilder) => {
    const column = tableBuilder.text(columnName);
    if (!nullable) {
      column.notNullable().defaultTo("stripe");
    }
  });
}

export async function up(knex: Knex): Promise<void> {
  await addTextColumnIfMissing(knex, "billing_invoices", "provider", false);
  await addTextColumnIfMissing(knex, "billing_payment_methods", "provider", false);
  await addTextColumnIfMissing(knex, "payment_transactions", "provider");
  await addTextColumnIfMissing(knex, "payment_transactions", "provider_payment_id");
  await addTextColumnIfMissing(knex, "payment_transactions", "checkout_url");
  await addTextColumnIfMissing(knex, "payment_transactions", "provider_payload");

  if (
    (await knex.schema.hasTable("payment_transactions")) &&
    !(await knex.schema.hasColumn("payment_transactions", "updated_at"))
  ) {
    await knex.schema.alterTable("payment_transactions", (tableBuilder) => {
      tableBuilder.timestamp("updated_at").nullable();
    });
  }

  if (await knex.schema.hasTable("payment_transactions")) {
    await knex.schema.raw(
      "CREATE INDEX IF NOT EXISTS idx_payment_provider ON payment_transactions(provider, status, school_id)",
    );
  }

  if (await knex.schema.hasTable("billing_invoices")) {
    await knex.schema.raw(
      "CREATE INDEX IF NOT EXISTS idx_billing_invoices_provider ON billing_invoices(provider, provider_invoice_id)",
    );
  }

  if (await knex.schema.hasTable("billing_payment_methods")) {
    await knex.schema.raw(
      "CREATE INDEX IF NOT EXISTS idx_billing_pm_provider ON billing_payment_methods(provider, provider_payment_method_id)",
    );
  }
}

export async function down(knex: Knex): Promise<void> {
  if (await knex.schema.hasTable("payment_transactions")) {
    await knex.schema.raw("DROP INDEX IF EXISTS idx_payment_provider");
  }

  if (await knex.schema.hasTable("billing_invoices")) {
    await knex.schema.raw("DROP INDEX IF EXISTS idx_billing_invoices_provider");
  }

  if (await knex.schema.hasTable("billing_payment_methods")) {
    await knex.schema.raw("DROP INDEX IF EXISTS idx_billing_pm_provider");
  }
}
