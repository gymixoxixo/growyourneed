import type React from "react";
import { useLocation } from "react-router-dom";
import Academics from "./Academics";
import AtRisk from "./AtRisk";
import Communication from "./Communication";
import Courses from "./Courses";
import Grades from "./Grades";
import Hub from "./Hub";
import Iep from "./Iep";
import Medical from "./Medical";
import Schedule from "./Schedule";
import Skills from "./Skills";
import StudyPlans from "./StudyPlans";
import Wellness from "./Wellness";

/* Hub wrappers for each group */
const LearningHub = () => <Hub group="learning" />;
const GrowthHub = () => <Hub group="growth" />;

const componentMap: Record<string, React.ComponentType> = {
  /* Hub landing pages (header tabs) */
  learning: LearningHub,
  growth: GrowthHub,

  /* Individual sub-pages (navigated from hub cards) */
  academics: Academics,
  courses: Courses,
  grades: Grades,
  schedule: Schedule,
  skills: Skills,
  wellness: Wellness,
  studyplans: StudyPlans,
  communication: Communication,
  "at-risk": AtRisk,
  iep: Iep,
  medical: Medical,
};

export default function StudentPortal() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[1] || "learning";
  const Component = componentMap[slug] || componentMap.learning;
  return <Component />;
}
