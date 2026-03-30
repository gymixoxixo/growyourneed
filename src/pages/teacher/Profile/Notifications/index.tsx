import { Bell, Loader2, Save } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  useSaveUserPreferences,
  useUserPreferences,
} from "../../../../hooks/useUserPreferences";

interface NotifPrefs {
  newMessage: boolean;
  gradeAlert: boolean;
  attendanceAlert: boolean;
  assignmentDue: boolean;
  announcements: boolean;
  systemUpdates: boolean;
  emailDigest: boolean;
  pushEnabled: boolean;
}

const DEFAULTS: NotifPrefs = {
  newMessage: true,
  gradeAlert: true,
  attendanceAlert: true,
  assignmentDue: true,
  announcements: false,
  systemUpdates: false,
  emailDigest: true,
  pushEnabled: false,
};

export default function Notifications() {
  const [prefs, setPrefs] = useState<NotifPrefs>(DEFAULTS);
  const { data: savedPrefs, isLoading } = useUserPreferences<NotifPrefs>(
    "teacher_notifications",
  );
  const saveMutation = useSaveUserPreferences("teacher_notifications");

  useEffect(() => {
    if (savedPrefs) {
      setPrefs({ ...DEFAULTS, ...savedPrefs });
    }
  }, [savedPrefs]);

  function toggle(key: keyof NotifPrefs) {
    setPrefs((p) => ({ ...p, [key]: !p[key] }));
  }

  function save() {
    saveMutation.mutate(prefs, {
      onSuccess: () => toast.success("Notification preferences saved"),
      onError: () => toast.error("Failed to save preferences"),
    });
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
      </div>
    );
  }

  const groups: {
    label: string;
    items: { key: keyof NotifPrefs; label: string; desc: string }[];
  }[] = [
    {
      label: "Activity Alerts",
      items: [
        {
          key: "newMessage",
          label: "New Messages",
          desc: "Notify when you receive a new message",
        },
        {
          key: "gradeAlert",
          label: "Grade Submissions",
          desc: "Alert when grades are reviewed by admin",
        },
        {
          key: "attendanceAlert",
          label: "Attendance Reminders",
          desc: "Daily reminder to record attendance",
        },
        {
          key: "assignmentDue",
          label: "Assignment Due Dates",
          desc: "Alert day before assignments are due",
        },
      ],
    },
    {
      label: "School Updates",
      items: [
        {
          key: "announcements",
          label: "School Announcements",
          desc: "Receive school-wide announcements",
        },
        {
          key: "systemUpdates",
          label: "System Updates",
          desc: "Platform updates and maintenance notices",
        },
      ],
    },
    {
      label: "Delivery Methods",
      items: [
        {
          key: "emailDigest",
          label: "Email Digest",
          desc: "Daily summary email of all activities",
        },
        {
          key: "pushEnabled",
          label: "Push Notifications",
          desc: "Browser push notifications (requires permission)",
        },
      ],
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
            <Bell className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Notification Preferences
            </h1>
            <p className="text-xs text-gray-400">Control your alert channels</p>
          </div>
        </div>

        {groups.map((group) => (
          <div
            key={group.label}
            className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5"
          >
            <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
              {group.label}
            </h2>
            <div className="space-y-3">
              {group.items.map(({ key, label, desc }) => (
                <div
                  key={key}
                  className="flex items-center justify-between py-1"
                >
                  <div>
                    <div className="text-sm font-medium text-gray-800">
                      {label}
                    </div>
                    <div className="text-xs text-gray-500">{desc}</div>
                  </div>
                  <button
                    onClick={() => toggle(key)}
                    className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer ${prefs[key] ? "bg-indigo-600" : "bg-gray-200"}`}
                  >
                    <div
                      className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${prefs[key] ? "translate-x-5" : "translate-x-0.5"}`}
                    />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}

        <button
          onClick={save}
          disabled={saveMutation.isPending}
          className="w-full py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50"
        >
          {saveMutation.isPending ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Save className="w-4 h-4" />
          )}
          {saveMutation.isPending ? "Saving…" : "Save Preferences"}
        </button>
      </div>
    </motion.div>
  );
}
