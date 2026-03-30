import React from "react";
import ExamResults from "./ExamResults";
import ExamSchedule from "./ExamSchedule";
import ReportCards from "./ReportCards";

interface ExamsProps {
  activeSubPage?: string;
}

const componentMap: Record<string, React.ComponentType> = {
  Schedule: ExamSchedule,
  Results: ExamResults,
  "Report Cards": ReportCards,
};

export default function Exams({ activeSubPage }: ExamsProps) {
  const Component =
    (activeSubPage && componentMap[activeSubPage]) || componentMap.Schedule;
  return <Component />;
}
