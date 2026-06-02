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
  await safeCreateTable(knex, "exam_attendees", (table) => {
    table.text("id").primary();
    table.text("exam_id").notNullable().references("id").inTable("exams").onDelete("CASCADE");
    table.text("student_id").notNullable().references("id").inTable("students");
    table.text("attendance_status").notNullable().defaultTo("registered");
    table.text("seat_number").nullable();
    table.text("room").nullable();
    table.text("notes").nullable();
    table.text("school_id").notNullable();
    table.timestamp("created_at").defaultTo(knex.fn.now());
    table.timestamp("updated_at").defaultTo(knex.fn.now());
    table.unique(["exam_id", "student_id", "school_id"]);
  });

  await safeAddColumn(knex, "exam_results", "publish_status", (table) =>
    table.text("publish_status").nullable(),
  );
  await safeAddColumn(knex, "exam_results", "published_at", (table) =>
    table.timestamp("published_at").nullable(),
  );

  await knex.raw(
    "CREATE INDEX IF NOT EXISTS idx_exam_attendees_exam ON exam_attendees(exam_id, school_id)",
  );
  await knex.raw(
    "CREATE INDEX IF NOT EXISTS idx_exam_attendees_student ON exam_attendees(student_id, school_id)",
  );
  await knex.raw(
    "CREATE INDEX IF NOT EXISTS idx_exam_attendees_school ON exam_attendees(school_id)",
  );
  await knex.raw(
    "CREATE INDEX IF NOT EXISTS idx_exam_results_publish_status ON exam_results(school_id, publish_status)",
  );
  await knex.raw(
    "CREATE INDEX IF NOT EXISTS idx_exam_results_student_publish ON exam_results(student_id, school_id, publish_status)",
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw("DROP INDEX IF EXISTS idx_exam_results_student_publish");
  await knex.raw("DROP INDEX IF EXISTS idx_exam_results_publish_status");
  await knex.raw("DROP INDEX IF EXISTS idx_exam_attendees_school");
  await knex.raw("DROP INDEX IF EXISTS idx_exam_attendees_student");
  await knex.raw("DROP INDEX IF EXISTS idx_exam_attendees_exam");
  await safeDropColumn(knex, "exam_results", "published_at");
  await safeDropColumn(knex, "exam_results", "publish_status");
  await safeDropTable(knex, "exam_attendees");
}
