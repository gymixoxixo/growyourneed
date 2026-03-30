import React from "react";
import { useLocation } from "react-router-dom";
import Years from "./Years";
import Rollover from "./Rollover";

const componentMap: Record<string, React.ComponentType> = {
  years: Years,
  rollover: Rollover,
};

export default function AcademicYears() {
  const slug = useLocation().pathname.split('/').filter(Boolean)[1] || 'years';
  const Component = componentMap[slug] || componentMap.years;
  return <Component />;
}
