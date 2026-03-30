import { useState, useEffect, useCallback } from "react";
import apiClient from "../../lib/api-client";

export interface School {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  plan: string;
  is_active: number;
  created_at: string;
  updated_at: string;
  user_count: number;
  student_count: number;
}

export function useProviderSchools() {
  const [schools, setSchools] = useState<School[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/provider/schools");
      setSchools(res.data?.data ?? []);
      setError(null);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  const createSchool = useCallback(async (data: Partial<School>) => {
    const res = await apiClient.post("/provider/schools", data);
    await refresh();
    return res.data?.data;
  }, [refresh]);

  const updateSchool = useCallback(async (id: string, data: Partial<School>) => {
    await apiClient.patch(`/provider/schools/${id}`, data);
    await refresh();
  }, [refresh]);

  const deleteSchool = useCallback(async (id: string) => {
    await apiClient.delete(`/provider/schools/${id}`);
    await refresh();
  }, [refresh]);

  return { schools, loading, error, refresh, createSchool, updateSchool, deleteSchool };
}
