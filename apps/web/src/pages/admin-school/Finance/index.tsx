import type React from "react";
import { useLocation } from "react-router-dom";
import Budget from "./Budget";
import FeeStructures from "./FeeStructures";
import Fundraising from "./Fundraising";
import Invoices from "./Invoices";
import Payments from "./Payments";
import Payroll from "./Payroll";
import Reports from "./Reports";

const componentMap: Record<string, React.ComponentType> = {
  budget: Budget,
  invoices: Invoices,
  payroll: Payroll,
  reports: Reports,
  "fee-structures": FeeStructures,
  fundraising: Fundraising,
  payments: Payments,
};

export default function Finance() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[1] || "budget";
  const Component = componentMap[slug] || componentMap.budget;
  return <Component />;
}
