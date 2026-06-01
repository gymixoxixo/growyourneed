import type { Knex } from "knex";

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
  await safeCreateTable(knex, "guardian_student_relationships", (tableBuilder) => {
    tableBuilder.text("id").primary();
    tableBuilder.text("school_id").notNullable();
    tableBuilder.text("student_id").notNullable().references("id").inTable("students");
    tableBuilder.text("guardian_user_id").nullable().references("id").inTable("users");
    tableBuilder.text("guardian_email").notNullable();
    tableBuilder.text("guardian_name").nullable();
    tableBuilder.text("relationship").defaultTo("guardian");
    tableBuilder.text("custody_type").defaultTo("unspecified");
    tableBuilder.integer("can_view_profile").defaultTo(1);
    tableBuilder.integer("can_view_attendance").defaultTo(1);
    tableBuilder.integer("can_view_grades").defaultTo(1);
    tableBuilder.integer("can_view_schedule").defaultTo(1);
    tableBuilder.integer("can_message").defaultTo(1);
    tableBuilder.integer("can_view_assignments").defaultTo(1);
    tableBuilder.integer("can_view_exams").defaultTo(1);
    tableBuilder.integer("can_view_billing").defaultTo(1);
    tableBuilder.integer("can_sign_forms").defaultTo(1);
    tableBuilder.integer("can_view_medical").defaultTo(1);
    tableBuilder.integer("can_view_transport").defaultTo(1);
    tableBuilder.integer("can_submit_absences").defaultTo(1);
    tableBuilder.integer("can_view_behavior").defaultTo(1);
    tableBuilder.integer("can_view_achievements").defaultTo(1);
    tableBuilder.integer("can_pickup").defaultTo(0);
    tableBuilder.integer("pickup_authorized").defaultTo(0);
    tableBuilder.integer("emergency_contact").defaultTo(0);
    tableBuilder.integer("is_primary").defaultTo(0);
    tableBuilder.text("status").defaultTo("active");
    tableBuilder.timestamp("starts_at").nullable();
    tableBuilder.timestamp("ends_at").nullable();
    tableBuilder.text("notes").nullable();
    tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
    tableBuilder.timestamp("updated_at").defaultTo(knex.fn.now());
  });

  await knex.raw(
    "CREATE UNIQUE INDEX IF NOT EXISTS idx_guardian_relationships_unique_email ON guardian_student_relationships(school_id, student_id, guardian_email)",
  );
  await knex.raw(
    "CREATE INDEX IF NOT EXISTS idx_guardian_relationships_school ON guardian_student_relationships(school_id)",
  );
  await knex.raw(
    "CREATE INDEX IF NOT EXISTS idx_guardian_relationships_student ON guardian_student_relationships(student_id, school_id)",
  );
  await knex.raw(
    "CREATE INDEX IF NOT EXISTS idx_guardian_relationships_user ON guardian_student_relationships(guardian_user_id, school_id)",
  );
  await knex.raw(
    "CREATE INDEX IF NOT EXISTS idx_guardian_relationships_email ON guardian_student_relationships(guardian_email, school_id)",
  );

  await knex.raw(`
    INSERT INTO guardian_student_relationships (
      id,
      school_id,
      student_id,
      guardian_user_id,
      guardian_email,
      guardian_name,
      relationship,
      custody_type,
      can_view_profile,
      can_view_attendance,
      can_view_grades,
      can_view_schedule,
      can_message,
      can_view_assignments,
      can_view_exams,
      can_view_billing,
      can_sign_forms,
      can_view_medical,
      can_view_transport,
      can_submit_absences,
      can_view_behavior,
      can_view_achievements,
      can_pickup,
      pickup_authorized,
      emergency_contact,
      is_primary,
      status
    )
    SELECT
      'legacy-' || s.id || '-' || u.id,
      s.school_id,
      s.id,
      u.id,
      lower(trim(s.parent_email)),
      COALESCE(s.parent_name, u.name),
      'parent',
      'unspecified',
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      0,
      0,
      0,
      1,
      'active'
    FROM students s
    INNER JOIN users u
      ON lower(u.email) = lower(trim(s.parent_email))
     AND u.school_id = s.school_id
     AND u.role = 'parent'
    WHERE s.parent_email IS NOT NULL
      AND trim(s.parent_email) != ''
    ON CONFLICT (school_id, student_id, guardian_email) DO NOTHING
  `);
}

export async function down(knex: Knex): Promise<void> {
  await safeDropTable(knex, "guardian_student_relationships");
}
