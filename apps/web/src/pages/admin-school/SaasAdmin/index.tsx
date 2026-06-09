import type React from "react";
import { useLocation } from "react-router-dom";
import Billing from "./Billing";
import SchoolDetail from "./SchoolDetail";
import Schools from "./Schools";
import Stats from "./Stats";

const componentMap: Record<string, React.ComponentType> = {
  schools: Schools,
  stats: Stats,
  billing: Billing,
  "school-detail": SchoolDetail,
};

export default function SaasAdmin() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[1] || "schools";
  const Component = componentMap[slug] || componentMap.schools;
  return <Component />;
}
