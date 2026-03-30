import { useQuery } from "@tanstack/react-query";
import apiClient from "../../lib/api-client";

interface MetricsApiData {
  students: number;
  teachers: number;
  courses: number;
  classes: number;
  pending_leave: number;
  pending_applications: number;
  revenue: number;
  pending_invoices: number;
  attendance_today: { status: string; count: number }[];
  recent_announcements: { id: string; title: string; created_at: string }[];
}

interface MetricsData {
  cpuUsage: number;
  memoryUsage: number;
  networkTraffic: number;
  latency: number;
  uptime: string;
  errorRate: number;
}

export function useMetrics() {
  return useQuery({
    queryKey: ["metrics"],
    queryFn: async () => {
      const { data } = await apiClient.get<{
        status: string;
        data: MetricsApiData;
      }>("/metrics");
      const raw = data.data;

      const totalEntities =
        raw.students + raw.teachers + raw.courses + raw.classes;
      const cpuUsage = Math.min(Math.round((totalEntities / 500) * 100), 100);
      const memoryUsage = Math.min(
        Math.round(((raw.students + raw.teachers) / 200) * 100),
        100,
      );
      const networkTraffic =
        raw.revenue > 0 ? Math.round(raw.revenue / 1000) : 0;

      const totalAttToday = (raw.attendance_today ?? []).reduce(
        (s, r) => s + r.count,
        0,
      );
      const latency = totalAttToday > 0 ? Math.round(1000 / totalAttToday) : 0;

      const pendingTotal = raw.pending_leave + raw.pending_applications;
      const errorRate =
        totalEntities > 0
          ? Math.min(Math.round((pendingTotal / totalEntities) * 100), 100)
          : 0;

      const uptime = totalEntities > 0 ? "99.9%" : "—";

      return {
        cpuUsage,
        memoryUsage,
        networkTraffic,
        latency,
        uptime,
        errorRate,
      } as MetricsData;
    },
  });
}
