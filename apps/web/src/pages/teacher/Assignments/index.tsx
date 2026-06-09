import type React from "react";
import { useLocation } from "react-router-dom";
import AllAssignments from "./AllAssignments";
import CreateNew from "./CreateNew";
import Differentiated from "./Differentiated";
import Rubrics from "./Rubrics";
import SpeedGrader from "./SpeedGrader";
import Submissions from "./Submissions";

const componentMap: Record<string, React.ComponentType> = {
  "all-assignments": AllAssignments,
  "create-new": CreateNew,
  submissions: Submissions,
  "speed-grader": SpeedGrader,
  rubrics: Rubrics,
  differentiated: Differentiated,
};

export default function TeacherAssignments() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[2] || "all-assignments";
  const Component = componentMap[slug] || AllAssignments;
  return <Component />;
}
