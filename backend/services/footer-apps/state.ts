import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import type {
  FooterAppAccessContext,
  FooterAppId,
  FooterAppPreference,
  FooterAppPreferenceInput,
  FooterChannelCard,
  FooterSavedItem,
  FooterSavedItemInput,
  FooterVisualCard,
} from "../../../shared/footer-apps";

interface SavedItemRow extends FooterSavedItem {}

interface PreferenceRow extends FooterAppPreference {}

const normalizeJsonText = (value: string | null | undefined) => {
  if (!value || !value.trim()) {
    return "{}";
  }

  try {
    const parsed = JSON.parse(value);
    return JSON.stringify(parsed);
  } catch {
    return "{}";
  }
};

const requireIndividualAccountId = (context: FooterAppAccessContext) => {
  if (!context.individual_account_id) {
    throw new Error("Individual footer app state requires an account id.");
  }

  return context.individual_account_id;
};

const isIndividualContext = (context: FooterAppAccessContext) =>
  context.workspace_role === "individual";

export const getFooterAppPreference = (
  context: FooterAppAccessContext,
  appId: FooterAppId,
) => {
  if (isIndividualContext(context)) {
    return db
      .prepare(
        `SELECT
           app_id,
           last_tab_id,
           preferences_json,
           updated_at
         FROM individual_footer_app_preferences
         WHERE individual_account_id = ? AND app_id = ?
         LIMIT 1`,
      )
      .get(requireIndividualAccountId(context), appId) as
      | PreferenceRow
      | undefined;
  }

  return db
    .prepare(
      `SELECT
         app_id,
         last_tab_id,
         preferences_json,
         updated_at
       FROM role_footer_app_preferences
       WHERE user_id = ? AND workspace_role = ? AND app_id = ?
       LIMIT 1`,
    )
    .get(context.user_id, context.workspace_role, appId) as
    | PreferenceRow
    | undefined;
};

export const upsertFooterAppPreference = (
  context: FooterAppAccessContext,
  appId: FooterAppId,
  input: FooterAppPreferenceInput,
) => {
  const existing = getFooterAppPreference(context, appId);
  const lastTabId =
    input.last_tab_id !== undefined
      ? input.last_tab_id
      : existing?.last_tab_id ?? null;
  const preferencesJson =
    input.preferences_json !== undefined
      ? normalizeJsonText(input.preferences_json)
      : existing?.preferences_json ?? "{}";

  if (isIndividualContext(context)) {
    const accountId = requireIndividualAccountId(context);

    if (existing) {
      db.prepare(
        `UPDATE individual_footer_app_preferences
         SET last_tab_id = ?, preferences_json = ?, updated_at = CURRENT_TIMESTAMP
         WHERE individual_account_id = ? AND app_id = ?`,
      ).run(lastTabId, preferencesJson, accountId, appId);
    } else {
      db.prepare(
        `INSERT INTO individual_footer_app_preferences (
           id,
           individual_account_id,
           app_id,
           last_tab_id,
           preferences_json,
           created_at,
           updated_at
         ) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      ).run(uuidv4(), accountId, appId, lastTabId, preferencesJson);
    }
  } else if (existing) {
    db.prepare(
      `UPDATE role_footer_app_preferences
       SET last_tab_id = ?, preferences_json = ?, updated_at = CURRENT_TIMESTAMP
       WHERE user_id = ? AND workspace_role = ? AND app_id = ?`,
    ).run(
      lastTabId,
      preferencesJson,
      context.user_id,
      context.workspace_role,
      appId,
    );
  } else {
    db.prepare(
      `INSERT INTO role_footer_app_preferences (
         id,
         user_id,
         workspace_role,
         school_id,
         app_id,
         last_tab_id,
         preferences_json,
         created_at,
         updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    ).run(
      uuidv4(),
      context.user_id,
      context.workspace_role,
      context.school_id,
      appId,
      lastTabId,
      preferencesJson,
    );
  }

  return getFooterAppPreference(context, appId) ?? null;
};

export const listFooterAppSavedItems = (
  context: FooterAppAccessContext,
  appId: FooterAppId,
) => {
  if (isIndividualContext(context)) {
    return db
      .prepare(
        `SELECT
           id,
           app_id,
           tab_id,
           external_id,
           title,
           subtitle,
           image_url,
           metadata_json,
           created_at,
           updated_at
         FROM individual_footer_saved_items
         WHERE individual_account_id = ? AND app_id = ?
         ORDER BY updated_at DESC`,
      )
      .all(requireIndividualAccountId(context), appId) as SavedItemRow[];
  }

  return db
    .prepare(
      `SELECT
         id,
         app_id,
         tab_id,
         external_id,
         title,
         subtitle,
         image_url,
         metadata_json,
         created_at,
         updated_at
       FROM role_footer_saved_items
       WHERE user_id = ? AND workspace_role = ? AND app_id = ?
       ORDER BY updated_at DESC`,
    )
    .all(context.user_id, context.workspace_role, appId) as SavedItemRow[];
};

export const upsertFooterAppSavedItem = (
  context: FooterAppAccessContext,
  appId: FooterAppId,
  input: FooterSavedItemInput,
) => {
  const metadataJson = normalizeJsonText(input.metadata_json ?? "{}");

  if (isIndividualContext(context)) {
    const accountId = requireIndividualAccountId(context);
    const existing = db
      .prepare(
        `SELECT id
         FROM individual_footer_saved_items
         WHERE individual_account_id = ? AND app_id = ? AND external_id = ?
         LIMIT 1`,
      )
      .get(accountId, appId, input.external_id) as { id: string } | undefined;

    if (existing) {
      db.prepare(
        `UPDATE individual_footer_saved_items
         SET tab_id = ?,
             title = ?,
             subtitle = ?,
             image_url = ?,
             metadata_json = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
      ).run(
        input.tab_id,
        input.title,
        input.subtitle ?? null,
        input.image_url ?? null,
        metadataJson,
        existing.id,
      );
    } else {
      db.prepare(
        `INSERT INTO individual_footer_saved_items (
           id,
           individual_account_id,
           app_id,
           tab_id,
           external_id,
           title,
           subtitle,
           image_url,
           metadata_json,
           created_at,
           updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      ).run(
        uuidv4(),
        accountId,
        appId,
        input.tab_id,
        input.external_id,
        input.title,
        input.subtitle ?? null,
        input.image_url ?? null,
        metadataJson,
      );
    }

    return listFooterAppSavedItems(context, appId);
  }

  const existing = db
    .prepare(
      `SELECT id
       FROM role_footer_saved_items
       WHERE user_id = ? AND workspace_role = ? AND app_id = ? AND external_id = ?
       LIMIT 1`,
    )
    .get(
      context.user_id,
      context.workspace_role,
      appId,
      input.external_id,
    ) as { id: string } | undefined;

  if (existing) {
    db.prepare(
      `UPDATE role_footer_saved_items
       SET tab_id = ?,
           title = ?,
           subtitle = ?,
           image_url = ?,
           metadata_json = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
    ).run(
      input.tab_id,
      input.title,
      input.subtitle ?? null,
      input.image_url ?? null,
      metadataJson,
      existing.id,
    );
  } else {
    db.prepare(
      `INSERT INTO role_footer_saved_items (
         id,
         user_id,
         workspace_role,
         school_id,
         app_id,
         tab_id,
         external_id,
         title,
         subtitle,
         image_url,
         metadata_json,
         created_at,
         updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
    ).run(
      uuidv4(),
      context.user_id,
      context.workspace_role,
      context.school_id,
      appId,
      input.tab_id,
      input.external_id,
      input.title,
      input.subtitle ?? null,
      input.image_url ?? null,
      metadataJson,
    );
  }

  return listFooterAppSavedItems(context, appId);
};

export const removeFooterAppSavedItem = (
  context: FooterAppAccessContext,
  appId: FooterAppId,
  externalId: string,
) => {
  if (isIndividualContext(context)) {
    db.prepare(
      `DELETE FROM individual_footer_saved_items
       WHERE individual_account_id = ? AND app_id = ? AND external_id = ?`,
    ).run(requireIndividualAccountId(context), appId, externalId);
  } else {
    db.prepare(
      `DELETE FROM role_footer_saved_items
       WHERE user_id = ? AND workspace_role = ? AND app_id = ? AND external_id = ?`,
    ).run(context.user_id, context.workspace_role, appId, externalId);
  }

  return listFooterAppSavedItems(context, appId);
};

export const savedItemIds = (savedItems: FooterSavedItem[]) =>
  new Set(savedItems.map((item) => item.external_id));

export const markSavedVisualCards = (
  cards: FooterVisualCard[],
  savedItems: FooterSavedItem[],
) => {
  const savedIds = savedItemIds(savedItems);
  return cards.map((card) => ({
    ...card,
    saved: savedIds.has(card.id),
  }));
};

export const markSavedChannels = (
  channels: FooterChannelCard[],
  savedItems: FooterSavedItem[],
) => {
  const savedIds = savedItemIds(savedItems);
  return channels.map((channel) => ({
    ...channel,
    saved: savedIds.has(channel.id),
  }));
};
