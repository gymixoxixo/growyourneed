import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable("individual_footer_app_preferences"))) {
    await knex.schema.createTable(
      "individual_footer_app_preferences",
      (tableBuilder) => {
        tableBuilder.text("id").primary();
        tableBuilder.text("individual_account_id").notNullable();
        tableBuilder.text("app_id").notNullable();
        tableBuilder.text("last_tab_id").nullable();
        tableBuilder.text("preferences_json").notNullable().defaultTo("{}");
        tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
        tableBuilder.timestamp("updated_at").defaultTo(knex.fn.now());
        tableBuilder.unique(["individual_account_id", "app_id"]);
      },
    );
  }

  if (!(await knex.schema.hasTable("individual_footer_saved_items"))) {
    await knex.schema.createTable(
      "individual_footer_saved_items",
      (tableBuilder) => {
        tableBuilder.text("id").primary();
        tableBuilder.text("individual_account_id").notNullable();
        tableBuilder.text("app_id").notNullable();
        tableBuilder.text("tab_id").notNullable();
        tableBuilder.text("external_id").notNullable();
        tableBuilder.text("title").notNullable();
        tableBuilder.text("subtitle").nullable();
        tableBuilder.text("image_url").nullable();
        tableBuilder.text("metadata_json").notNullable().defaultTo("{}");
        tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
        tableBuilder.timestamp("updated_at").defaultTo(knex.fn.now());
        tableBuilder.unique(["individual_account_id", "app_id", "external_id"]);
        tableBuilder.index(["individual_account_id", "app_id", "tab_id"]);
      },
    );
  }
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("individual_footer_saved_items");
  await knex.schema.dropTableIfExists("individual_footer_app_preferences");
}
