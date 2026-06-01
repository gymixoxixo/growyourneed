import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useSocket } from "../../hooks/admin-school/useNotifications";

export function useProviderRealtime() {
  const queryClient = useQueryClient();
  const { socket } = useSocket();

  useEffect(() => {
    if (!socket) {
      return;
    }

    const invalidateProviderQueries = () => {
      queryClient.invalidateQueries({ queryKey: ["provider"] });
    };

    const invalidateProviderTransportQueries = () => {
      queryClient.invalidateQueries({ queryKey: ["provider", "schools"] });
      queryClient.invalidateQueries({ queryKey: ["provider", "school"] });
    };

    socket.on("provider.activity.updated", invalidateProviderQueries);
    socket.on("broadcast.progress", invalidateProviderQueries);
    socket.on("medical.record.updated", invalidateProviderTransportQueries);
    socket.on("transport.location.updated", invalidateProviderTransportQueries);

    return () => {
      socket.off("provider.activity.updated", invalidateProviderQueries);
      socket.off("broadcast.progress", invalidateProviderQueries);
      socket.off("medical.record.updated", invalidateProviderTransportQueries);
      socket.off("transport.location.updated", invalidateProviderTransportQueries);
    };
  }, [queryClient, socket]);
}
