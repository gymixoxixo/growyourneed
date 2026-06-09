import type React from "react";
import { useLocation } from "react-router-dom";
import AiPlans from "./AiPlans";
import Blueprints from "./Blueprints";
import Calendar from "./Calendar";
import CreatePlan from "./CreatePlan";
import Curriculum from "./Curriculum";
import MyPlans from "./MyPlans";
import Resources from "./Resources";

const componentMap: Record<string, React.ComponentType> = {
  calendar: Calendar,
  "create-plan": CreatePlan,
  "my-plans": MyPlans,
  resources: Resources,
  curriculum: Curriculum,
  "ai-plans": AiPlans,
  blueprints: Blueprints,
};

export default function Lessons() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[2] || "calendar";
  const Component = componentMap[slug] || Calendar;
  return <Component />;
}
