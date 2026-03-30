import { useState, useEffect, useCallback } from "react";
import apiClient from "../../lib/api-client";

export interface BillingSummary {
  total: number;
  thisMonth: number;
  overdue: number;
  pending: number;
}

export interface BillingPlan {
  id: string;
  name: string;
  price: number;
  maxStudents: number;
  features: string[];
}

export function useProviderBilling() {
  const [summary, setSummary] = useState<BillingSummary | null>(null);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [plans, setPlans] = useState<BillingPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [summaryRes, invoicesRes, plansRes] = await Promise.all([
        apiClient.get("/provider/billing/summary"),
        apiClient.get("/provider/billing/invoices"),
        apiClient.get("/provider/billing/plans"),
      ]);
      setSummary(summaryRes.data?.data ?? null);
      setInvoices(invoicesRes.data?.data ?? []);
      setPlans(plansRes.data?.data ?? []);
      setError(null);
    } catch (err: any) {
      setError(err.response?.data?.message || "Failed");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  return { summary, invoices, plans, loading, error, refresh };
}
