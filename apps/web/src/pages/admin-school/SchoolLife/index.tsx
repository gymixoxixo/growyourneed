import type React from "react";
import { useLocation } from "react-router-dom";
import ExamResults from "../Exams/ExamResults";
import ExamSchedule from "../Exams/ExamSchedule";
import ReportCards from "../Exams/ReportCards";
import Books from "../Library/Books";
import Lending from "../Library/Lending";
import LibraryOverview from "../Library/Overview";
import KPIs from "../StrategicGoals/KPIs";
import Milestones from "../StrategicGoals/Milestones";
import Objectives from "../StrategicGoals/Objectives";
import Progress from "../StrategicGoals/Progress";
import CalendarPage from "./Calendar";
import Collaboration from "./Collaboration";
import DisciplinePage from "./Discipline";
import Hub from "./Hub";
import SubstitutesPage from "./Substitutes";
import SubstitutionsPage from "./Substitutions";
import VisitorsPage from "./Visitors";

/* Hub wrappers for each group */
const DailyLifeHub = () => <Hub group="daily-life" />;
const StrategicHub = () => <Hub group="strategic" />;
const ExamsHub = () => <Hub group="exams" />;
const LibraryHub = () => <Hub group="library" />;

const componentMap: Record<string, React.ComponentType> = {
  /* Hub landing pages (header tabs) */
  "daily-life": DailyLifeHub,
  strategic: StrategicHub,
  exams: ExamsHub,
  library: LibraryHub,

  /* Individual sub-pages (navigated from hub cards) */
  calendar: CalendarPage,
  discipline: DisciplinePage,
  visitors: VisitorsPage,
  substitutions: SubstitutionsPage,
  objectives: Objectives,
  kpis: KPIs,
  progress: Progress,
  milestones: Milestones,
  schedule: ExamSchedule,
  results: ExamResults,
  "report-cards": ReportCards,
  books: Books,
  lending: Lending,
  overview: LibraryOverview,
  collaboration: Collaboration,
  substitutes: SubstitutesPage,
};

export default function SchoolLife() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[1] || "daily-life";
  const Component = componentMap[slug] || componentMap["daily-life"];
  return <Component />;
}
