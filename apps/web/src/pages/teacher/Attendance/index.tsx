import type React from "react";
import { useLocation } from "react-router-dom";
import History from "./History";
import Reports from "./Reports";
import TakeAttendance from "./TakeAttendance";

const componentMap: Record<string, React.ComponentType> = {
  "take-attendance": TakeAttendance,
  history: History,
  reports: Reports,
};

export default function TeacherAttendance() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[2] || "take-attendance";
  const Component = componentMap[slug] || TakeAttendance;
  return <Component />;
}
