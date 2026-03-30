import { HelpCircle, TicketIcon } from "lucide-react";
import { ComponentType, lazy, Suspense } from "react";
import { useLocation, useNavigate } from "react-router-dom";

const HelpCenter = lazy(() => import("./HelpCenter"));
const SubmitTicket = lazy(() => import("./SubmitTicket"));

const items = [
  { key: "help-center", label: "Help Center", icon: HelpCircle },
  { key: "submit-ticket", label: "Submit Ticket", icon: TicketIcon },
];

const componentMap: Record<string, ComponentType> = {
  "help-center": HelpCenter,
  "submit-ticket": SubmitTicket,
};

export default function Support() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").filter(Boolean)[2] ?? "help-center";
  const ActiveComponent = componentMap[slug] ?? HelpCenter;

  return (
    <div className="flex flex-col h-full">
      <div className="border-b border-gray-100 bg-white px-4">
        <nav className="flex gap-1 py-2">
          {items.map((item) => {
            const Icon = item.icon;
            const active = slug === item.key;
            return (
              <button
                key={item.key}
                onClick={() => navigate(`/t/support/${item.key}`)}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${active ? "bg-indigo-600 text-white shadow-sm" : "text-gray-500 hover:bg-gray-100"}`}
              >
                <Icon className="w-3.5 h-3.5" />
                {item.label}
              </button>
            );
          })}
        </nav>
      </div>
      <div className="flex-1 overflow-hidden">
        <Suspense
          fallback={
            <div className="p-6 text-center text-xs text-gray-400">
              Loading…
            </div>
          }
        >
          <ActiveComponent />
        </Suspense>
      </div>
    </div>
  );
}
