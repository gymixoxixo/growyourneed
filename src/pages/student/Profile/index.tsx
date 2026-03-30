import { Bell, Mail, Phone, Save, Settings, User } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useLocation, useNavigate } from "react-router-dom";
import type { UpdateProfilePayload } from "../../../hooks/student/useStudentProfile";
import {
  useStudentProfile,
  useUpdateStudentProfile,
} from "../../../hooks/student/useStudentProfile";

function MyProfile() {
  const { data: profile, isLoading } = useStudentProfile();
  const updateProfile = useUpdateStudentProfile();
  const [form, setForm] = useState<UpdateProfilePayload>({
    name: "",
    email: "",
    phone: "",
  });
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (profile) {
      setForm({
        name: profile.name ?? "",
        email: profile.email ?? "",
        phone: profile.phone ?? "",
      });
    }
  }, [profile]);

  const handleChange = (field: keyof UpdateProfilePayload, value: string) => {
    setForm((f) => ({ ...f, [field]: value }));
    setDirty(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateProfile.mutate(form, {
      onSuccess: () => {
        toast.success("Profile updated!");
        setDirty(false);
      },
      onError: () => toast.error("Failed to update profile"),
    });
  };

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="max-w-2xl mx-auto bg-white rounded-2xl p-6 animate-pulse border border-gray-100 shadow-sm">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-20 h-20 rounded-full bg-gray-200" />
            <div className="space-y-2">
              <div className="h-5 bg-gray-200 rounded w-40" />
              <div className="h-4 bg-gray-100 rounded w-32" />
            </div>
          </div>
          <div className="space-y-4">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="h-10 bg-gray-100 rounded-xl w-full" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  const initials =
    profile?.name
      ?.split(" ")
      .map((w) => w[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) ?? "S";

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-3xl mx-auto space-y-5">
        {/* Profile card */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <div className="flex items-center gap-5 mb-6">
            <div className="w-16 h-16 rounded-full bg-sky-500 flex items-center justify-center text-white text-xl font-bold shadow-sm">
              {initials}
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">
                {profile?.name}
              </h2>
              <p className="text-sm text-gray-500">{profile?.email}</p>
              <span className="inline-block mt-1 px-2.5 py-0.5 text-xs font-semibold rounded-full bg-sky-50 text-sky-600">
                {profile?.student_record?.grade
                  ? `Grade ${profile.student_record.grade}`
                  : "Student"}
              </span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Full Name
                </label>
                <div className="relative">
                  <User className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="text"
                    value={form.name ?? ""}
                    onChange={(e) => handleChange("name", e.target.value)}
                    className="w-full border border-gray-200 rounded-xl ps-9 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="email"
                    value={form.email ?? ""}
                    onChange={(e) => handleChange("email", e.target.value)}
                    className="w-full border border-gray-200 rounded-xl ps-9 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400"
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Phone
                </label>
                <div className="relative">
                  <Phone className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="tel"
                    value={form.phone ?? ""}
                    onChange={(e) => handleChange("phone", e.target.value)}
                    className="w-full border border-gray-200 rounded-xl ps-9 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-400"
                  />
                </div>
              </div>
            </div>

            {dirty && (
              <button
                type="submit"
                disabled={updateProfile.isPending}
                className="flex items-center gap-2 px-5 py-2.5 bg-sky-500 text-white text-sm rounded-xl font-semibold hover:bg-sky-600 transition-colors disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {updateProfile.isPending ? "SavingÃ¢â‚¬Â¦" : "Save Changes"}
              </button>
            )}
          </form>
        </div>

        {/* Student record */}
        {profile?.student_record && (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
            <h2 className="font-bold text-gray-900 mb-4">Student Record</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
              {[
                {
                  label: "Grade",
                  value: profile.student_record.grade || "Ã¢â‚¬â€",
                },
                {
                  label: "Status",
                  value: profile.student_record.status,
                },
                {
                  label: "Date of Birth",
                  value: profile.student_record.date_of_birth
                    ? new Date(
                        profile.student_record.date_of_birth,
                      ).toLocaleDateString()
                    : "Ã¢â‚¬â€",
                },
                {
                  label: "Address",
                  value: profile.student_record.address || "Ã¢â‚¬â€",
                },
                {
                  label: "Parent Name",
                  value: profile.student_record.parent_name || "Ã¢â‚¬â€",
                },
                {
                  label: "Parent Email",
                  value: profile.student_record.parent_email || "Ã¢â‚¬â€",
                },
                {
                  label: "Parent Phone",
                  value: profile.student_record.parent_phone || "Ã¢â‚¬â€",
                },
              ].map((item) => (
                <div
                  key={item.label}
                  className="flex flex-col gap-0.5 p-3 rounded-xl bg-gray-50"
                >
                  <span className="text-xs text-gray-400 uppercase tracking-wide font-semibold">
                    {item.label}
                  </span>
                  <span className="font-medium text-gray-700">
                    {item.value}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </motion.div>
  );
}

interface PreferenceSettings {
  assignmentReminders: boolean;
  gradeNotifications: boolean;
  emailAnnouncements: boolean;
}

const PREFS_KEY = "student_preferences";

function loadPrefs(): PreferenceSettings {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) return JSON.parse(raw) as PreferenceSettings;
  } catch {
    /* corrupted */
  }
  return {
    assignmentReminders: true,
    gradeNotifications: true,
    emailAnnouncements: false,
  };
}

function persistPrefs(prefs: PreferenceSettings) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

function Preferences() {
  const [prefs, setPrefs] = useState<PreferenceSettings>(loadPrefs);

  const toggle = (key: keyof PreferenceSettings) => {
    const updated = { ...prefs, [key]: !prefs[key] };
    setPrefs(updated);
    persistPrefs(updated);
    toast.success("Preference saved");
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-sky-500 rounded-xl flex items-center justify-center shadow-sm">
            <Settings className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">Preferences</h1>
            <p className="text-sm text-gray-500">
              Customize your portal experience
            </p>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between py-3 border-b border-gray-50">
            <div className="flex items-center gap-3">
              <Bell className="w-4 h-4 text-gray-400" />
              <div>
                <p className="text-sm font-medium text-gray-800">
                  Assignment Reminders
                </p>
                <p className="text-xs text-gray-500">
                  Get notified before due dates
                </p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={prefs.assignmentReminders}
                onChange={() => toggle("assignmentReminders")}
              />
              <div className="w-9 h-5 bg-gray-200 rounded-full peer peer-checked:bg-sky-500 after:absolute after:top-0.5 after:inset-s-0.5 after:bg-white after:rounded-full after:w-4 after:h-4 after:transition-all peer-checked:after:translate-x-4" />
            </label>
          </div>
          <div className="flex items-center justify-between py-3 border-b border-gray-50">
            <div className="flex items-center gap-3">
              <Bell className="w-4 h-4 text-gray-400" />
              <div>
                <p className="text-sm font-medium text-gray-800">
                  Grade Notifications
                </p>
                <p className="text-xs text-gray-500">
                  Alert when new grades posted
                </p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={prefs.gradeNotifications}
                onChange={() => toggle("gradeNotifications")}
              />
              <div className="w-9 h-5 bg-gray-200 rounded-full peer peer-checked:bg-sky-500 after:absolute after:top-0.5 after:inset-s-0.5 after:bg-white after:rounded-full after:w-4 after:h-4 after:transition-all peer-checked:after:translate-x-4" />
            </label>
          </div>
          <div className="flex items-center justify-between py-3">
            <div className="flex items-center gap-3">
              <Mail className="w-4 h-4 text-gray-400" />
              <div>
                <p className="text-sm font-medium text-gray-800">
                  Email Announcements
                </p>
                <p className="text-xs text-gray-500">
                  Receive school announcements by email
                </p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={prefs.emailAnnouncements}
                onChange={() => toggle("emailAnnouncements")}
              />
              <div className="w-9 h-5 bg-gray-200 rounded-full peer peer-checked:bg-sky-500 after:absolute after:top-0.5 after:inset-s-0.5 after:bg-white after:rounded-full after:w-4 after:h-4 after:transition-all peer-checked:after:translate-x-4" />
            </label>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

const componentMap: Record<string, React.ComponentType> = {
  "my-profile": MyProfile,
  preferences: Preferences,
};

export default function StudentProfile() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/s/profile/my-profile", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
