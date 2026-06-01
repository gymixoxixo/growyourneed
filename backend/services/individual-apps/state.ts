import { v4 as uuidv4 } from "uuid";
import db from "../../db";
import type {
  IndividualFooterAppId,
  IndividualFooterAppPreference,
  IndividualFooterAppPreferenceInput,
  IndividualFooterChannelCard,
  IndividualFooterSavedItem,
  IndividualFooterSavedItemInput,
  IndividualFooterVisualCard,
} from "../../../shared/individual-footer-apps";

interface SavedItemRow extends IndividualFooterSavedItem {}

interface PreferenceRow extends IndividualFooterAppPreference {}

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

export const getFooterAppPreference = (
  accountId: string,
  appId: IndividualFooterAppId,
) => {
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
    .get(accountId, appId) as PreferenceRow | undefined;
};

export const upsertFooterAppPreference = (
  accountId: string,
  appId: IndividualFooterAppId,
  input: IndividualFooterAppPreferenceInput,
) => {
  const existing = getFooterAppPreference(accountId, appId);
  const lastTabId =
    input.last_tab_id !== undefined
      ? input.last_tab_id
      : existing?.last_tab_id ?? null;
  const preferencesJson =
    input.preferences_json !== undefined
      ? normalizeJsonText(input.preferences_json)
      : existing?.preferences_json ?? "{}";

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

  return getFooterAppPreference(accountId, appId) ?? null;
};

export const listFooterAppSavedItems = (
  accountId: string,
  appId: IndividualFooterAppId,
) => {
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
    .all(accountId, appId) as SavedItemRow[];
};

export const upsertFooterAppSavedItem = (
  accountId: string,
  appId: IndividualFooterAppId,
  input: IndividualFooterSavedItemInput,
) => {
  const existing = db
    .prepare(
      `SELECT id
       FROM individual_footer_saved_items
       WHERE individual_account_id = ? AND app_id = ? AND external_id = ?
       LIMIT 1`,
    )
    .get(accountId, appId, input.external_id) as { id: string } | undefined;

  const metadataJson = normalizeJsonText(input.metadata_json ?? "{}");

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

  return listFooterAppSavedItems(accountId, appId);
};

export const removeFooterAppSavedItem = (
  accountId: string,
  appId: IndividualFooterAppId,
  externalId: string,
) => {
  db.prepare(
    `DELETE FROM individual_footer_saved_items
     WHERE individual_account_id = ? AND app_id = ? AND external_id = ?`,
  ).run(accountId, appId, externalId);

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
