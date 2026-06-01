import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasTable("oauth_handoffs"))) {
    await knex.schema.createTable("oauth_handoffs", (tableBuilder) => {
      tableBuilder.text("code").primary();
      tableBuilder.text("user_id").notNullable();
      tableBuilder.timestamp("expires_at").notNullable();
      tableBuilder.timestamp("consumed_at").nullable();
      tableBuilder.timestamp("created_at").defaultTo(knex.fn.now());
      tableBuilder.index(["user_id", "created_at"]);
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("oauth_handoffs");
}
