import { ComponentType, lazy, Suspense } from "react";
import { useLocation } from "react-router-dom";

const Assistant = lazy(() => import("./Assistant"));
const ClassTasks = lazy(() => import("./ClassTasks"));
const Attendance = lazy(() => import("./Attendance"));
const Grading = lazy(() => import("./Grading"));
const Comms = lazy(() => import("./Comms"));
const AISettings = lazy(() => import("./Settings"));

const componentMap: Record<string, ComponentType> = {
  assistant: Assistant,
  "class-tasks": ClassTasks,
  "attendance-insights": Attendance,
  "grading-help": Grading,
  "communication-drafts": Comms,
  "ai-settings": AISettings,
};

export default function TeacherConcierge() {
  const location = useLocation();
  const slug = location.pathname.split("/").filter(Boolean)[2] ?? "assistant";
  const ActiveComponent = componentMap[slug] ?? Assistant;

  return (
    <div className="flex flex-col h-full overflow-hidden">
      <Suspense
        fallback={
          <div className="p-6 text-center text-xs text-gray-400">Loading…</div>
        }
      >
        <ActiveComponent />
      </Suspense>
    </div>
  );
}
