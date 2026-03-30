import { Bell, DollarSign, GraduationCap, Save, User } from "lucide-react";
import { motion } from "motion/react";
import React, { ComponentType, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useLocation, useNavigate } from "react-router-dom";
import type { UpdateParentProfilePayload } from "../../../hooks/parent/useParentProfile";
import {
  useParentProfile,
  useUpdateParentProfile,
} from "../../../hooks/parent/useParentProfile";

function MyProfile() {
  const { data: profile, isLoading } = useParentProfile();
  const { mutate: update, isPending } = useUpdateParentProfile();
  const [form, setForm] = useState<UpdateParentProfilePayload>({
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

  function handleChange(
    field: keyof UpdateParentProfilePayload,
    value: string,
  ) {
    setForm((f) => ({ ...f, [field]: value }));
    setDirty(true);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    update(form, {
      onSuccess: () => {
        toast.success("Profile updated.");
        setDirty(false);
      },
      onError: () => toast.error("Failed to update profile."),
    });
  }

  if (isLoading) {
    return (
      <div className="p-6">
        <div className="max-w-xl mx-auto space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-14 bg-gray-100 rounded-2xl animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-xl mx-auto space-y-5">
        <div className="bg-linear-to-br from-emerald-600 to-teal-800 rounded-2xl p-5 text-white relative overflow-hidden">
          <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-10 pointer-events-none">
            <User className="w-36 h-36 absolute -inset-e-4 -top-4" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <User className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">My Profile</h1>
              <p className="text-emerald-200 text-xs">
                Manage your account details
              </p>
            </div>
          </div>
        </div>

        {/* Avatar */}
        <div className="flex items-center gap-4 bg-white rounded-2xl border border-gray-100 shadow-sm p-5">
          <div className="w-16 h-16 rounded-full bg-emerald-500 flex items-center justify-center text-2xl font-bold text-white flex-shrink-0 shadow-sm">
            {profile?.name?.charAt(0)?.toUpperCase() || "P"}
          </div>
          <div>
            <p className="font-bold text-gray-900">{profile?.name}</p>
            <p className="text-sm text-gray-500">{profile?.email}</p>
            <span className="text-[10px] bg-emerald-50 text-emerald-600 font-semibold px-2 py-0.5 rounded-full mt-1 inline-block capitalize">
              {profile?.role || "parent"}
            </span>
          </div>
        </div>

        {/* Edit Form */}
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4"
        >
          <h2 className="text-sm font-bold text-gray-700">Edit Information</h2>
          {(
            [
              { label: "Full Name", field: "name", type: "text" },
              { label: "Email", field: "email", type: "email" },
              { label: "Phone", field: "phone", type: "tel" },
            ] as {
              label: string;
              field: keyof UpdateParentProfilePayload;
              type: string;
            }[]
          ).map(({ label, field, type }) => (
            <div key={field}>
              <label className="block text-xs font-semibold text-gray-600 mb-1">
                {label}
              </label>
              <input
                type={type}
                value={(form[field] as string) ?? ""}
                onChange={(e) => handleChange(field, e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent"
              />
            </div>
          ))}
          <button
            type="submit"
            disabled={!dirty || isPending}
            className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 disabled:opacity-50 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-colors"
          >
            <Save className="w-4 h-4" />
            {isPending ? "Saving…" : "Save Changes"}
          </button>
        </form>
      </div>
    </motion.div>
  );
}

interface PrefToggleProps {
  icon: React.ReactNode;
  label: string;
  description: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}

function PrefToggle({
  icon,
  label,
  description,
  checked,
  onChange,
}: PrefToggleProps) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-emerald-100 flex items-center justify-center flex-shrink-0 mt-0.5">
          {icon}
        </div>
        <div>
          <p className="text-sm font-semibold text-gray-800">{label}</p>
          <p className="text-xs text-gray-500">{description}</p>
        </div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative w-10 h-6 rounded-full transition-colors flex-shrink-0 ${checked ? "bg-emerald-500" : "bg-gray-200"}`}
      >
        <span
          className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${checked ? "translate-x-5" : "translate-x-1"}`}
        />
      </button>
    </div>
  );
}

interface ParentPrefs {
  announcements: boolean;
  feeReminders: boolean;
  gradeAlerts: boolean;
  attendanceAlerts: boolean;
}

const PREFS_KEY = "parent_preferences";

function loadParentPrefs(): ParentPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (raw) return JSON.parse(raw) as ParentPrefs;
  } catch {
    /* corrupted */
  }
  return {
    announcements: true,
    feeReminders: true,
    gradeAlerts: false,
    attendanceAlerts: true,
  };
}

function persistParentPrefs(prefs: ParentPrefs) {
  localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
}

function Preferences() {
  const [prefs, setPrefs] = useState<ParentPrefs>(loadParentPrefs);

  function toggle(key: keyof ParentPrefs) {
    const updated = { ...prefs, [key]: !prefs[key] };
    setPrefs(updated);
    persistParentPrefs(updated);
    toast.success("Preference saved.");
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-xl mx-auto space-y-5">
        <h1 className="text-lg font-black text-gray-900">Preferences</h1>
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-6">
          <PrefToggle
            icon={<Bell className="w-4 h-4 text-emerald-500" />}
            label="Announcements"
            description="Receive school announcements"
            checked={prefs.announcements}
            onChange={() => toggle("announcements")}
          />
          <PrefToggle
            icon={<DollarSign className="w-4 h-4 text-emerald-500" />}
            label="Fee Reminders"
            description="Get notified about upcoming payments"
            checked={prefs.feeReminders}
            onChange={() => toggle("feeReminders")}
          />
          <PrefToggle
            icon={<GraduationCap className="w-4 h-4 text-emerald-500" />}
            label="Grade Alerts"
            description="Notify when new grades are posted"
            checked={prefs.gradeAlerts}
            onChange={() => toggle("gradeAlerts")}
          />
          <PrefToggle
            icon={<Bell className="w-4 h-4 text-emerald-500" />}
            label="Attendance Alerts"
            description="Get notified about absences"
            checked={prefs.attendanceAlerts}
            onChange={() => toggle("attendanceAlerts")}
          />
        </div>
      </div>
    </motion.div>
  );
}

const componentMap: Record<string, ComponentType> = {
  "my-profile": MyProfile,
  preferences: Preferences,
};

export default function ParentProfile() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/p/profile/my-profile", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
