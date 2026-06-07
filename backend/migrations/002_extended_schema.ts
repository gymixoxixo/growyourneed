import type { Knex } from "knex";

/**
 * Migration 002 – Extended Schema
 * Adds all tables that exist in backend/db.ts but were missing from migration 001,
 * plus adds columns that were added via ALTER TABLE in db.ts at runtime.
 *
 * Dependency order:
 *  Phase A – tables that only reference tables from migration 001
 *  Phase B – tables that reference tables created in Phase A
 */

// ─────────────────────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────────────────────

/** Add a column only if it doesn't already exist (idempotent alter). */
async function safeAddColumn(
  knex: Knex,
  table: string,
  column: string,
  definer: (col: Knex.AlterTableBuilder) => void,
): Promise<void> {
  const tableExists = await knex.schema.hasTable(table);
  if (!tableExists) {
    return;
  }

  const exists = await knex.schema.hasColumn(table, column);
  if (!exists) {
    await knex.schema.alterTable(table, (t) => definer(t));
  }
}

export async function up(knex: Knex): Promise<void> {
  // ── Column additions to existing tables ──────────────────────────────────
  await safeAddColumn(knex, "documents", "file_url", (t) =>
    t.text("file_url").nullable(),
  );
  await safeAddColumn(knex, "documents", "uploaded_by", (t) =>
    t.text("uploaded_by").nullable(),
  );
  await safeAddColumn(knex, "documents", "chunk_count", (t) =>
    t.integer("chunk_count").defaultTo(0),
  );
  await safeAddColumn(knex, "documents", "embedded", (t) =>
    t.integer("embedded").defaultTo(0),
  );
  await safeAddColumn(knex, "inquiries", "source", (t) =>
    t.text("source").nullable(),
  );
  await safeAddColumn(knex, "users", "avatar_url", (t) =>
    t.text("avatar_url").nullable(),
  );
  await safeAddColumn(knex, "users", "password_reset_token", (t) =>
    t.text("password_reset_token").nullable(),
  );
  await safeAddColumn(knex, "users", "password_reset_expires", (t) =>
    t.timestamp("password_reset_expires").nullable(),
  );
  await safeAddColumn(knex, "users", "email_verified", (t) =>
    t.integer("email_verified").defaultTo(0),
  );
  await safeAddColumn(knex, "users", "refresh_token", (t) =>
    t.text("refresh_token").nullable(),
  );
  await safeAddColumn(knex, "notifications", "link", (t) =>
    t.text("link").nullable(),
  );
  await safeAddColumn(knex, "invoices", "deleted_at", (t) =>
    t.timestamp("deleted_at").nullable(),
  );
  await safeAddColumn(knex, "payroll", "deleted_at", (t) =>
    t.timestamp("deleted_at").nullable(),
  );
  await safeAddColumn(knex, "training_jobs", "model_name", (t) =>
    t.text("model_name").nullable(),
  );
  await safeAddColumn(knex, "chat_messages", "confidence_json", (t) =>
    t.text("confidence_json").nullable(),
  );
  await safeAddColumn(knex, "chat_messages", "citations_json", (t) =>
    t.text("citations_json").nullable(),
  );
  await safeAddColumn(knex, "chat_messages", "search_method", (t) =>
    t.text("search_method").nullable(),
  );
  await safeAddColumn(knex, "chat_messages", "attachment_json", (t) =>
    t.text("attachment_json").nullable(),
  );
  await safeAddColumn(knex, "grades", "score", (t) =>
    t.float("score").nullable(),
  );

  // ═══════════════════════════════════════════════════════════════════════════
  // PHASE A – tables that only depend on migration-001 tables
  // ═══════════════════════════════════════════════════════════════════════════

  // ── Certificate Templates ─────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("certificate_templates"))) {
    await knex.schema.createTable("certificate_templates", (t) => {
      t.text("id").primary();
      t.text("name").notNullable();
      t.text("type").defaultTo("completion");
      t.text("description").nullable();
      t.text("content").nullable();
      t.integer("is_default").defaultTo(0);
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
    });
  }

  // ── Badge Awards ──────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("badge_awards"))) {
    await knex.schema.createTable("badge_awards", (t) => {
      t.text("id").primary();
      t.text("badge_id").notNullable().references("id").inTable("badges");
      t.text("student_id").notNullable().references("id").inTable("students");
      t.text("awarded_by").notNullable().references("id").inTable("users");
      t.text("note").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.index("school_id");
      t.index("student_id");
      t.index("badge_id");
    });
  }

  // ── Backups ───────────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("backups"))) {
    await knex.schema.createTable("backups", (t) => {
      t.text("id").primary();
      t.text("name").notNullable();
      t.text("type").defaultTo("full");
      t.text("file_path").notNullable();
      t.integer("size_bytes").defaultTo(0);
      t.text("status").defaultTo("completed");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.index("school_id");
    });
  }

  // ── Parent Absence Reports ────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("parent_absence_reports"))) {
    await knex.schema.createTable("parent_absence_reports", (t) => {
      t.text("id").primary();
      t.text("student_id").notNullable().references("id").inTable("students");
      t.text("parent_id").notNullable().references("id").inTable("users");
      t.text("absence_date").notNullable();
      t.text("reason").notNullable();
      t.text("notes").nullable();
      t.text("status").defaultTo("pending");
      t.text("confirmed_by").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
      t.index("student_id");
      t.index("absence_date");
    });
  }

  // ── Conference Slots ──────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("conference_slots"))) {
    await knex.schema.createTable("conference_slots", (t) => {
      t.text("id").primary();
      t.text("teacher_id").notNullable().references("id").inTable("users");
      t.text("slot_date").notNullable();
      t.text("start_time").notNullable();
      t.text("end_time").notNullable();
      t.integer("duration_minutes").defaultTo(15);
      t.text("status").defaultTo("available");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
      t.index("teacher_id");
      t.index("slot_date");
    });
  }

  // ── Permission Forms ──────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("permission_forms"))) {
    await knex.schema.createTable("permission_forms", (t) => {
      t.text("id").primary();
      t.text("title").notNullable();
      t.text("description").nullable();
      t.text("due_date").nullable();
      t.text("target_grade").nullable();
      t.text("status").defaultTo("active");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
    });
  }

  // ── Volunteer Opportunities ───────────────────────────────────────────────
  if (!(await knex.schema.hasTable("volunteer_opportunities"))) {
    await knex.schema.createTable("volunteer_opportunities", (t) => {
      t.text("id").primary();
      t.text("title").notNullable();
      t.text("description").nullable();
      t.text("event_date").notNullable();
      t.text("start_time").nullable();
      t.text("end_time").nullable();
      t.text("location").nullable();
      t.integer("max_volunteers").defaultTo(10);
      t.integer("signed_up").defaultTo(0);
      t.text("status").defaultTo("open");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
    });
  }

  // ── Document Chunks ───────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("document_chunks"))) {
    await knex.schema.createTable("document_chunks", (t) => {
      t.text("id").primary();
      t.text("document_id")
        .notNullable()
        .references("id")
        .inTable("documents")
        .onDelete("CASCADE");
      t.integer("chunk_index").notNullable();
      t.text("content").notNullable();
      t.text("embedding").nullable();
      t.integer("token_count").defaultTo(0);
      t.text("chunk_type").defaultTo("text");
      t.text("metadata").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.index("document_id");
      t.index("school_id");
    });
  }

  // ── Training Jobs ─────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("training_jobs"))) {
    await knex.schema.createTable("training_jobs", (t) => {
      t.text("id").primary();
      t.text("school_id").notNullable();
      t.text("status").notNullable().defaultTo("pending");
      t.integer("total_docs").defaultTo(0);
      t.integer("processed_docs").defaultTo(0);
      t.integer("total_chunks").defaultTo(0);
      t.integer("embedded_chunks").defaultTo(0);
      t.text("error_message").nullable();
      t.text("started_by").references("id").inTable("users").nullable();
      t.text("model_name").nullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("completed_at").nullable();
      t.index("school_id");
    });
  }

  // ── Training Sources ──────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("training_sources"))) {
    await knex.schema.createTable("training_sources", (t) => {
      t.text("id").primary();
      t.text("school_id").notNullable();
      t.text("source_type").notNullable();
      t.text("title").notNullable();
      t.text("content").nullable();
      t.text("url").nullable();
      t.text("question").nullable();
      t.text("answer").nullable();
      t.text("status").defaultTo("active");
      t.integer("chunk_count").defaultTo(0);
      t.integer("embedded").defaultTo(0);
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
    });
  }

  // ── Chat Feedback ─────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("chat_feedback"))) {
    await knex.schema.createTable("chat_feedback", (t) => {
      t.text("id").primary();
      t.text("message_id").notNullable();
      t.text("conversation_id").nullable();
      t.text("user_id").notNullable().references("id").inTable("users");
      t.text("school_id").notNullable();
      t.text("rating").notNullable();
      t.text("comment").nullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.index("conversation_id");
      t.index("school_id");
    });
  }

  // ── Knowledge Entities ────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("knowledge_entities"))) {
    await knex.schema.createTable("knowledge_entities", (t) => {
      t.text("id").primary();
      t.text("school_id").notNullable();
      t.text("name").notNullable();
      t.text("entity_type").notNullable();
      t.text("description").nullable();
      t.text("source_document_id")
        .nullable()
        .references("id")
        .inTable("documents")
        .onDelete("SET NULL");
      t.integer("mentions").defaultTo(1);
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
    });
  }

  // ── Document Summaries ────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("document_summaries"))) {
    await knex.schema.createTable("document_summaries", (t) => {
      t.text("id").primary();
      t.text("document_id")
        .notNullable()
        .unique()
        .references("id")
        .inTable("documents")
        .onDelete("CASCADE");
      t.text("school_id").notNullable();
      t.text("summary").notNullable();
      t.text("key_topics").nullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.index("school_id");
    });
  }

  // ── Search Analytics ──────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("search_analytics"))) {
    await knex.schema.createTable("search_analytics", (t) => {
      t.text("id").primary();
      t.text("school_id").notNullable();
      t.text("query").notNullable();
      t.integer("results_count").defaultTo(0);
      t.float("top_score").nullable();
      t.text("search_method").nullable();
      t.integer("response_time_ms").nullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.index("school_id");
    });
  }

  // ── Exams ─────────────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("exams"))) {
    await knex.schema.createTable("exams", (t) => {
      t.text("id").primary();
      t.text("title").notNullable();
      t.text("course_id").nullable().references("id").inTable("courses");
      t.text("exam_type").defaultTo("midterm");
      t.text("date").notNullable();
      t.text("start_time").notNullable();
      t.text("end_time").notNullable();
      t.text("room").nullable();
      t.float("max_marks").defaultTo(100);
      t.float("passing_marks").defaultTo(40);
      t.text("status").defaultTo("scheduled");
      t.text("instructions").nullable();
      t.text("invigilator_id").nullable().references("id").inTable("users");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
      t.index("course_id");
      t.index("date");
    });
  }

  // ── Library Books ─────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("library_books"))) {
    await knex.schema.createTable("library_books", (t) => {
      t.text("id").primary();
      t.text("title").notNullable();
      t.text("author").nullable();
      t.text("isbn").nullable();
      t.text("category").nullable();
      t.text("publisher").nullable();
      t.integer("year_published").nullable();
      t.integer("total_copies").defaultTo(1);
      t.integer("available_copies").defaultTo(1);
      t.text("location").nullable();
      t.text("status").defaultTo("available");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
      t.index("isbn");
    });
  }

  // ── School Events ──────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("school_events"))) {
    await knex.schema.createTable("school_events", (t) => {
      t.text("id").primary();
      t.text("title").notNullable();
      t.text("description").nullable();
      t.text("event_type").defaultTo("academic");
      t.text("start_date").notNullable();
      t.text("end_date").nullable();
      t.text("start_time").nullable();
      t.text("end_time").nullable();
      t.text("location").nullable();
      t.text("organizer_id").nullable().references("id").inTable("users");
      t.text("target_audience").defaultTo("all");
      t.integer("is_holiday").defaultTo(0);
      t.text("color").defaultTo("#4F46E5");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
      t.index("start_date");
    });
  }

  // ── Discipline Records ────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("discipline_records"))) {
    await knex.schema.createTable("discipline_records", (t) => {
      t.text("id").primary();
      t.text("student_id").notNullable().references("id").inTable("students");
      t.text("incident_type").defaultTo("minor");
      t.text("category").defaultTo("behavioral");
      t.text("title").notNullable();
      t.text("description").nullable();
      t.text("action_taken").nullable();
      t.text("reported_by").nullable().references("id").inTable("users");
      t.text("date").notNullable();
      t.integer("parent_notified").defaultTo(0);
      t.text("status").defaultTo("open");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
      t.index("student_id");
    });
  }

  // ── Report Cards ──────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("report_cards"))) {
    await knex.schema.createTable("report_cards", (t) => {
      t.text("id").primary();
      t.text("student_id").notNullable().references("id").inTable("students");
      t.text("term").notNullable();
      t.text("academic_year").notNullable();
      t.float("gpa").nullable();
      t.float("total_marks").nullable();
      t.float("percentage").nullable();
      t.integer("rank").nullable();
      t.float("attendance_percentage").nullable();
      t.text("teacher_remarks").nullable();
      t.text("principal_remarks").nullable();
      t.text("status").defaultTo("draft");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
      t.index("student_id");
    });
  }

  // ── Visitors ──────────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("visitors"))) {
    await knex.schema.createTable("visitors", (t) => {
      t.text("id").primary();
      t.text("name").notNullable();
      t.text("phone").nullable();
      t.text("email").nullable();
      t.text("purpose").notNullable();
      t.text("visiting_whom").nullable();
      t.text("id_type").nullable();
      t.text("id_number").nullable();
      t.text("check_in").notNullable();
      t.text("check_out").nullable();
      t.text("badge_number").nullable();
      t.text("vehicle_number").nullable();
      t.text("status").defaultTo("checked-in");
      t.text("notes").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
      t.index("status");
    });
  }

  // ── Substitutions ─────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("substitutions"))) {
    await knex.schema.createTable("substitutions", (t) => {
      t.text("id").primary();
      t.text("original_teacher_id")
        .notNullable()
        .references("id")
        .inTable("users");
      t.text("substitute_teacher_id")
        .nullable()
        .references("id")
        .inTable("users");
      t.text("course_id").nullable().references("id").inTable("courses");
      t.text("date").notNullable();
      t.text("start_time").nullable();
      t.text("end_time").nullable();
      t.text("room").nullable();
      t.text("reason").nullable();
      t.text("status").defaultTo("pending");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
      t.index("date");
    });
  }

  // ── Fee Structures ────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("fee_structures"))) {
    await knex.schema.createTable("fee_structures", (t) => {
      t.text("id").primary();
      t.text("name").notNullable();
      t.text("grade").nullable();
      t.float("amount").notNullable();
      t.text("frequency").defaultTo("monthly");
      t.text("category").defaultTo("tuition");
      t.text("academic_year").nullable();
      t.text("status").defaultTo("active");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
    });
  }

  // ── Timetable Slots ───────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("timetable_slots"))) {
    await knex.schema.createTable("timetable_slots", (t) => {
      t.text("id").primary();
      t.text("course_id").nullable().references("id").inTable("courses");
      t.text("teacher_id").nullable().references("id").inTable("users");
      t.text("room").nullable();
      t.text("day_of_week").notNullable();
      t.integer("period").notNullable();
      t.text("start_time").notNullable();
      t.text("end_time").notNullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
      t.index("day_of_week");
    });
  }

  // ── Bulk Notifications ────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("bulk_notifications"))) {
    await knex.schema.createTable("bulk_notifications", (t) => {
      t.text("id").primary();
      t.text("title").notNullable();
      t.text("message").notNullable();
      t.text("channel").notNullable();
      t.text("target_audience").defaultTo("all");
      t.integer("recipient_count").defaultTo(0);
      t.integer("delivered_count").defaultTo(0);
      t.integer("failed_count").defaultTo(0);
      t.text("status").defaultTo("draft");
      t.text("scheduled_at").nullable();
      t.text("sent_at").nullable();
      t.text("created_by").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
    });
  }

  // ── Hostel Rooms ──────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("hostel_rooms"))) {
    await knex.schema.createTable("hostel_rooms", (t) => {
      t.text("id").primary();
      t.text("building_name").notNullable();
      t.text("room_number").notNullable();
      t.integer("floor").defaultTo(0);
      t.text("room_type").defaultTo("shared");
      t.integer("capacity").notNullable().defaultTo(1);
      t.integer("occupied").defaultTo(0);
      t.text("gender").nullable();
      t.text("amenities").nullable();
      t.float("monthly_fee").defaultTo(0);
      t.text("status").defaultTo("available");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
    });
  }

  // ── Custom Forms ──────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("custom_forms"))) {
    await knex.schema.createTable("custom_forms", (t) => {
      t.text("id").primary();
      t.text("title").notNullable();
      t.text("description").nullable();
      t.text("form_type").defaultTo("survey");
      t.text("fields").notNullable();
      t.text("target_audience").defaultTo("all");
      t.integer("is_active").defaultTo(1);
      t.text("starts_at").nullable();
      t.text("ends_at").nullable();
      t.integer("response_count").defaultTo(0);
      t.text("created_by").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
    });
  }

  // ── Alumni ────────────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("alumni"))) {
    await knex.schema.createTable("alumni", (t) => {
      t.text("id").primary();
      t.text("name").notNullable();
      t.text("email").nullable();
      t.text("phone").nullable();
      t.integer("graduation_year").notNullable();
      t.text("degree").nullable();
      t.text("department").nullable();
      t.text("current_company").nullable();
      t.text("current_position").nullable();
      t.text("location").nullable();
      t.text("linkedin_url").nullable();
      t.text("engagement_level").defaultTo("inactive");
      t.float("total_donations").defaultTo(0);
      t.text("notes").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
      t.index("graduation_year");
    });
  }

  // ── Student ID Cards ──────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("student_id_cards"))) {
    await knex.schema.createTable("student_id_cards", (t) => {
      t.text("id").primary();
      t.text("student_id").notNullable().references("id").inTable("students");
      t.text("student_name").notNullable();
      t.text("class_name").nullable();
      t.text("photo_url").nullable();
      t.text("card_number").notNullable();
      t.text("barcode_data").nullable();
      t.text("qr_data").nullable();
      t.text("issue_date").notNullable();
      t.text("expiry_date").notNullable();
      t.text("status").defaultTo("active");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
      t.index("student_id");
    });
  }

  // ── Assets ────────────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("assets"))) {
    await knex.schema.createTable("assets", (t) => {
      t.text("id").primary();
      t.text("name").notNullable();
      t.text("asset_tag").nullable();
      t.text("category").notNullable();
      t.text("brand").nullable();
      t.text("model").nullable();
      t.text("serial_number").nullable();
      t.text("purchase_date").nullable();
      t.float("purchase_cost").nullable();
      t.text("warranty_expiry").nullable();
      t.text("condition").defaultTo("good");
      t.text("assigned_to").nullable();
      t.text("assigned_to_name").nullable();
      t.text("location").nullable();
      t.text("status").defaultTo("available");
      t.text("notes").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
      t.index("assigned_to");
    });
  }

  // ── Academic Years ────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("academic_years"))) {
    await knex.schema.createTable("academic_years", (t) => {
      t.text("id").primary();
      t.text("name").notNullable();
      t.text("start_date").notNullable();
      t.text("end_date").notNullable();
      t.integer("is_current").defaultTo(0);
      t.text("status").defaultTo("active");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
    });
  }

  // ── Lesson Plans ──────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("lesson_plans"))) {
    await knex.schema.createTable("lesson_plans", (t) => {
      t.text("id").primary();
      t.text("title").notNullable();
      t.text("subject").nullable();
      t.text("class_id").nullable().references("id").inTable("classes");
      t.text("teacher_id").notNullable();
      t.text("content").nullable();
      t.text("objectives").nullable();
      t.text("resources").nullable();
      t.text("status").defaultTo("draft");
      t.text("lesson_date").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index(["teacher_id", "school_id"]);
    });
  }

  // ── Meetings ──────────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("meetings"))) {
    await knex.schema.createTable("meetings", (t) => {
      t.text("id").primary();
      t.text("title").notNullable();
      t.text("with_name").nullable();
      t.text("meeting_type").defaultTo("in-person");
      t.text("meeting_date").nullable();
      t.text("start_time").nullable();
      t.integer("duration_minutes").defaultTo(30);
      t.text("location").nullable();
      t.text("video_link").nullable();
      t.text("notes").nullable();
      t.text("teacher_id").notNullable();
      t.text("status").defaultTo("scheduled");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index(["teacher_id", "school_id"]);
    });
  }

  // ── Course Content ────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("course_content"))) {
    await knex.schema.createTable("course_content", (t) => {
      t.text("id").primary();
      t.text("course_id").notNullable().references("id").inTable("courses");
      t.text("teacher_id").notNullable().references("id").inTable("users");
      t.text("title").notNullable();
      t.text("content_type").notNullable();
      t.text("file_url").nullable();
      t.text("description").nullable();
      t.integer("order_index").defaultTo(0);
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index(["course_id", "school_id"]);
    });
  }

  // ── Portfolio Items ───────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("portfolio_items"))) {
    await knex.schema.createTable("portfolio_items", (t) => {
      t.text("id").primary();
      t.text("student_id").notNullable().references("id").inTable("students");
      t.text("title").notNullable();
      t.text("description").nullable();
      t.text("category").notNullable();
      t.text("file_url").nullable();
      t.text("achievement_date").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index(["student_id", "school_id"]);
    });
  }

  // ── Practice Quizzes ──────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("practice_quizzes"))) {
    await knex.schema.createTable("practice_quizzes", (t) => {
      t.text("id").primary();
      t.text("course_id").notNullable().references("id").inTable("courses");
      t.text("title").notNullable();
      t.text("questions_json").notNullable();
      t.text("difficulty").notNullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index(["course_id", "school_id"]);
    });
  }

  // ── Career Goals ──────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("career_goals"))) {
    await knex.schema.createTable("career_goals", (t) => {
      t.text("id").primary();
      t.text("student_id").notNullable().references("id").inTable("students");
      t.text("career_title").notNullable();
      t.text("description").nullable();
      t.text("steps_json").nullable();
      t.integer("target_year").nullable();
      t.text("status").notNullable().defaultTo("exploring");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index(["student_id", "school_id"]);
    });
  }

  // ── Transcript Requests ───────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("transcript_requests"))) {
    await knex.schema.createTable("transcript_requests", (t) => {
      t.text("id").primary();
      t.text("student_id").notNullable().references("id").inTable("students");
      t.text("purpose").notNullable();
      t.text("status").notNullable().defaultTo("pending");
      t.text("notes").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index(["student_id", "school_id"]);
    });
  }

  // ── Student Goals ─────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("student_goals"))) {
    await knex.schema.createTable("student_goals", (t) => {
      t.text("id").primary();
      t.text("student_id").notNullable().references("id").inTable("students");
      t.text("title").notNullable();
      t.text("description").nullable();
      t.text("target_date").nullable();
      t.integer("progress").defaultTo(0);
      t.text("status").notNullable().defaultTo("active");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index(["student_id", "school_id"]);
    });
  }

  // ── Collab Groups ─────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("collab_groups"))) {
    await knex.schema.createTable("collab_groups", (t) => {
      t.text("id").primary();
      t.text("name").notNullable();
      t.text("description").nullable();
      t.text("course_id").nullable().references("id").inTable("courses");
      t.text("created_by").notNullable().references("id").inTable("students");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
    });
  }

  // ── Virtual Sessions ──────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("virtual_sessions"))) {
    await knex.schema.createTable("virtual_sessions", (t) => {
      t.text("id").primary();
      t.text("course_id").notNullable().references("id").inTable("courses");
      t.text("teacher_id").notNullable().references("id").inTable("users");
      t.text("title").notNullable();
      t.text("session_url").nullable();
      t.text("scheduled_at").notNullable();
      t.integer("duration_minutes").defaultTo(60);
      t.text("status").notNullable().defaultTo("upcoming");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index(["course_id", "school_id"]);
      t.index("school_id");
    });
  }

  // ── Standards ─────────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("standards"))) {
    await knex.schema.createTable("standards", (t) => {
      t.text("id").primary();
      t.text("code").notNullable();
      t.text("title").notNullable();
      t.text("description").nullable();
      t.text("subject").nullable();
      t.text("grade_level").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
    });
  }

  // ── Rubrics ───────────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("rubrics"))) {
    await knex.schema.createTable("rubrics", (t) => {
      t.text("id").primary();
      t.text("title").notNullable();
      t.text("description").nullable();
      t.text("teacher_id").notNullable().references("id").inTable("users");
      t.integer("is_shared").defaultTo(0);
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index(["teacher_id", "school_id"]);
    });
  }

  // ── AI Lesson Plans ───────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("ai_lesson_plans"))) {
    await knex.schema.createTable("ai_lesson_plans", (t) => {
      t.text("id").primary();
      t.text("teacher_id").notNullable().references("id").inTable("users");
      t.text("course_id").nullable().references("id").inTable("courses");
      t.text("title").notNullable();
      t.text("subject").nullable();
      t.text("grade_level").nullable();
      t.text("objectives").nullable();
      t.text("content").notNullable();
      t.integer("duration_minutes").nullable();
      t.text("status").notNullable().defaultTo("draft");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index(["teacher_id", "school_id"]);
    });
  }

  // ── AI Quiz Questions ─────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("ai_quiz_questions"))) {
    await knex.schema.createTable("ai_quiz_questions", (t) => {
      t.text("id").primary();
      t.text("teacher_id").notNullable().references("id").inTable("users");
      t.text("course_id").nullable().references("id").inTable("courses");
      t.text("title").notNullable();
      t.text("questions_json").notNullable();
      t.text("difficulty").notNullable().defaultTo("medium");
      t.text("topic").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.index(["teacher_id", "school_id"]);
    });
  }

  // ── PTC Slots ─────────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("ptc_slots"))) {
    await knex.schema.createTable("ptc_slots", (t) => {
      t.text("id").primary();
      t.text("teacher_id").notNullable().references("id").inTable("users");
      t.text("slot_date").notNullable();
      t.text("start_time").notNullable();
      t.text("end_time").notNullable();
      t.integer("duration_minutes").defaultTo(15);
      t.integer("is_booked").defaultTo(0);
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.index(["teacher_id", "school_id"]);
    });
  }

  // ── Classroom Polls ───────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("classroom_polls"))) {
    await knex.schema.createTable("classroom_polls", (t) => {
      t.text("id").primary();
      t.text("teacher_id").notNullable().references("id").inTable("users");
      t.text("class_id").notNullable();
      t.text("title").notNullable();
      t.text("type").notNullable().defaultTo("poll");
      t.text("questions_json").notNullable();
      t.text("status").notNullable().defaultTo("draft");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index(["teacher_id", "school_id"]);
      t.index(["class_id", "school_id"]);
    });
  }

  // ── Seating Charts ────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("seating_charts"))) {
    await knex.schema.createTable("seating_charts", (t) => {
      t.text("id").primary();
      t.text("class_id").notNullable();
      t.text("teacher_id").notNullable().references("id").inTable("users");
      t.text("name").notNullable().defaultTo("Default Layout");
      t.integer("rows").notNullable().defaultTo(5);
      t.integer("cols").notNullable().defaultTo(6);
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index(["class_id", "school_id"]);
    });
  }

  // ── Submission Annotations ────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("submission_annotations"))) {
    await knex.schema.createTable("submission_annotations", (t) => {
      t.text("id").primary();
      t.text("submission_id").notNullable();
      t.text("teacher_id").notNullable().references("id").inTable("users");
      t.text("annotation_type").notNullable();
      t.text("content").notNullable();
      t.float("x_pos").nullable();
      t.float("y_pos").nullable();
      t.text("rubric_id").nullable();
      t.float("score").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.index(["submission_id", "school_id"]);
    });
  }

  // ── Medical Records ───────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("medical_records"))) {
    await knex.schema.createTable("medical_records", (t) => {
      t.text("id").primary();
      t.text("student_id").notNullable().references("id").inTable("students");
      t.text("allergies").nullable();
      t.text("medications").nullable();
      t.text("conditions").nullable();
      t.text("immunizations_json").defaultTo("[]");
      t.text("emergency_contact").nullable();
      t.text("insurance_provider").nullable();
      t.text("insurance_number").nullable();
      t.text("blood_type").nullable();
      t.text("notes").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.unique(["student_id", "school_id"]);
      t.index(["student_id", "school_id"]);
    });
  }

  // ── IEP Records ───────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("iep_records"))) {
    await knex.schema.createTable("iep_records", (t) => {
      t.text("id").primary();
      t.text("student_id").notNullable().references("id").inTable("students");
      t.text("program_type").notNullable();
      t.text("start_date").notNullable();
      t.text("review_date").nullable();
      t.text("goals_json").defaultTo("[]");
      t.text("accommodations_json").defaultTo("[]");
      t.text("case_manager").nullable();
      t.text("status").notNullable().defaultTo("active");
      t.integer("compliance_flag").defaultTo(0);
      t.text("notes").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index(["student_id", "school_id"]);
    });
  }

  // ── Payment Transactions ──────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("payment_transactions"))) {
    await knex.schema.createTable("payment_transactions", (t) => {
      t.text("id").primary();
      t.text("invoice_id").nullable();
      t.text("student_id").notNullable().references("id").inTable("students");
      t.float("amount").notNullable();
      t.text("currency").defaultTo("USD");
      t.text("method").notNullable();
      t.text("status").notNullable().defaultTo("pending");
      t.text("gateway_ref").nullable();
      t.timestamp("processed_at").nullable();
      t.integer("is_autopay").defaultTo(0);
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.index(["student_id", "school_id"]);
      t.index(["status", "school_id"]);
    });
  }

  // ── Grading Standards Config ──────────────────────────────────────────────
  if (!(await knex.schema.hasTable("grading_standards_config"))) {
    await knex.schema.createTable("grading_standards_config", (t) => {
      t.text("id").primary();
      t.text("name").notNullable();
      t.text("levels_json").notNullable();
      t.text("description").nullable();
      t.integer("is_default").defaultTo(0);
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
    });
  }

  // ── At-Risk Flags ─────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("at_risk_flags"))) {
    await knex.schema.createTable("at_risk_flags", (t) => {
      t.text("id").primary();
      t.text("student_id").notNullable().references("id").inTable("students");
      t.text("risk_level").notNullable();
      t.text("factors_json").notNullable().defaultTo("[]");
      t.timestamp("triggered_at").defaultTo(knex.fn.now());
      t.timestamp("resolved_at").nullable();
      t.text("status").notNullable().defaultTo("open");
      t.text("notes").nullable();
      t.text("school_id").notNullable();
      t.index(["student_id", "school_id"]);
      t.index(["status", "school_id"]);
    });
  }

  // ── Teacher Reviews ───────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("teacher_reviews"))) {
    await knex.schema.createTable("teacher_reviews", (t) => {
      t.text("id").primary();
      t.text("teacher_id").notNullable().references("id").inTable("users");
      t.text("reviewer_id").notNullable().references("id").inTable("users");
      t.text("review_period").notNullable();
      t.text("categories_json").notNullable().defaultTo("{}");
      t.float("overall_score").nullable();
      t.text("strengths").nullable();
      t.text("areas_for_growth").nullable();
      t.text("goals_json").defaultTo("[]");
      t.text("status").notNullable().defaultTo("draft");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index(["teacher_id", "school_id"]);
    });
  }

  // ── Professional Development ──────────────────────────────────────────────
  if (!(await knex.schema.hasTable("professional_development"))) {
    await knex.schema.createTable("professional_development", (t) => {
      t.text("id").primary();
      t.text("teacher_id").notNullable().references("id").inTable("users");
      t.text("title").notNullable();
      t.text("pd_type").notNullable();
      t.text("provider").nullable();
      t.float("hours").notNullable().defaultTo(0);
      t.text("completed_date").nullable();
      t.text("certificate_url").nullable();
      t.text("status").notNullable().defaultTo("planned");
      t.text("notes").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index(["teacher_id", "school_id"]);
    });
  }

  // ── Enrollment Leads ──────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("enrollment_leads"))) {
    await knex.schema.createTable("enrollment_leads", (t) => {
      t.text("id").primary();
      t.text("name").notNullable();
      t.text("email").nullable();
      t.text("phone").nullable();
      t.text("grade_level").nullable();
      t.text("source").nullable();
      t.text("stage").notNullable().defaultTo("inquiry");
      t.text("notes").nullable();
      t.text("assigned_to").nullable();
      t.text("expected_year").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index(["stage", "school_id"]);
      t.index("school_id");
    });
  }

  // ── Fundraising Campaigns ─────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("fundraising_campaigns"))) {
    await knex.schema.createTable("fundraising_campaigns", (t) => {
      t.text("id").primary();
      t.text("title").notNullable();
      t.text("description").nullable();
      t.float("goal_amount").notNullable().defaultTo(0);
      t.float("raised_amount").notNullable().defaultTo(0);
      t.text("start_date").notNullable();
      t.text("end_date").nullable();
      t.text("status").notNullable().defaultTo("active");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
    });
  }

  // ── Service Hours ─────────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("service_hours"))) {
    await knex.schema.createTable("service_hours", (t) => {
      t.text("id").primary();
      t.text("user_id").notNullable().references("id").inTable("users");
      t.text("user_type").notNullable();
      t.text("activity").notNullable();
      t.float("hours").notNullable();
      t.text("activity_date").notNullable();
      t.integer("verified").defaultTo(0);
      t.text("verified_by").nullable();
      t.text("notes").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.index(["user_id", "school_id"]);
    });
  }

  // ── Compliance Exports ────────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("compliance_exports"))) {
    await knex.schema.createTable("compliance_exports", (t) => {
      t.text("id").primary();
      t.text("report_type").notNullable();
      t.text("report_year").notNullable();
      t.text("status").notNullable().defaultTo("pending");
      t.text("file_url").nullable();
      t.text("generated_by").notNullable().references("id").inTable("users");
      t.timestamp("generated_at").defaultTo(knex.fn.now());
      t.timestamp("submitted_at").nullable();
      t.text("notes").nullable();
      t.text("school_id").notNullable();
      t.index("school_id");
    });
  }

  // ── Curriculum Blueprints ─────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("curriculum_blueprints"))) {
    await knex.schema.createTable("curriculum_blueprints", (t) => {
      t.text("id").primary();
      t.text("teacher_id").notNullable().references("id").inTable("users");
      t.text("title").notNullable();
      t.text("description").nullable();
      t.text("subject").nullable();
      t.text("grade_level").nullable();
      t.text("lessons_json").defaultTo("[]");
      t.text("status").defaultTo("draft");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index(["teacher_id", "school_id"]);
      t.index("school_id");
    });
  }

  // ── Substitute Requests ───────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("substitute_requests"))) {
    await knex.schema.createTable("substitute_requests", (t) => {
      t.text("id").primary();
      t.text("teacher_id").notNullable().references("id").inTable("users");
      t.text("request_date").notNullable();
      t.text("class_ids_json").defaultTo("[]");
      t.text("reason").nullable();
      t.text("notes").nullable();
      t.text("substitute_id").nullable().references("id").inTable("users");
      t.text("status").defaultTo("open");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
      t.index("request_date");
      t.index(["teacher_id", "school_id"]);
    });
  }

  // ── Discussion Posts (self-referencing) ───────────────────────────────────
  if (!(await knex.schema.hasTable("discussion_posts"))) {
    await knex.schema.createTable("discussion_posts", (t) => {
      t.text("id").primary();
      t.text("course_id").notNullable().references("id").inTable("courses");
      t.text("student_id").notNullable().references("id").inTable("students");
      t.text("author_name").notNullable();
      t.text("title").notNullable();
      t.text("body").notNullable();
      t.text("parent_id").nullable();
      t.integer("likes").defaultTo(0);
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index(["course_id", "school_id"]);
      t.index(["student_id", "school_id"]);
    });
  }

  // ═══════════════════════════════════════════════════════════════════════════
  // PHASE B – tables that depend on Phase A tables
  // ═══════════════════════════════════════════════════════════════════════════

  // ── Conference Bookings (→ conference_slots) ──────────────────────────────
  if (!(await knex.schema.hasTable("conference_bookings"))) {
    await knex.schema.createTable("conference_bookings", (t) => {
      t.text("id").primary();
      t.text("slot_id")
        .notNullable()
        .references("id")
        .inTable("conference_slots");
      t.text("parent_id").notNullable().references("id").inTable("users");
      t.text("student_id").nullable().references("id").inTable("students");
      t.text("notes").nullable();
      t.text("status").defaultTo("booked");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
      t.index("parent_id");
      t.index("slot_id");
    });
  }

  // ── Permission Form Responses (→ permission_forms) ────────────────────────
  if (!(await knex.schema.hasTable("permission_form_responses"))) {
    await knex.schema.createTable("permission_form_responses", (t) => {
      t.text("id").primary();
      t.text("form_id")
        .notNullable()
        .references("id")
        .inTable("permission_forms");
      t.text("parent_id").notNullable().references("id").inTable("users");
      t.text("student_id").notNullable().references("id").inTable("students");
      t.text("response").notNullable();
      t.text("signature_name").notNullable();
      t.text("notes").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.index("school_id");
      t.index("form_id");
      t.index("parent_id");
    });
  }

  // ── Volunteer Signups (→ volunteer_opportunities) ─────────────────────────
  if (!(await knex.schema.hasTable("volunteer_signups"))) {
    await knex.schema.createTable("volunteer_signups", (t) => {
      t.text("id").primary();
      t.text("opportunity_id")
        .notNullable()
        .references("id")
        .inTable("volunteer_opportunities");
      t.text("parent_id").notNullable().references("id").inTable("users");
      t.text("notes").nullable();
      t.text("status").defaultTo("confirmed");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.index("school_id");
      t.index("parent_id");
      t.index("opportunity_id");
    });
  }

  // ── Entity Relations (→ knowledge_entities) ───────────────────────────────
  if (!(await knex.schema.hasTable("entity_relations"))) {
    await knex.schema.createTable("entity_relations", (t) => {
      t.text("id").primary();
      t.text("school_id").notNullable();
      t.text("source_entity_id")
        .notNullable()
        .references("id")
        .inTable("knowledge_entities")
        .onDelete("CASCADE");
      t.text("target_entity_id")
        .notNullable()
        .references("id")
        .inTable("knowledge_entities")
        .onDelete("CASCADE");
      t.text("relation_type").notNullable();
      t.float("confidence").defaultTo(1.0);
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.index("school_id");
    });
  }

  // ── Exam Results (→ exams) ────────────────────────────────────────────────
  if (!(await knex.schema.hasTable("exam_results"))) {
    await knex.schema.createTable("exam_results", (t) => {
      t.text("id").primary();
      t.text("exam_id")
        .notNullable()
        .references("id")
        .inTable("exams")
        .onDelete("CASCADE");
      t.text("student_id").notNullable().references("id").inTable("students");
      t.float("marks_obtained").nullable();
      t.text("grade").nullable();
      t.text("remarks").nullable();
      t.text("status").defaultTo("pending");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("exam_id");
      t.index("student_id");
      t.index("school_id");
    });
  }

  // ── Library Transactions (→ library_books) ────────────────────────────────
  if (!(await knex.schema.hasTable("library_transactions"))) {
    await knex.schema.createTable("library_transactions", (t) => {
      t.text("id").primary();
      t.text("book_id").notNullable().references("id").inTable("library_books");
      t.text("borrower_id").notNullable();
      t.text("borrower_type").defaultTo("student");
      t.text("issue_date").notNullable();
      t.text("due_date").notNullable();
      t.text("return_date").nullable();
      t.float("fine_amount").defaultTo(0);
      t.text("status").defaultTo("issued");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
      t.index("book_id");
      t.index("borrower_id");
    });
  }

  // ── Rollover Logs (→ academic_years) ─────────────────────────────────────
  if (!(await knex.schema.hasTable("rollover_logs"))) {
    await knex.schema.createTable("rollover_logs", (t) => {
      t.text("id").primary();
      t.text("from_year_id")
        .notNullable()
        .references("id")
        .inTable("academic_years");
      t.text("to_year_id")
        .notNullable()
        .references("id")
        .inTable("academic_years");
      t.text("action").notNullable();
      t.integer("affected_students").defaultTo(0);
      t.integer("affected_sections").defaultTo(0);
      t.text("status").defaultTo("pending");
      t.text("performed_by").nullable();
      t.text("details").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.index("school_id");
    });
  }

  // ── Form Responses (→ custom_forms) ──────────────────────────────────────
  if (!(await knex.schema.hasTable("form_responses"))) {
    await knex.schema.createTable("form_responses", (t) => {
      t.text("id").primary();
      t.text("form_id").notNullable().references("id").inTable("custom_forms");
      t.text("respondent_id").nullable();
      t.text("respondent_name").nullable();
      t.text("respondent_email").nullable();
      t.text("answers").notNullable();
      t.timestamp("submitted_at").defaultTo(knex.fn.now());
      t.text("school_id").notNullable();
      t.index("form_id");
    });
  }

  // ── Alumni Donations (→ alumni) ───────────────────────────────────────────
  if (!(await knex.schema.hasTable("alumni_donations"))) {
    await knex.schema.createTable("alumni_donations", (t) => {
      t.text("id").primary();
      t.text("alumni_id").notNullable().references("id").inTable("alumni");
      t.float("amount").notNullable();
      t.text("purpose").nullable();
      t.text("date").notNullable();
      t.text("payment_method").nullable();
      t.text("receipt_number").nullable();
      t.text("status").defaultTo("completed");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.index("alumni_id");
    });
  }

  // ── Hostel Allocations (→ hostel_rooms) ───────────────────────────────────
  if (!(await knex.schema.hasTable("hostel_allocations"))) {
    await knex.schema.createTable("hostel_allocations", (t) => {
      t.text("id").primary();
      t.text("room_id").notNullable().references("id").inTable("hostel_rooms");
      t.text("student_id").notNullable().references("id").inTable("students");
      t.text("bed_number").nullable();
      t.text("check_in").notNullable();
      t.text("check_out").nullable();
      t.text("meal_plan").defaultTo("full");
      t.text("status").defaultTo("active");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("school_id");
    });
  }

  // ── Collab Group Members (→ collab_groups) ────────────────────────────────
  if (!(await knex.schema.hasTable("collab_group_members"))) {
    await knex.schema.createTable("collab_group_members", (t) => {
      t.text("id").primary();
      t.text("group_id")
        .notNullable()
        .references("id")
        .inTable("collab_groups")
        .onDelete("CASCADE");
      t.text("student_id").notNullable().references("id").inTable("students");
      t.text("role").defaultTo("member");
      t.timestamp("joined_at").defaultTo(knex.fn.now());
      t.text("school_id").notNullable();
      t.unique(["group_id", "student_id"]);
      t.index("group_id");
      t.index("student_id");
    });
  }

  // ── Collab Tasks (→ collab_groups) ───────────────────────────────────────
  if (!(await knex.schema.hasTable("collab_tasks"))) {
    await knex.schema.createTable("collab_tasks", (t) => {
      t.text("id").primary();
      t.text("group_id")
        .notNullable()
        .references("id")
        .inTable("collab_groups")
        .onDelete("CASCADE");
      t.text("title").notNullable();
      t.text("description").nullable();
      t.text("assigned_to").nullable().references("id").inTable("students");
      t.text("due_date").nullable();
      t.text("status").defaultTo("todo");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.timestamp("updated_at").defaultTo(knex.fn.now());
      t.index("group_id");
    });
  }

  // ── Standard Grades (→ standards) ────────────────────────────────────────
  if (!(await knex.schema.hasTable("standard_grades"))) {
    await knex.schema.createTable("standard_grades", (t) => {
      t.text("id").primary();
      t.text("student_id").notNullable().references("id").inTable("students");
      t.text("standard_id").notNullable().references("id").inTable("standards");
      t.text("course_id").notNullable().references("id").inTable("courses");
      t.text("teacher_id").notNullable().references("id").inTable("users");
      t.text("mastery_level").notNullable();
      t.text("evidence").nullable();
      t.timestamp("assessed_at").defaultTo(knex.fn.now());
      t.text("school_id").notNullable();
      t.unique(["student_id", "standard_id", "course_id"]);
      t.index(["course_id", "school_id"]);
      t.index(["student_id", "school_id"]);
    });
  }

  // ── Rubric Criteria (→ rubrics) ───────────────────────────────────────────
  if (!(await knex.schema.hasTable("rubric_criteria"))) {
    await knex.schema.createTable("rubric_criteria", (t) => {
      t.text("id").primary();
      t.text("rubric_id")
        .notNullable()
        .references("id")
        .inTable("rubrics")
        .onDelete("CASCADE");
      t.text("criterion").notNullable();
      t.integer("weight").defaultTo(1);
      t.text("levels_json").notNullable();
      t.text("school_id").notNullable();
      t.index("rubric_id");
    });
  }

  // ── Differentiated Assignments (→ assignments from 001) ───────────────────
  if (!(await knex.schema.hasTable("differentiated_assignments"))) {
    await knex.schema.createTable("differentiated_assignments", (t) => {
      t.text("id").primary();
      t.text("assignment_id")
        .notNullable()
        .references("id")
        .inTable("assignments")
        .onDelete("CASCADE");
      t.text("variant_label").notNullable();
      t.text("description").nullable();
      t.text("student_ids_json").notNullable().defaultTo("[]");
      t.text("file_url").nullable();
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.index(["assignment_id", "school_id"]);
    });
  }

  // ── PTC Bookings (→ ptc_slots) ────────────────────────────────────────────
  if (!(await knex.schema.hasTable("ptc_bookings"))) {
    await knex.schema.createTable("ptc_bookings", (t) => {
      t.text("id").primary();
      t.text("slot_id")
        .notNullable()
        .references("id")
        .inTable("ptc_slots")
        .onDelete("CASCADE");
      t.text("parent_id").notNullable();
      t.text("student_id").notNullable().references("id").inTable("students");
      t.text("notes").nullable();
      t.text("status").notNullable().defaultTo("confirmed");
      t.text("school_id").notNullable();
      t.timestamp("created_at").defaultTo(knex.fn.now());
      t.index(["slot_id", "school_id"]);
    });
  }

  // ── Poll Responses (→ classroom_polls) ────────────────────────────────────
  if (!(await knex.schema.hasTable("poll_responses"))) {
    await knex.schema.createTable("poll_responses", (t) => {
      t.text("id").primary();
      t.text("poll_id")
        .notNullable()
        .references("id")
        .inTable("classroom_polls")
        .onDelete("CASCADE");
      t.text("student_id").notNullable().references("id").inTable("students");
      t.text("answers_json").notNullable();
      t.timestamp("submitted_at").defaultTo(knex.fn.now());
      t.text("school_id").notNullable();
      t.unique(["poll_id", "student_id"]);
      t.index(["poll_id", "school_id"]);
    });
  }

  // ── Seating Seats (→ seating_charts) ─────────────────────────────────────
  if (!(await knex.schema.hasTable("seating_seats"))) {
    await knex.schema.createTable("seating_seats", (t) => {
      t.text("id").primary();
      t.text("chart_id")
        .notNullable()
        .references("id")
        .inTable("seating_charts")
        .onDelete("CASCADE");
      t.text("student_id").nullable().references("id").inTable("students");
      t.integer("row_index").notNullable();
      t.integer("col_index").notNullable();
      t.text("school_id").notNullable();
      t.unique(["chart_id", "row_index", "col_index"]);
      t.index("chart_id");
    });
  }

  // ── Fundraising Donations (→ fundraising_campaigns) ──────────────────────
  if (!(await knex.schema.hasTable("fundraising_donations"))) {
    await knex.schema.createTable("fundraising_donations", (t) => {
      t.text("id").primary();
      t.text("campaign_id")
        .notNullable()
        .references("id")
        .inTable("fundraising_campaigns")
        .onDelete("CASCADE");
      t.text("donor_name").notNullable();
      t.text("donor_email").nullable();
      t.float("amount").notNullable();
      t.integer("is_anonymous").defaultTo(0);
      t.text("message").nullable();
      t.timestamp("donated_at").defaultTo(knex.fn.now());
      t.text("school_id").notNullable();
      t.index(["campaign_id", "school_id"]);
    });
  }

  // ── Quiz Attempts (→ practice_quizzes) ───────────────────────────────────
  if (!(await knex.schema.hasTable("quiz_attempts"))) {
    await knex.schema.createTable("quiz_attempts", (t) => {
      t.text("id").primary();
      t.text("quiz_id")
        .notNullable()
        .references("id")
        .inTable("practice_quizzes")
        .onDelete("CASCADE");
      t.text("student_id").notNullable().references("id").inTable("students");
      t.text("answers_json").notNullable();
      t.integer("score").notNullable();
      t.integer("total_questions").notNullable();
      t.timestamp("completed_at").defaultTo(knex.fn.now());
      t.text("school_id").notNullable();
      t.index(["student_id", "school_id"]);
      t.index("quiz_id");
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  // Drop in reverse dependency order (Phase B first, then Phase A)
  const phase_b = [
    "quiz_attempts",
    "fundraising_donations",
    "seating_seats",
    "poll_responses",
    "ptc_bookings",
    "differentiated_assignments",
    "rubric_criteria",
    "standard_grades",
    "collab_tasks",
    "collab_group_members",
    "hostel_allocations",
    "alumni_donations",
    "form_responses",
    "rollover_logs",
    "library_transactions",
    "exam_results",
    "entity_relations",
    "volunteer_signups",
    "permission_form_responses",
    "conference_bookings",
  ];
  const phase_a = [
    "discussion_posts",
    "substitute_requests",
    "curriculum_blueprints",
    "compliance_exports",
    "service_hours",
    "fundraising_campaigns",
    "enrollment_leads",
    "professional_development",
    "teacher_reviews",
    "at_risk_flags",
    "grading_standards_config",
    "payment_transactions",
    "iep_records",
    "medical_records",
    "submission_annotations",
    "seating_charts",
    "classroom_polls",
    "ptc_slots",
    "ai_quiz_questions",
    "ai_lesson_plans",
    "rubrics",
    "standards",
    "virtual_sessions",
    "collab_groups",
    "student_goals",
    "transcript_requests",
    "career_goals",
    "practice_quizzes",
    "portfolio_items",
    "course_content",
    "meetings",
    "lesson_plans",
    "academic_years",
    "assets",
    "student_id_cards",
    "alumni",
    "custom_forms",
    "hostel_rooms",
    "bulk_notifications",
    "timetable_slots",
    "fee_structures",
    "substitutions",
    "visitors",
    "report_cards",
    "discipline_records",
    "school_events",
    "library_books",
    "exams",
    "search_analytics",
    "document_summaries",
    "knowledge_entities",
    "chat_feedback",
    "training_sources",
    "training_jobs",
    "document_chunks",
    "volunteer_opportunities",
    "permission_forms",
    "conference_slots",
    "parent_absence_reports",
    "backups",
    "badge_awards",
    "certificate_templates",
  ];

  for (const table of [...phase_b, ...phase_a]) {
    await knex.schema.dropTableIfExists(table);
  }
}
