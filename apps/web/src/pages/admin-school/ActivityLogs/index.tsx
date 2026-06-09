import type React from "react";
import { useLocation } from "react-router-dom";
import AllLogs from "./AllLogs";
import ExportLogs from "./Export";
import FilterLogs from "./Filter";
import RecentLogs from "./Recent";

const componentMap: Record<string, React.ComponentType> = {
  allLogs: AllLogs,
  recent: RecentLogs,
  filter: FilterLogs,
  export: ExportLogs,
};

export default function ActivityLogs() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[1] || "allLogs";
  const Component = componentMap[slug] || componentMap.allLogs;
  return <Component />;
}
