import {
  Award,
  BarChart2,
  BookMarked,
  CheckSquare,
  MessageSquare,
} from "lucide-react";
import React from "react";
import { useLocation } from "react-router-dom";
import CommentBank from "./CommentBank";
import GradeEntry from "./GradeEntry";
import MasteryView from "./MasteryView";
import Reports from "./Reports";
import Standards from "./Standards";

const componentMap: Record<string, React.ComponentType> = {
  "grade-entry": GradeEntry,
  "mastery-view": MasteryView,
  reports: Reports,
  "comment-bank": CommentBank,
  standards: Standards,
};

export const gradebookNavItems = [
  {
    icon: BookMarked,
    label: "Grade Entry",
    key: "grade-entry",
    color: "text-yellow-400",
  },
  {
    icon: CheckSquare,
    label: "Mastery View",
    key: "mastery-view",
    color: "text-green-400",
  },
  { icon: BarChart2, label: "Reports", key: "reports", color: "text-blue-400" },
  {
    icon: MessageSquare,
    label: "Comment Bank",
    key: "comment-bank",
    color: "text-purple-400",
  },
  {
    icon: Award,
    label: "Standards",
    key: "standards",
    color: "text-indigo-400",
  },
];

export default function Gradebook() {
  const slug =
    useLocation().pathname.split("/").filter(Boolean)[2] ?? "grade-entry";
  const Component = componentMap[slug] ?? GradeEntry;
  return <Component />;
}
