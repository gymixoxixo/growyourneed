import { type QueryKey, useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useSocket } from "./admin-school/useNotifications";

export const SCHOOL_LIVE_REFETCH_INTERVAL_MS = 60_000;

export function useSchoolLiveUpdates(events: readonly string[], queryKeys: readonly QueryKey[]) {
  const queryClient = useQueryClient();
  const { socket } = useSocket();

  useEffect(() => {
    if (!socket) {
      return;
    }

    const refreshQueries = () => {
      for (const queryKey of queryKeys) {
        queryClient.invalidateQueries({ queryKey });
      }
    };

    for (const eventName of events) {
      socket.on(eventName, refreshQueries);
    }

    return () => {
      for (const eventName of events) {
        socket.off(eventName, refreshQueries);
      }
    };
  }, [events, queryClient, queryKeys, socket]);
}
