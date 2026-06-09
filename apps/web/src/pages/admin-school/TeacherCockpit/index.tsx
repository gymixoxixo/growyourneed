import type React from "react";
import { useLocation } from "react-router-dom";
import Assignments from "./Assignments";
import Classes from "./Classes";
import Grading from "./Grading";
import Messages from "./Messages";
import Timetable from "./Timetable";

const componentMap: Record<string, React.ComponentType> = {
  classes: Classes,
  assignments: Assignments,
  grading: Grading,
  messages: Messages,
  timetable: Timetable,
};

export default function TeacherCockpit() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[1] || "classes";
  const Component = componentMap[slug] || componentMap.classes;
  return <Component />;
}
