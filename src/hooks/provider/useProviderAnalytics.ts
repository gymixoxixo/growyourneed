import { useState, useEffect } from "react";
import apiClient from "../../lib/api-client";

interface AnalyticsOverview {
  monthlySchools: { month: string; count: number }[];
  monthlyRevenue: { month: string; revenue: number }[];
  monthlyUsers: { month: string; count: number }[];
  topSchools: {
    id: number;
    name: string;
    plan: string;
    student_count: number;
    user_count: number;
  }[];
}

export function useProviderAnalytics() {
  const [data, setData] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;
    const fetchAnalytics = async () => {
      try {
        setLoading(true);
        const res = await apiClient.get("/provider/analytics/overview");
        if (!mounted) return;
        setData(res.data?.data || null);
        setError(null);
      } catch (err: any) {
        if (!mounted) return;
        console.error("Failed to load analytics:", err);
        setError("Failed to load platform analytics. Please try again.");
      } finally {
        if (mounted) setLoading(false);
      }
    };

    fetchAnalytics();
    return () => {
      mounted = false;
    };
  }, []);

  return { data, loading, error };
}
