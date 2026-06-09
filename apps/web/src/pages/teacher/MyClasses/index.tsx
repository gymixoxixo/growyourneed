import type React from "react";
import { useLocation } from "react-router-dom";
import AllClasses from "./AllClasses";
import ClassDetail from "./ClassDetail";
import MyTimetable from "./MyTimetable";

const componentMap: Record<string, React.ComponentType> = {
  "all-classes": AllClasses,
  "class-detail": ClassDetail,
  "my-timetable": MyTimetable,
};

export default function MyClasses() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[2] || "all-classes";
  const Component = componentMap[slug] || AllClasses;
  return <Component />;
}
