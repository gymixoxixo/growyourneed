import type { Knex } from "knex";

async function addColumnIfMissing(
  knex: Knex,
  tableName: string,
  columnName: string,
  addColumn: (tableBuilder: Knex.AlterTableBuilder) => void,
) {
  if (
    (await knex.schema.hasTable(tableName)) &&
    !(await knex.schema.hasColumn(tableName, columnName))
  ) {
    await knex.schema.alterTable(tableName, addColumn);
  }
}

export async function up(knex: Knex): Promise<void> {
  await addColumnIfMissing(knex, "payment_transactions", "refund_amount", (tableBuilder) => {
    tableBuilder.decimal("refund_amount", 12, 2).notNullable().defaultTo(0);
  });
  await addColumnIfMissing(knex, "payment_transactions", "refund_reason", (tableBuilder) => {
    tableBuilder.text("refund_reason").nullable();
  });
  await addColumnIfMissing(knex, "payment_transactions", "refund_provider_id", (tableBuilder) => {
    tableBuilder.text("refund_provider_id").nullable();
  });
  await addColumnIfMissing(knex, "payment_transactions", "refund_payload", (tableBuilder) => {
    tableBuilder.text("refund_payload").nullable();
  });
  await addColumnIfMissing(knex, "payment_transactions", "refunded_at", (tableBuilder) => {
    tableBuilder.timestamp("refunded_at").nullable();
  });

  if (await knex.schema.hasTable("payment_transactions")) {
    await knex.raw(
      "CREATE INDEX IF NOT EXISTS idx_payment_refund_provider ON payment_transactions(refund_provider_id, provider, school_id)",
    );
  }
}

export async function down(knex: Knex): Promise<void> {
  if (await knex.schema.hasTable("payment_transactions")) {
    await knex.raw("DROP INDEX IF EXISTS idx_payment_refund_provider");
  }
}
