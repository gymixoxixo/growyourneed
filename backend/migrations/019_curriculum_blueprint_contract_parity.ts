import type { Knex } from "knex";

async function safeAddColumn(
  knex: Knex,
  table: string,
  column: string,
  definer: (tableBuilder: Knex.AlterTableBuilder) => void,
): Promise<void> {
  if (!(await knex.schema.hasTable(table)) || (await knex.schema.hasColumn(table, column))) {
    return;
  }

  await knex.schema.alterTable(table, (tableBuilder) => definer(tableBuilder));
}

export async function up(knex: Knex): Promise<void> {
  await safeAddColumn(knex, "curriculum_blueprints", "academic_year", (tableBuilder) =>
    tableBuilder.text("academic_year").nullable(),
  );
  await safeAddColumn(knex, "curriculum_blueprints", "units_json", (tableBuilder) =>
    tableBuilder.text("units_json").notNullable().defaultTo("[]"),
  );
  await safeAddColumn(knex, "curriculum_blueprints", "is_shared", (tableBuilder) =>
    tableBuilder.integer("is_shared").notNullable().defaultTo(0),
  );

  if (!(await knex.schema.hasTable("curriculum_blueprints"))) {
    return;
  }

  await knex.raw(
    `UPDATE curriculum_blueprints
        SET units_json = COALESCE(NULLIF(units_json, ''), lessons_json, '[]')
      WHERE units_json IS NULL
         OR units_json = ''`,
  );
  await knex.raw(
    `UPDATE curriculum_blueprints
        SET is_shared = CASE WHEN status = 'shared' THEN 1 ELSE COALESCE(is_shared, 0) END
      WHERE is_shared IS NULL
         OR status = 'shared'`,
  );
}

export async function down(): Promise<void> {
  return;
}
