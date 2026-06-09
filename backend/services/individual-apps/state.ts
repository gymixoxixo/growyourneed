import { v4 as uuidv4 } from "uuid";
import type {
  IndividualFooterAppId,
  IndividualFooterAppPreference,
  IndividualFooterAppPreferenceInput,
  IndividualFooterChannelCard,
  IndividualFooterSavedItem,
  IndividualFooterSavedItemInput,
  IndividualFooterVisualCard,
} from "../../../shared/individual-footer-apps";
import { qAll, qGet, qRun } from "../../db-query";

interface SavedItemRow extends IndividualFooterSavedItem {}

interface PreferenceRow extends IndividualFooterAppPreference {}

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

export const getFooterAppPreference = async (accountId: string, appId: IndividualFooterAppId) => {
  return qGet<PreferenceRow>(
    `SELECT
         app_id,
         last_tab_id,
         preferences_json,
         updated_at
       FROM individual_footer_app_preferences
       WHERE individual_account_id = ? AND app_id = ?
       LIMIT 1`,
    [accountId, appId],
  );
};

export const upsertFooterAppPreference = async (
  accountId: string,
  appId: IndividualFooterAppId,
  input: IndividualFooterAppPreferenceInput,
) => {
  const existing = await getFooterAppPreference(accountId, appId);
  const lastTabId =
    input.last_tab_id !== undefined ? input.last_tab_id : (existing?.last_tab_id ?? null);
  const preferencesJson =
    input.preferences_json !== undefined
      ? normalizeJsonText(input.preferences_json)
      : (existing?.preferences_json ?? "{}");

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

  return (await getFooterAppPreference(accountId, appId)) ?? null;
};

export const listFooterAppSavedItems = async (accountId: string, appId: IndividualFooterAppId) => {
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
    [accountId, appId],
  );
};

export const upsertFooterAppSavedItem = async (
  accountId: string,
  appId: IndividualFooterAppId,
  input: IndividualFooterSavedItemInput,
) => {
  const existing = await qGet<IdRow>(
    `SELECT id
       FROM individual_footer_saved_items
       WHERE individual_account_id = ? AND app_id = ? AND external_id = ?
       LIMIT 1`,
    [accountId, appId, input.external_id],
  );

  const metadataJson = normalizeJsonText(input.metadata_json ?? "{}");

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

  return listFooterAppSavedItems(accountId, appId);
};

export const removeFooterAppSavedItem = async (
  accountId: string,
  appId: IndividualFooterAppId,
  externalId: string,
) => {
  await qRun(
    `DELETE FROM individual_footer_saved_items
     WHERE individual_account_id = ? AND app_id = ? AND external_id = ?`,
    [accountId, appId, externalId],
  );

  return listFooterAppSavedItems(accountId, appId);
};

export const savedItemIds = (savedItems: IndividualFooterSavedItem[]) =>
  new Set(savedItems.map((item) => item.external_id));

export const markSavedVisualCards = (
  cards: IndividualFooterVisualCard[],
  savedItems: IndividualFooterSavedItem[],
) => {
  const savedIds = savedItemIds(savedItems);
  return cards.map((card) => ({
    ...card,
    saved: savedIds.has(card.id),
  }));
};

export const markSavedChannels = (
  channels: IndividualFooterChannelCard[],
  savedItems: IndividualFooterSavedItem[],
) => {
  const savedIds = savedItemIds(savedItems);
  return channels.map((channel) => ({
    ...channel,
    saved: savedIds.has(channel.id),
  }));
};
