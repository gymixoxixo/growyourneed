import { useState, useEffect, useCallback } from "react";
import apiClient from "../../lib/api-client";

export interface ProviderStats {
  totalSchools: number;
  activeSchools: number;
  totalUsers: number;
  totalStudents: number;
  totalRevenue: number;
  monthlyRevenue: number;
  newSchoolsThisMonth: number;
}

export interface ActivityLog {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  created_at: string;
  user_name: string;
  user_email: string;
  school_name: string;
}

export function useProviderStats() {
  const [stats, setStats] = useState<ProviderStats | null>(null);
  const [activity, setActivity] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, activityRes] = await Promise.all([
        apiClient.get("/provider/stats"),
        apiClient.get("/provider/activity"),
      ]);
      setStats(statsRes.data?.data ?? null);
      setActivity(activityRes.data?.data ?? []);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed to load provider stats");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  return { stats, activity, loading, error, refresh };
}
