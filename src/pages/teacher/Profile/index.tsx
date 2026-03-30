import { Bell, SlidersHorizontal, UserCircle } from "lucide-react";
import { ComponentType, lazy, Suspense } from "react";
import { useLocation, useNavigate } from "react-router-dom";

const MyProfile = lazy(() => import("./MyProfile"));
const Preferences = lazy(() => import("./Preferences"));
const Notifications = lazy(() => import("./Notifications"));

const items = [
  { key: "my-profile", label: "My Profile", icon: UserCircle },
  { key: "preferences", label: "Preferences", icon: SlidersHorizontal },
  { key: "notifications", label: "Notifications", icon: Bell },
];

const componentMap: Record<string, ComponentType> = {
  "my-profile": MyProfile,
  preferences: Preferences,
  notifications: Notifications,
};

export default function TeacherProfile() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").filter(Boolean)[2] ?? "my-profile";
  const ActiveComponent = componentMap[slug] ?? MyProfile;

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
                onClick={() => navigate(`/t/profile/${item.key}`)}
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
