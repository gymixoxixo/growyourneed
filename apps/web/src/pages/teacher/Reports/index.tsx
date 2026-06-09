import type React from "react";
import { useLocation } from "react-router-dom";
import AtRisk from "./AtRisk";
import ClassAnalytics from "./ClassAnalytics";
import StudentProgress from "./StudentProgress";

const componentMap: Record<string, React.ComponentType> = {
  "class-analytics": ClassAnalytics,
  "student-progress": StudentProgress,
  "at-risk": AtRisk,
};

export default function TeacherReports() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[2] ?? "class-analytics";
  const Component = componentMap[slug] ?? ClassAnalytics;
  return <Component />;
}
