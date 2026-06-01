import type { Knex } from "knex";

async function hasTable(knex: Knex, table: string): Promise<boolean> {
  return knex.schema.hasTable(table);
}

export async function up(knex: Knex): Promise<void> {
  if (await hasTable(knex, "schedule")) {
    await knex.raw(
      "CREATE INDEX IF NOT EXISTS idx_schedule_teacher_day ON schedule(school_id, teacher_id, day_of_week)",
    );
    await knex.raw(
      "CREATE INDEX IF NOT EXISTS idx_schedule_room_day ON schedule(school_id, room, day_of_week)",
    );
  }

  if (await hasTable(knex, "timetable_slots")) {
    await knex.raw(
      "CREATE INDEX IF NOT EXISTS idx_timetable_teacher_day ON timetable_slots(school_id, teacher_id, day_of_week)",
    );
    await knex.raw(
      "CREATE INDEX IF NOT EXISTS idx_timetable_room_day ON timetable_slots(school_id, room, day_of_week)",
    );
    await knex.raw(
      "CREATE INDEX IF NOT EXISTS idx_timetable_course_day ON timetable_slots(school_id, course_id, day_of_week)",
    );
  }
}

export async function down(knex: Knex): Promise<void> {
  if (await hasTable(knex, "timetable_slots")) {
    await knex.raw("DROP INDEX IF EXISTS idx_timetable_course_day");
    await knex.raw("DROP INDEX IF EXISTS idx_timetable_room_day");
    await knex.raw("DROP INDEX IF EXISTS idx_timetable_teacher_day");
  }

  if (await hasTable(knex, "schedule")) {
    await knex.raw("DROP INDEX IF EXISTS idx_schedule_room_day");
    await knex.raw("DROP INDEX IF EXISTS idx_schedule_teacher_day");
  }
}
