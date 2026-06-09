import type React from "react";
import { useLocation } from "react-router-dom";
import AddNote from "./AddNote";
import BehaviorLog from "./BehaviorLog";
import PraiseBoard from "./PraiseBoard";

const componentMap: Record<string, React.ComponentType> = {
  "behavior-log": BehaviorLog,
  "add-note": AddNote,
  "praise-board": PraiseBoard,
};

export default function Behavior() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[2] ?? "behavior-log";
  const Component = componentMap[slug] ?? BehaviorLog;
  return <Component />;
}
