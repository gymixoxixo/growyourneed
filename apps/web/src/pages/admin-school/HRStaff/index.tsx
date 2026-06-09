import type React from "react";
import { useLocation } from "react-router-dom";
import Attendance from "./Attendance";
import Directory from "./Directory";
import Leave from "./Leave";
import ProfessionalDev from "./ProfessionalDev";
import Recruitment from "./Recruitment";
import Reviews from "./Reviews";

const componentMap: Record<string, React.ComponentType> = {
  directory: Directory,
  attendance: Attendance,
  leave: Leave,
  recruitment: Recruitment,
  "professional-dev": ProfessionalDev,
  reviews: Reviews,
};

export default function HRStaff() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[1] || "directory";
  const Component = componentMap[slug] || componentMap.directory;
  return <Component />;
}
