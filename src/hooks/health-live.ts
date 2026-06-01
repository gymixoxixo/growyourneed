import { useEffect } from "react";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import type { SocketMedicalRecordUpdatedEvent } from "../types/platform";
import { useSocket } from "./admin-school/useNotifications";

export const HEALTH_LIVE_REFETCH_INTERVAL_MS = 60_000;

export function useHealthLiveUpdates(queryKeys: readonly QueryKey[]) {
  const queryClient = useQueryClient();
  const { socket } = useSocket();

  useEffect(() => {
    if (!socket) {
      return;
    }

    const refreshHealthQueries = (_event: SocketMedicalRecordUpdatedEvent) => {
      queryKeys.forEach((queryKey) => {
        queryClient.invalidateQueries({ queryKey });
      });
    };

    socket.on("medical.record.updated", refreshHealthQueries);
    return () => {
      socket.off("medical.record.updated", refreshHealthQueries);
    };
  }, [queryClient, queryKeys, socket]);
}
