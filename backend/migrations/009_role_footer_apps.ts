import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable("role_footer_app_preferences"))) {
    await knex.schema.createTable("role_footer_app_preferences", (tableBuilder) => {
      tableBuilder.text("id").primary();
      tableBuilder.text("user_id").notNullable();
      tableBuilder.text("workspace_role").notNullable();
      tableBuilder.text("school_id").nullable();
      tableBuilder.text("app_id").notNullable();
      tableBuilder.text("last_tab_id").nullable();
      tableBuilder.text("preferences_json").notNullable().defaultTo("{}");
      tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
      tableBuilder.timestamp("updated_at").defaultTo(knex.fn.now());
      tableBuilder.unique(["user_id", "workspace_role", "app_id"]);
      tableBuilder.index(["school_id", "workspace_role", "updated_at"]);
    });
  }

  if (!(await knex.schema.hasTable("role_footer_saved_items"))) {
    await knex.schema.createTable("role_footer_saved_items", (tableBuilder) => {
      tableBuilder.text("id").primary();
      tableBuilder.text("user_id").notNullable();
      tableBuilder.text("workspace_role").notNullable();
      tableBuilder.text("school_id").nullable();
      tableBuilder.text("app_id").notNullable();
      tableBuilder.text("tab_id").notNullable();
      tableBuilder.text("external_id").notNullable();
      tableBuilder.text("title").notNullable();
      tableBuilder.text("subtitle").nullable();
      tableBuilder.text("image_url").nullable();
      tableBuilder.text("metadata_json").notNullable().defaultTo("{}");
      tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
      tableBuilder.timestamp("updated_at").defaultTo(knex.fn.now());
      tableBuilder.unique(["user_id", "workspace_role", "app_id", "external_id"]);
      tableBuilder.index(["user_id", "workspace_role", "app_id", "tab_id"]);
      tableBuilder.index(["school_id", "workspace_role", "updated_at"]);
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("role_footer_saved_items");
  await knex.schema.dropTableIfExists("role_footer_app_preferences");
}
