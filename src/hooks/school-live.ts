import { useEffect } from "react";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useSocket } from "./admin-school/useNotifications";

export const SCHOOL_LIVE_REFETCH_INTERVAL_MS = 60_000;

export function useSchoolLiveUpdates(
  events: readonly string[],
  queryKeys: readonly QueryKey[],
) {
  const queryClient = useQueryClient();
  const { socket } = useSocket();

  useEffect(() => {
    if (!socket) {
      return;
    }

    const refreshQueries = () => {
      queryKeys.forEach((queryKey) => {
        queryClient.invalidateQueries({ queryKey });
      });
    };

    events.forEach((eventName) => {
      socket.on(eventName, refreshQueries);
    });

    return () => {
      events.forEach((eventName) => {
        socket.off(eventName, refreshQueries);
      });
    };
  }, [events, queryClient, queryKeys, socket]);
}
