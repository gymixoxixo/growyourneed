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

export async function up(knex: Knex): Promise<void> {
  await safeAddColumn(knex, "messages", "thread_id", (tableBuilder) =>
    tableBuilder.text("thread_id").nullable(),
  );
  await safeAddColumn(knex, "messages", "read_at", (tableBuilder) =>
    tableBuilder.timestamp("read_at").nullable(),
  );
  await safeAddColumn(knex, "messages", "delivery_status", (tableBuilder) =>
    tableBuilder.text("delivery_status").notNullable().defaultTo("sent"),
  );

  await safeAddColumn(knex, "uploaded_files", "storage_key", (tableBuilder) =>
    tableBuilder.text("storage_key").nullable(),
  );
  await safeAddColumn(
    knex,
    "uploaded_files",
    "individual_account_id",
    (tableBuilder) => tableBuilder.text("individual_account_id").nullable(),
  );
  await safeAddColumn(knex, "uploaded_files", "owner_type", (tableBuilder) =>
    tableBuilder.text("owner_type").notNullable().defaultTo("school"),
  );
  await safeAddColumn(knex, "uploaded_files", "owner_id", (tableBuilder) =>
    tableBuilder.text("owner_id").nullable(),
  );
  await safeAddColumn(knex, "uploaded_files", "thread_id", (tableBuilder) =>
    tableBuilder.text("thread_id").nullable(),
  );
  await safeAddColumn(knex, "uploaded_files", "message_id", (tableBuilder) =>
    tableBuilder.text("message_id").nullable(),
  );
  await safeAddColumn(knex, "uploaded_files", "file_purpose", (tableBuilder) =>
    tableBuilder.text("file_purpose").notNullable().defaultTo("general"),
  );

  if (!(await knex.schema.hasTable("message_threads"))) {
    await knex.schema.createTable("message_threads", (tableBuilder) => {
      tableBuilder.text("id").primary();
      tableBuilder.text("thread_type").notNullable().defaultTo("direct");
      tableBuilder.text("topic").nullable();
      tableBuilder.text("school_id").nullable();
      tableBuilder.text("individual_account_id").nullable();
      tableBuilder.text("created_by").nullable();
      tableBuilder.timestamp("last_message_at").defaultTo(knex.fn.now());
      tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
      tableBuilder.timestamp("updated_at").defaultTo(knex.fn.now());
      tableBuilder.index(["school_id", "last_message_at"]);
      tableBuilder.index(["individual_account_id", "last_message_at"]);
    });
  }

  if (!(await knex.schema.hasTable("message_thread_participants"))) {
    await knex.schema.createTable("message_thread_participants", (tableBuilder) => {
      tableBuilder.text("thread_id").notNullable();
      tableBuilder.text("user_id").notNullable();
      tableBuilder.timestamp("joined_at").defaultTo(knex.fn.now());
      tableBuilder.text("last_read_message_id").nullable();
      tableBuilder.timestamp("last_read_at").nullable();
      tableBuilder.primary(["thread_id", "user_id"]);
      tableBuilder.index(["user_id", "thread_id"]);
    });
  }

  if (!(await knex.schema.hasTable("call_sessions"))) {
    await knex.schema.createTable("call_sessions", (tableBuilder) => {
      tableBuilder.text("id").primary();
      tableBuilder.text("thread_id").notNullable();
      tableBuilder.text("provider").notNullable().defaultTo("livekit");
      tableBuilder.text("room_name").notNullable().unique();
      tableBuilder.text("mode").notNullable().defaultTo("audio");
      tableBuilder.text("status").notNullable().defaultTo("ringing");
      tableBuilder.text("initiated_by").notNullable();
      tableBuilder.text("ended_by").nullable();
      tableBuilder.text("metadata_json").notNullable().defaultTo("{}");
      tableBuilder.timestamp("started_at").nullable();
      tableBuilder.timestamp("ended_at").nullable();
      tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
      tableBuilder.index(["thread_id", "created_at"]);
      tableBuilder.index(["status", "created_at"]);
    });
  }

  if (!(await knex.schema.hasTable("session_registry"))) {
    await knex.schema.createTable("session_registry", (tableBuilder) => {
      tableBuilder.text("id").primary();
      tableBuilder.text("user_id").notNullable();
      tableBuilder.text("school_id").nullable();
      tableBuilder.text("individual_account_id").nullable();
      tableBuilder.text("refresh_token_hash").notNullable().unique();
      tableBuilder.text("ip_address").nullable();
      tableBuilder.text("user_agent").nullable();
      tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
      tableBuilder.timestamp("last_seen_at").defaultTo(knex.fn.now());
      tableBuilder.timestamp("expires_at").nullable();
      tableBuilder.timestamp("revoked_at").nullable();
      tableBuilder.index(["user_id", "revoked_at", "created_at"]);
    });
  }

  if (!(await knex.schema.hasTable("analytics_events"))) {
    await knex.schema.createTable("analytics_events", (tableBuilder) => {
      tableBuilder.text("id").primary();
      tableBuilder.text("event_name").notNullable();
      tableBuilder.text("event_source").notNullable().defaultTo("web");
      tableBuilder.text("user_id").nullable();
      tableBuilder.text("school_id").nullable();
      tableBuilder.text("individual_account_id").nullable();
      tableBuilder.text("session_id").nullable();
      tableBuilder.text("route").nullable();
      tableBuilder.text("entity_type").nullable();
      tableBuilder.text("entity_id").nullable();
      tableBuilder.text("metadata_json").notNullable().defaultTo("{}");
      tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
      tableBuilder.index(["event_name", "created_at"]);
      tableBuilder.index(["user_id", "created_at"]);
      tableBuilder.index(["school_id", "created_at"]);
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("analytics_events");
  await knex.schema.dropTableIfExists("session_registry");
  await knex.schema.dropTableIfExists("call_sessions");
  await knex.schema.dropTableIfExists("message_thread_participants");
  await knex.schema.dropTableIfExists("message_threads");
}
