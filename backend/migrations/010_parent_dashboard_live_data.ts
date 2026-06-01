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
  await safeAddColumn(knex, "medical_records", "last_clinic_visit", (tableBuilder) =>
    tableBuilder.text("last_clinic_visit").nullable(),
  );

  await safeAddColumn(knex, "transportation", "current_latitude", (tableBuilder) =>
    tableBuilder.float("current_latitude").nullable(),
  );
  await safeAddColumn(knex, "transportation", "current_longitude", (tableBuilder) =>
    tableBuilder.float("current_longitude").nullable(),
  );
  await safeAddColumn(knex, "transportation", "location_accuracy_meters", (tableBuilder) =>
    tableBuilder.float("location_accuracy_meters").nullable(),
  );
  await safeAddColumn(knex, "transportation", "location_source", (tableBuilder) =>
    tableBuilder.text("location_source").nullable(),
  );
  await safeAddColumn(knex, "transportation", "location_updated_at", (tableBuilder) =>
    tableBuilder.timestamp("location_updated_at").nullable(),
  );

  await safeCreateTable(knex, "student_transport_assignments", (tableBuilder) => {
    tableBuilder.text("id").primary();
    tableBuilder.text("student_id").notNullable().references("id").inTable("students");
    tableBuilder.text("transport_id").notNullable().references("id").inTable("transportation");
    tableBuilder.text("pickup_stop").nullable();
    tableBuilder.text("dropoff_stop").nullable();
    tableBuilder.text("pickup_time").nullable();
    tableBuilder.text("dropoff_time").nullable();
    tableBuilder.text("status").defaultTo("active");
    tableBuilder.text("school_id").notNullable();
    tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
    tableBuilder.timestamp("updated_at").defaultTo(knex.fn.now());
    tableBuilder.unique(["student_id", "school_id"]);
    tableBuilder.index(["school_id"]);
    tableBuilder.index(["student_id", "school_id"]);
    tableBuilder.index(["transport_id", "school_id"]);
  });
}

export async function down(knex: Knex): Promise<void> {
  await safeDropTable(knex, "student_transport_assignments");
  await safeDropColumn(knex, "transportation", "location_updated_at");
  await safeDropColumn(knex, "transportation", "location_source");
  await safeDropColumn(knex, "transportation", "location_accuracy_meters");
  await safeDropColumn(knex, "transportation", "current_longitude");
  await safeDropColumn(knex, "transportation", "current_latitude");
  await safeDropColumn(knex, "medical_records", "last_clinic_visit");
}
