import type React from "react";
import { useLocation } from "react-router-dom";
import AiQuizGen from "./AiQuizGen";
import Integrity from "./Integrity";
import MarksEntry from "./MarksEntry";
import Results from "./Results";
import Schedule from "./Schedule";

const componentMap: Record<string, React.ComponentType> = {
  schedule: Schedule,
  "marks-entry": MarksEntry,
  results: Results,
  "ai-generator": AiQuizGen,
  integrity: Integrity,
};

export default function TeacherExams() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[2] ?? "schedule";
  const Component = componentMap[slug] ?? Schedule;
  return <Component />;
}
