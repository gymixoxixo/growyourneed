import type { Knex } from "knex";

async function hasTableAndColumn(knex: Knex, table: string, column: string): Promise<boolean> {
  if (!(await knex.schema.hasTable(table))) {
    return false;
  }

  return knex.schema.hasColumn(table, column);
}

export async function up(knex: Knex): Promise<void> {
  if (!(await hasTableAndColumn(knex, "uploaded_files", "school_id"))) {
    return;
  }

  await knex.schema.alterTable("uploaded_files", (tableBuilder) => {
    tableBuilder.text("school_id").nullable().alter();
  });

  await knex.raw(
    `UPDATE uploaded_files
     SET school_id = NULL,
         owner_id = CASE
           WHEN uploaded_by IS NOT NULL
                AND (owner_id IS NULL OR owner_id = '' OR owner_id = 'platform')
             THEN uploaded_by
           ELSE owner_id
         END
     WHERE owner_type = 'provider'`,
  );

  await knex.raw(
    `UPDATE uploaded_files
     SET school_id = NULL
     WHERE owner_type = 'individual'
        OR individual_account_id IS NOT NULL`,
  );
}

export async function down(): Promise<void> {
  return;
}
