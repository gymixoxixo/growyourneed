import { useEffect } from "react";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useSocket } from "./admin-school/useNotifications";

export const TRANSPORT_LIVE_REFETCH_INTERVAL_MS = 30_000;

export function useTransportLiveUpdates(queryKeys: readonly QueryKey[]) {
  const queryClient = useQueryClient();
  const { socket } = useSocket();

  useEffect(() => {
    if (!socket) {
      return;
    }

    const refreshTransportQueries = () => {
      queryKeys.forEach((queryKey) => {
        queryClient.invalidateQueries({ queryKey });
      });
    };

    socket.on("transport.location.updated", refreshTransportQueries);
    socket.on("transport.route.updated", refreshTransportQueries);
    socket.on("transport.assignment.updated", refreshTransportQueries);
    return () => {
      socket.off("transport.location.updated", refreshTransportQueries);
      socket.off("transport.route.updated", refreshTransportQueries);
      socket.off("transport.assignment.updated", refreshTransportQueries);
    };
  }, [queryClient, queryKeys, socket]);
}
