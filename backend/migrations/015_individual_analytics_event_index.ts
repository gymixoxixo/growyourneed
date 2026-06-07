import type { Knex } from "knex";

const TABLE_NAME = "analytics_events";
const INDEX_NAME = "idx_analytics_events_individual";
const INDEX_COLUMNS = ["individual_account_id", "created_at"];

export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable(TABLE_NAME))) {
    return;
  }

  await knex.raw("CREATE INDEX IF NOT EXISTS ?? ON ?? (??, ??)", [
    INDEX_NAME,
    TABLE_NAME,
    INDEX_COLUMNS[0],
    INDEX_COLUMNS[1],
  ]);
}

export async function down(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable(TABLE_NAME))) {
    return;
  }

  await knex.raw("DROP INDEX IF EXISTS ??", [INDEX_NAME]);
}
