import { Loader2, Save, SlidersHorizontal } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  useSaveUserPreferences,
  useUserPreferences,
} from "../../../../hooks/useUserPreferences";

interface TeacherPreferences {
  language: string;
  theme: string;
  timezone: string;
  dateFormat: string;
  compactView: boolean;
  showAvatars: boolean;
}

const DEFAULTS: TeacherPreferences = {
  language: "English",
  theme: "Light",
  timezone: "UTC",
  dateFormat: "MM/DD/YYYY",
  compactView: false,
  showAvatars: true,
};

export default function Preferences() {
  const [prefs, setPrefs] = useState<TeacherPreferences>(DEFAULTS);
  const { data: savedPrefs, isLoading } =
    useUserPreferences<TeacherPreferences>("teacher_preferences");
  const saveMutation = useSaveUserPreferences("teacher_preferences");

  useEffect(() => {
    if (savedPrefs) {
      setPrefs({ ...DEFAULTS, ...savedPrefs });
    }
  }, [savedPrefs]);

  function save() {
    saveMutation.mutate(prefs, {
      onSuccess: () => toast.success("Preferences saved"),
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
            <SlidersHorizontal className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">Preferences</h1>
            <p className="text-xs text-gray-400">Customize your experience</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Language
              </label>
              <select
                value={prefs.language}
                onChange={(e) =>
                  setPrefs({ ...prefs, language: e.target.value })
                }
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
              >
                {["English", "Spanish", "French", "Arabic"].map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Theme
              </label>
              <select
                value={prefs.theme}
                onChange={(e) => setPrefs({ ...prefs, theme: e.target.value })}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
              >
                {["Light", "System Default"].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Timezone
              </label>
              <select
                value={prefs.timezone}
                onChange={(e) =>
                  setPrefs({ ...prefs, timezone: e.target.value })
                }
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
              >
                {[
                  "UTC",
                  "UTC-5 (EST)",
                  "UTC-8 (PST)",
                  "UTC+1 (CET)",
                  "UTC+3 (MSK)",
                  "UTC+8 (CST)",
                ].map((tz) => (
                  <option key={tz}>{tz}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Date Format
              </label>
              <select
                value={prefs.dateFormat}
                onChange={(e) =>
                  setPrefs({ ...prefs, dateFormat: e.target.value })
                }
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
              >
                {["MM/DD/YYYY", "DD/MM/YYYY", "YYYY-MM-DD"].map((f) => (
                  <option key={f}>{f}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-3">
            {(
              [
                {
                  key: "compactView",
                  label: "Compact View",
                  desc: "Reduce spacing for denser information display",
                },
                {
                  key: "showAvatars",
                  label: "Show Avatars",
                  desc: "Display student and teacher avatars in lists",
                },
              ] as {
                key: keyof TeacherPreferences;
                label: string;
                desc: string;
              }[]
            ).map(({ key, label, desc }) => (
              <div
                key={key}
                className="flex items-center justify-between py-2 border-t border-gray-50"
              >
                <div>
                  <div className="text-sm font-medium text-gray-800">
                    {label}
                  </div>
                  <div className="text-xs text-gray-500">{desc}</div>
                </div>
                <button
                  onClick={() => setPrefs({ ...prefs, [key]: !prefs[key] })}
                  className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer ${prefs[key] ? "bg-indigo-600" : "bg-gray-200"}`}
                >
                  <div
                    className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${prefs[key] ? "translate-x-5" : "translate-x-0.5"}`}
                  />
                </button>
              </div>
            ))}
          </div>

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
      </div>
    </motion.div>
  );
}
