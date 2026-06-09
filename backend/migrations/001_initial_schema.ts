import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  // ── Users ──
  await knex.schema.createTable("users", (t) => {
    t.text("id").primary();
    t.text("email").unique().notNullable();
    t.text("password").notNullable();
    t.text("role").notNullable();
    t.text("name");
    t.text("phone");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── Students ──
  await knex.schema.createTable("students", (t) => {
    t.text("id").primary();
    t.text("name").notNullable();
    t.text("email").unique();
    t.text("grade");
    t.text("status").defaultTo("active");
    t.text("parent_name");
    t.text("parent_email");
    t.text("parent_phone");
    t.text("date_of_birth");
    t.text("address");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── Documents ──
  await knex.schema.createTable("documents", (t) => {
    t.text("id").primary();
    t.text("title").notNullable();
    t.text("content");
    t.text("type");
    t.text("status").defaultTo("active");
    t.text("file_url");
    t.text("uploaded_by");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── Invoices ──
  await knex.schema.createTable("invoices", (t) => {
    t.text("id").primary();
    t.text("invoice_number").notNullable();
    t.text("type").notNullable().defaultTo("sent");
    t.text("student_id").references("id").inTable("students");
    t.text("vendor_name");
    t.float("amount").notNullable();
    t.text("status").notNullable().defaultTo("pending");
    t.timestamp("due_date");
    t.text("description");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
    t.index("student_id");
    t.index("status");
  });

  // ── Courses ──
  await knex.schema.createTable("courses", (t) => {
    t.text("id").primary();
    t.text("name").notNullable();
    t.text("code").unique();
    t.text("teacher_id").references("id").inTable("users");
    t.text("description");
    t.integer("credits").defaultTo(0);
    t.text("status").defaultTo("active");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── Grades ──
  await knex.schema.createTable("grades", (t) => {
    t.text("id").primary();
    t.text("student_id").notNullable().references("id").inTable("students");
    t.text("course_id").notNullable().references("id").inTable("courses");
    t.text("grade").notNullable();
    t.text("semester");
    t.text("comments");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
    t.index("student_id");
    t.index("course_id");
  });

  // ── Attendance ──
  await knex.schema.createTable("attendance", (t) => {
    t.text("id").primary();
    t.text("student_id").notNullable().references("id").inTable("students");
    t.timestamp("date").notNullable();
    t.text("status").notNullable();
    t.text("notes");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
    t.index("student_id");
    t.index("date");
  });

  // ── Assignments ──
  await knex.schema.createTable("assignments", (t) => {
    t.text("id").primary();
    t.text("course_id").notNullable().references("id").inTable("courses");
    t.text("title").notNullable();
    t.text("description");
    t.timestamp("due_date");
    t.float("max_score").defaultTo(100);
    t.text("status").defaultTo("active");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
    t.index("course_id");
  });

  // ── Classes ──
  await knex.schema.createTable("classes", (t) => {
    t.text("id").primary();
    t.text("course_id").notNullable().references("id").inTable("courses");
    t.text("room");
    t.text("schedule");
    t.integer("capacity").defaultTo(30);
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── Inquiries ──
  await knex.schema.createTable("inquiries", (t) => {
    t.text("id").primary();
    t.text("name").notNullable();
    t.text("email").notNullable();
    t.text("phone");
    t.text("message");
    t.text("status").defaultTo("pending");
    t.text("notes");
    t.text("source");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── Applications ──
  await knex.schema.createTable("applications", (t) => {
    t.text("id").primary();
    t.text("student_name").notNullable();
    t.text("parent_name").notNullable();
    t.text("email").notNullable();
    t.text("phone");
    t.text("grade_applying_for");
    t.text("status").defaultTo("submitted");
    t.text("notes");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
    t.index("status");
  });

  // ── Payroll ──
  await knex.schema.createTable("payroll", (t) => {
    t.text("id").primary();
    t.text("user_id").notNullable().references("id").inTable("users");
    t.float("amount").notNullable();
    t.text("status").notNullable().defaultTo("pending");
    t.text("pay_period").notNullable();
    t.timestamp("pay_date");
    t.float("deductions").defaultTo(0);
    t.float("net_amount");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── Leave Requests ──
  await knex.schema.createTable("leave_requests", (t) => {
    t.text("id").primary();
    t.text("user_id").notNullable().references("id").inTable("users");
    t.text("type").notNullable();
    t.timestamp("start_date").notNullable();
    t.timestamp("end_date").notNullable();
    t.text("status").defaultTo("pending");
    t.text("reason");
    t.text("approved_by");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
    t.index("user_id");
  });

  // ── Inventory ──
  await knex.schema.createTable("inventory", (t) => {
    t.text("id").primary();
    t.text("item_name").notNullable();
    t.text("category");
    t.integer("quantity").defaultTo(0);
    t.integer("minimum_quantity").defaultTo(0);
    t.text("unit");
    t.text("location");
    t.text("status").defaultTo("in-stock");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── Transportation ──
  await knex.schema.createTable("transportation", (t) => {
    t.text("id").primary();
    t.text("route_name").notNullable();
    t.text("driver_name");
    t.text("vehicle_number");
    t.integer("capacity").defaultTo(0);
    t.text("status").defaultTo("active");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── Facilities ──
  await knex.schema.createTable("facilities", (t) => {
    t.text("id").primary();
    t.text("name").notNullable();
    t.text("type");
    t.integer("capacity").defaultTo(0);
    t.text("location");
    t.text("status").defaultTo("available");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── Buildings ──
  await knex.schema.createTable("buildings", (t) => {
    t.text("id").primary();
    t.text("name").notNullable();
    t.text("code");
    t.text("address");
    t.integer("floors").defaultTo(1);
    t.integer("year_built");
    t.float("area_sqft");
    t.text("building_type").defaultTo("academic");
    t.text("status").defaultTo("active");
    t.text("contact_name");
    t.text("contact_phone");
    t.text("contact_email");
    t.text("description");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── Announcements ──
  await knex.schema.createTable("announcements", (t) => {
    t.text("id").primary();
    t.text("title").notNullable();
    t.text("content").notNullable();
    t.text("target_audience").defaultTo("all");
    t.text("priority").defaultTo("normal");
    t.timestamp("expires_at");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── KPIs ──
  await knex.schema.createTable("kpis", (t) => {
    t.text("id").primary();
    t.text("name").notNullable();
    t.float("value");
    t.float("target");
    t.text("unit");
    t.text("category");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── Milestones ──
  await knex.schema.createTable("milestones", (t) => {
    t.text("id").primary();
    t.text("objective_id").references("id").inTable("objectives");
    t.text("title").notNullable();
    t.text("description");
    t.timestamp("due_date");
    t.text("status").defaultTo("pending");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── Settings ──
  await knex.schema.createTable("settings", (t) => {
    t.text("key").notNullable();
    t.text("value").notNullable();
    t.text("school_id").notNullable();
    t.primary(["key", "school_id"]);
  });

  // ── Messages ──
  await knex.schema.createTable("messages", (t) => {
    t.text("id").primary();
    t.text("sender_id").notNullable().references("id").inTable("users");
    t.text("receiver_id").notNullable().references("id").inTable("users");
    t.text("subject");
    t.text("content").notNullable();
    t.integer("read").defaultTo(0);
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
    t.index("sender_id");
    t.index("receiver_id");
  });

  // ── Certificates ──
  await knex.schema.createTable("certificates", (t) => {
    t.text("id").primary();
    t.text("student_id").notNullable().references("id").inTable("students");
    t.text("title").notNullable();
    t.text("type").defaultTo("completion");
    t.timestamp("issue_date").notNullable();
    t.timestamp("expiry_date");
    t.text("status").defaultTo("active");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── Audit Logs ──
  await knex.schema.createTable("audit_logs", (t) => {
    t.text("id").primary();
    t.text("user_id");
    t.text("action").notNullable();
    t.text("entity_type");
    t.text("entity_id");
    t.text("details");
    t.text("ip_address");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.index("school_id");
    t.index("user_id");
  });

  // ── Recruitment ──
  await knex.schema.createTable("recruitment", (t) => {
    t.text("id").primary();
    t.text("job_title").notNullable();
    t.text("department");
    t.text("status").defaultTo("open");
    t.text("description");
    t.text("requirements");
    t.text("salary_range");
    t.timestamp("deadline");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── Objectives ──
  await knex.schema.createTable("objectives", (t) => {
    t.text("id").primary();
    t.text("title").notNullable();
    t.text("description");
    t.timestamp("target_date");
    t.text("status").defaultTo("active");
    t.float("progress").defaultTo(0);
    t.text("owner_id").references("id").inTable("users");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── Badges ──
  await knex.schema.createTable("badges", (t) => {
    t.text("id").primary();
    t.text("name").notNullable();
    t.text("description");
    t.text("icon");
    t.text("criteria");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── Budget ──
  await knex.schema.createTable("budget", (t) => {
    t.text("id").primary();
    t.text("department").notNullable();
    t.text("category");
    t.float("allocated").notNullable().defaultTo(0);
    t.float("spent").notNullable().defaultTo(0);
    t.text("fiscal_year").notNullable();
    t.text("status").defaultTo("active");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── Schedule ──
  await knex.schema.createTable("schedule", (t) => {
    t.text("id").primary();
    t.text("course_id").references("id").inTable("courses");
    t.text("teacher_id").references("id").inTable("users");
    t.text("room");
    t.text("day_of_week").notNullable();
    t.text("start_time").notNullable();
    t.text("end_time").notNullable();
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
    t.index("course_id");
  });

  // ── Enrollments ──
  await knex.schema.createTable("enrollments", (t) => {
    t.text("id").primary();
    t.text("student_id").notNullable().references("id").inTable("students");
    t.text("course_id").notNullable().references("id").inTable("courses");
    t.text("enrollment_date").defaultTo(knex.fn.now());
    t.text("status").defaultTo("active");
    t.text("notes");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
    t.index("student_id");
    t.index("course_id");
  });

  // ── Invitations ──
  await knex.schema.createTable("invitations", (t) => {
    t.text("id").primary();
    t.text("email").notNullable();
    t.text("role").notNullable().defaultTo("teacher");
    t.text("status").defaultTo("pending");
    t.timestamp("sent_at").defaultTo(knex.fn.now());
    t.timestamp("expires_at");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
    t.index("email");
  });

  // ── Custom Reports ──
  await knex.schema.createTable("custom_reports", (t) => {
    t.text("id").primary();
    t.text("name").notNullable();
    t.text("type").notNullable().defaultTo("Expense Analysis");
    t.text("author");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── Skills ──
  await knex.schema.createTable("skills", (t) => {
    t.text("id").primary();
    t.text("student_id").notNullable().references("id").inTable("students");
    t.text("name").notNullable();
    t.text("category").defaultTo("academic");
    t.text("level").defaultTo("beginner");
    t.float("progress").defaultTo(0);
    t.integer("verified").defaultTo(0);
    t.text("verified_by").references("id").inTable("users");
    t.text("notes");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
    t.index("student_id");
  });

  // ── Wellness Records ──
  await knex.schema.createTable("wellness_records", (t) => {
    t.text("id").primary();
    t.text("student_id").notNullable().references("id").inTable("students");
    t.text("category").defaultTo("mental");
    t.text("severity").defaultTo("low");
    t.text("title").notNullable();
    t.text("description");
    t.text("recommendations");
    t.integer("resolved").defaultTo(0);
    t.timestamp("resolved_at");
    t.text("counselor_id").references("id").inTable("users");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
    t.index("student_id");
  });

  // ── Study Plans ──
  await knex.schema.createTable("study_plans", (t) => {
    t.text("id").primary();
    t.text("student_id").notNullable().references("id").inTable("students");
    t.text("title").notNullable();
    t.text("description");
    t.text("goals").notNullable();
    t.text("schedule_json").defaultTo("{}");
    t.text("ai_feedback");
    t.text("status").defaultTo("active");
    t.float("progress").defaultTo(0);
    t.text("start_date").notNullable();
    t.text("end_date");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
    t.index("student_id");
  });

  // ── Collaboration Rooms ──
  await knex.schema.createTable("collaboration_rooms", (t) => {
    t.text("id").primary();
    t.text("name").notNullable();
    t.text("description");
    t.text("owner_id").notNullable().references("id").inTable("users");
    t.text("status").defaultTo("active");
    t.integer("max_participants").defaultTo(10);
    t.text("participant_ids").defaultTo("[]");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index("school_id");
    t.index("owner_id");
  });

  // ── Conversations ──
  await knex.schema.createTable("conversations", (t) => {
    t.text("id").primary();
    t.text("user_id").notNullable().references("id").inTable("users");
    t.text("title").defaultTo("New Chat");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.timestamp("updated_at").defaultTo(knex.fn.now());
    t.index(["user_id", "school_id"]);
  });

  // ── Chat Messages ──
  await knex.schema.createTable("chat_messages", (t) => {
    t.text("id").primary();
    t.text("conversation_id")
      .notNullable()
      .references("id")
      .inTable("conversations")
      .onDelete("CASCADE");
    t.text("role").notNullable();
    t.text("content").notNullable();
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.index("conversation_id");
  });

  // ── Uploaded Files ──
  await knex.schema.createTable("uploaded_files", (t) => {
    t.text("id").primary();
    t.text("original_name").notNullable();
    t.text("stored_name").notNullable();
    t.text("mime_type").notNullable();
    t.integer("size").notNullable();
    t.text("category").notNullable().defaultTo("general");
    t.text("file_url").notNullable();
    t.text("uploaded_by").references("id").inTable("users");
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.index("school_id");
  });

  // ── Notifications ──
  await knex.schema.createTable("notifications", (t) => {
    t.text("id").primary();
    t.text("user_id").references("id").inTable("users");
    t.text("title").notNullable();
    t.text("message").notNullable();
    t.text("type").defaultTo("info");
    t.integer("read").defaultTo(0);
    t.text("school_id").notNullable();
    t.timestamp("created_at").defaultTo(knex.fn.now());
    t.index(["user_id", "school_id"]);
    t.index("school_id");
  });
}

export async function down(knex: Knex): Promise<void> {
  const tables = [
    "notifications",
    "uploaded_files",
    "chat_messages",
    "conversations",
    "collaboration_rooms",
    "study_plans",
    "wellness_records",
    "skills",
    "custom_reports",
    "invitations",
    "enrollments",
    "schedule",
    "budget",
    "badges",
    "milestones",
    "objectives",
    "recruitment",
    "audit_logs",
    "certificates",
    "messages",
    "settings",
    "kpis",
    "announcements",
    "buildings",
    "facilities",
    "transportation",
    "inventory",
    "leave_requests",
    "payroll",
    "applications",
    "inquiries",
    "classes",
    "assignments",
    "attendance",
    "grades",
    "courses",
    "invoices",
    "documents",
    "students",
    "users",
  ];
  for (const table of tables) {
    await knex.schema.dropTableIfExists(table);
  }
}
