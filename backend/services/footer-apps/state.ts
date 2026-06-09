import { v4 as uuidv4 } from "uuid";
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
import { qAll, qGet, qRun } from "../../db-query";

interface SavedItemRow extends FooterSavedItem {}

interface PreferenceRow extends FooterAppPreference {}

interface IdRow {
  id: string;
}

const normalizeJsonText = (value: string | null | undefined) => {
  if (!value?.trim()) {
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

export const getFooterAppPreference = async (
  context: FooterAppAccessContext,
  appId: FooterAppId,
) => {
  if (isIndividualContext(context)) {
    return qGet<PreferenceRow>(
      `SELECT
           app_id,
           last_tab_id,
           preferences_json,
           updated_at
         FROM individual_footer_app_preferences
         WHERE individual_account_id = ? AND app_id = ?
         LIMIT 1`,
      [requireIndividualAccountId(context), appId],
    );
  }

  return qGet<PreferenceRow>(
    `SELECT
         app_id,
         last_tab_id,
         preferences_json,
         updated_at
       FROM role_footer_app_preferences
       WHERE user_id = ? AND workspace_role = ? AND app_id = ?
       LIMIT 1`,
    [context.user_id, context.workspace_role, appId],
  );
};

export const upsertFooterAppPreference = async (
  context: FooterAppAccessContext,
  appId: FooterAppId,
  input: FooterAppPreferenceInput,
) => {
  const existing = await getFooterAppPreference(context, appId);
  const lastTabId =
    input.last_tab_id !== undefined ? input.last_tab_id : (existing?.last_tab_id ?? null);
  const preferencesJson =
    input.preferences_json !== undefined
      ? normalizeJsonText(input.preferences_json)
      : (existing?.preferences_json ?? "{}");

  if (isIndividualContext(context)) {
    const accountId = requireIndividualAccountId(context);

    if (existing) {
      await qRun(
        `UPDATE individual_footer_app_preferences
         SET last_tab_id = ?, preferences_json = ?, updated_at = CURRENT_TIMESTAMP
         WHERE individual_account_id = ? AND app_id = ?`,
        [lastTabId, preferencesJson, accountId, appId],
      );
    } else {
      await qRun(
        `INSERT INTO individual_footer_app_preferences (
           id,
           individual_account_id,
           app_id,
           last_tab_id,
           preferences_json,
           created_at,
           updated_at
         ) VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
        [uuidv4(), accountId, appId, lastTabId, preferencesJson],
      );
    }
  } else if (existing) {
    await qRun(
      `UPDATE role_footer_app_preferences
       SET last_tab_id = ?, preferences_json = ?, updated_at = CURRENT_TIMESTAMP
       WHERE user_id = ? AND workspace_role = ? AND app_id = ?`,
      [lastTabId, preferencesJson, context.user_id, context.workspace_role, appId],
    );
  } else {
    await qRun(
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
      [
        uuidv4(),
        context.user_id,
        context.workspace_role,
        context.school_id,
        appId,
        lastTabId,
        preferencesJson,
      ],
    );
  }

  return (await getFooterAppPreference(context, appId)) ?? null;
};

export const listFooterAppSavedItems = async (
  context: FooterAppAccessContext,
  appId: FooterAppId,
) => {
  if (isIndividualContext(context)) {
    return qAll<SavedItemRow>(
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
      [requireIndividualAccountId(context), appId],
    );
  }

  return qAll<SavedItemRow>(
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
    [context.user_id, context.workspace_role, appId],
  );
};

export const upsertFooterAppSavedItem = async (
  context: FooterAppAccessContext,
  appId: FooterAppId,
  input: FooterSavedItemInput,
) => {
  const metadataJson = normalizeJsonText(input.metadata_json ?? "{}");

  if (isIndividualContext(context)) {
    const accountId = requireIndividualAccountId(context);
    const existing = await qGet<IdRow>(
      `SELECT id
         FROM individual_footer_saved_items
         WHERE individual_account_id = ? AND app_id = ? AND external_id = ?
         LIMIT 1`,
      [accountId, appId, input.external_id],
    );

    if (existing) {
      await qRun(
        `UPDATE individual_footer_saved_items
         SET tab_id = ?,
             title = ?,
             subtitle = ?,
             image_url = ?,
             metadata_json = ?,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = ?`,
        [
          input.tab_id,
          input.title,
          input.subtitle ?? null,
          input.image_url ?? null,
          metadataJson,
          existing.id,
        ],
      );
    } else {
      await qRun(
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
        [
          uuidv4(),
          accountId,
          appId,
          input.tab_id,
          input.external_id,
          input.title,
          input.subtitle ?? null,
          input.image_url ?? null,
          metadataJson,
        ],
      );
    }

    return listFooterAppSavedItems(context, appId);
  }

  const existing = await qGet<IdRow>(
    `SELECT id
       FROM role_footer_saved_items
       WHERE user_id = ? AND workspace_role = ? AND app_id = ? AND external_id = ?
       LIMIT 1`,
    [context.user_id, context.workspace_role, appId, input.external_id],
  );

  if (existing) {
    await qRun(
      `UPDATE role_footer_saved_items
       SET tab_id = ?,
           title = ?,
           subtitle = ?,
           image_url = ?,
           metadata_json = ?,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = ?`,
      [
        input.tab_id,
        input.title,
        input.subtitle ?? null,
        input.image_url ?? null,
        metadataJson,
        existing.id,
      ],
    );
  } else {
    await qRun(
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
      [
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
      ],
    );
  }

  return listFooterAppSavedItems(context, appId);
};

export const removeFooterAppSavedItem = async (
  context: FooterAppAccessContext,
  appId: FooterAppId,
  externalId: string,
) => {
  if (isIndividualContext(context)) {
    await qRun(
      `DELETE FROM individual_footer_saved_items
       WHERE individual_account_id = ? AND app_id = ? AND external_id = ?`,
      [requireIndividualAccountId(context), appId, externalId],
    );
  } else {
    await qRun(
      `DELETE FROM role_footer_saved_items
       WHERE user_id = ? AND workspace_role = ? AND app_id = ? AND external_id = ?`,
      [context.user_id, context.workspace_role, appId, externalId],
    );
  }

  return listFooterAppSavedItems(context, appId);
};

export const savedItemIds = (savedItems: FooterSavedItem[]) =>
  new Set(savedItems.map((item) => item.external_id));

export const markSavedVisualCards = (cards: FooterVisualCard[], savedItems: FooterSavedItem[]) => {
  const savedIds = savedItemIds(savedItems);
  return cards.map((card) => ({
    ...card,
    saved: savedIds.has(card.id),
  }));
};

export const markSavedChannels = (channels: FooterChannelCard[], savedItems: FooterSavedItem[]) => {
  const savedIds = savedItemIds(savedItems);
  return channels.map((channel) => ({
    ...channel,
    saved: savedIds.has(channel.id),
  }));
};
