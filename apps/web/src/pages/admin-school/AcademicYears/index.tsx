import type React from "react";
import { useLocation } from "react-router-dom";
import Rollover from "./Rollover";
import Years from "./Years";

const componentMap: Record<string, React.ComponentType> = {
  years: Years,
  rollover: Rollover,
};

export default function AcademicYears() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[1] || "years";
  const Component = componentMap[slug] || componentMap.years;
  return <Component />;
}
