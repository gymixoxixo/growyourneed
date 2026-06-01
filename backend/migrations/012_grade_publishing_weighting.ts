import type { Knex } from "knex";

async function safeAddColumn(
  knex: Knex,
  table: string,
  column: string,
  definer: (tableBuilder: Knex.AlterTableBuilder) => void,
): Promise<void> {
  const exists = await knex.schema.hasColumn(table, column);
  if (!exists) {
    await knex.schema.alterTable(table, (tableBuilder) => definer(tableBuilder));
  }
}

async function safeDropColumn(knex: Knex, table: string, column: string): Promise<void> {
  const exists = await knex.schema.hasColumn(table, column);
  if (exists) {
    await knex.schema.alterTable(table, (tableBuilder) => {
      tableBuilder.dropColumn(column);
    });
  }
}

async function safeCreateTable(
  knex: Knex,
  table: string,
  builder: (tableBuilder: Knex.CreateTableBuilder) => void,
): Promise<void> {
  const exists = await knex.schema.hasTable(table);
  if (!exists) {
    await knex.schema.createTable(table, builder);
  }
}

async function safeDropTable(knex: Knex, table: string): Promise<void> {
  const exists = await knex.schema.hasTable(table);
  if (exists) {
    await knex.schema.dropTable(table);
  }
}

export async function up(knex: Knex): Promise<void> {
  await safeCreateTable(knex, "grade_categories", (tableBuilder) => {
    tableBuilder.text("id").primary();
    tableBuilder.text("school_id").notNullable();
    tableBuilder.text("course_id").nullable().references("id").inTable("courses");
    tableBuilder.text("name").notNullable();
    tableBuilder.float("weight").notNullable().defaultTo(100);
    tableBuilder.text("status").notNullable().defaultTo("active");
    tableBuilder.integer("is_default").notNullable().defaultTo(0);
    tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
    tableBuilder.timestamp("updated_at").defaultTo(knex.fn.now());
  });

  await safeAddColumn(knex, "grades", "grade_category_id", (tableBuilder) =>
    tableBuilder.text("grade_category_id").nullable().references("id").inTable("grade_categories"),
  );
  await safeAddColumn(knex, "grades", "weight", (tableBuilder) =>
    tableBuilder.float("weight").defaultTo(1),
  );
  await safeAddColumn(knex, "grades", "publish_status", (tableBuilder) =>
    tableBuilder.text("publish_status").nullable(),
  );
  await safeAddColumn(knex, "grades", "published_at", (tableBuilder) =>
    tableBuilder.timestamp("published_at").nullable(),
  );
  await safeAddColumn(knex, "grades", "finalized_at", (tableBuilder) =>
    tableBuilder.timestamp("finalized_at").nullable(),
  );

  await knex.raw(
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_grade_categories_unique_name ON grade_categories(school_id, course_id, name)",
  );
  await knex.raw(
    "CREATE INDEX IF NOT EXISTS idx_grade_categories_school ON grade_categories(school_id)",
  );
  await knex.raw(
    "CREATE INDEX IF NOT EXISTS idx_grade_categories_course ON grade_categories(course_id, school_id)",
  );
  await knex.raw(
    "CREATE INDEX IF NOT EXISTS idx_grades_publish_status ON grades(school_id, publish_status)",
  );
  await knex.raw(
    "CREATE INDEX IF NOT EXISTS idx_grades_category ON grades(grade_category_id, school_id)",
  );
}

export async function down(knex: Knex): Promise<void> {
  await safeDropColumn(knex, "grades", "finalized_at");
  await safeDropColumn(knex, "grades", "published_at");
  await safeDropColumn(knex, "grades", "publish_status");
  await safeDropColumn(knex, "grades", "weight");
  await safeDropColumn(knex, "grades", "grade_category_id");
  await safeDropTable(knex, "grade_categories");
}
