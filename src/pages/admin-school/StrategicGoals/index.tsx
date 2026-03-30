import React from "react";
import KPIs from "./KPIs";
import Milestones from "./Milestones";
import Objectives from "./Objectives";
import Progress from "./Progress";

interface StrategicGoalsProps {
  activeSubPage?: string;
}

const componentMap: Record<string, React.ComponentType<{ activeSubPage?: string }>> = {
  Objectives,
  KPIs,
  Progress,
  Milestones,
};

export default function StrategicGoals({ activeSubPage }: StrategicGoalsProps) {
  const Component = (activeSubPage && componentMap[activeSubPage]) || componentMap.Objectives;
  return <Component activeSubPage={activeSubPage} />;
}