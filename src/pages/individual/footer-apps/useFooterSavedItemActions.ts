import { useCallback, useMemo, useState } from "react";
import {
  useRemoveFooterAppItem,
  useSaveFooterAppItem,
  type FooterAppApiRole,
} from "../../../hooks/footer-apps/useFooterApps";
import type {
  FooterAppId,
  FooterSavedItemInput,
  FooterVisualCard,
} from "../../../types/footer-apps";
import type { FooterAppSavedActionState } from "./components";

interface FooterSavedItemActionsInput {
  role: FooterAppApiRole;
  appId: FooterAppId;
  activeTabId: string;
}

interface FooterSavedItemActions {
  actionError: Error | null;
  actionState: FooterAppSavedActionState;
  resetActionError: () => void;
  retryLastAction: () => void;
  toggleSaved: (card: FooterVisualCard) => void;
}

const createSavedItemPayload = (
  activeTabId: string,
  card: FooterVisualCard,
): FooterSavedItemInput => ({
  tab_id: activeTabId,
  external_id: card.id,
  title: card.title,
  subtitle: card.subtitle,
  image_url: card.image_url,
  metadata_json: JSON.stringify({
    badge: card.badge,
    meta_primary: card.meta_primary,
    meta_secondary: card.meta_secondary,
  }),
});

export function useFooterSavedItemActions({
  role,
  appId,
  activeTabId,
}: FooterSavedItemActionsInput): FooterSavedItemActions {
  const {
    error: saveError,
    isPending: isSavePending,
    mutate: saveItem,
    reset: resetSaveItem,
  } = useSaveFooterAppItem(role, appId);
  const {
    error: removeError,
    isPending: isRemovePending,
    mutate: removeItem,
    reset: resetRemoveItem,
  } = useRemoveFooterAppItem(role, appId);
  const [pendingCardId, setPendingCardId] = useState<string | null>(null);
  const [lastActionCard, setLastActionCard] =
    useState<FooterVisualCard | null>(null);

  const isMutating = isSavePending || isRemovePending;

  const resetActionError = useCallback(() => {
    resetSaveItem();
    resetRemoveItem();
  }, [resetRemoveItem, resetSaveItem]);

  const toggleSaved = useCallback(
    (card: FooterVisualCard) => {
      if (isMutating) {
        return;
      }

      resetActionError();
      setPendingCardId(card.id);
      setLastActionCard(card);

      const clearPendingCard = () => {
        setPendingCardId(null);
      };

      if (card.saved) {
        removeItem(card.id, {
          onSettled: clearPendingCard,
        });
        return;
      }

      saveItem(createSavedItemPayload(activeTabId, card), {
        onSettled: clearPendingCard,
      });
    },
    [activeTabId, isMutating, removeItem, resetActionError, saveItem],
  );

  const retryLastAction = useCallback(() => {
    if (!lastActionCard || isMutating) {
      return;
    }

    toggleSaved(lastActionCard);
  }, [isMutating, lastActionCard, toggleSaved]);

  const actionState = useMemo<FooterAppSavedActionState>(
    () => ({
      pendingCardId,
      disabled: isMutating,
    }),
    [isMutating, pendingCardId],
  );

  return {
    actionError: saveError ?? removeError,
    actionState,
    resetActionError,
    retryLastAction,
    toggleSaved,
  };
}
