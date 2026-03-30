import {
  CheckCircle2,
  Loader2,
  Save,
  Settings,
  Wifi,
  WifiOff,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useAIProvider } from "../../../../hooks/admin-school/useConversations";
import {
  useSaveUserPreferences,
  useUserPreferences,
} from "../../../../hooks/useUserPreferences";

interface AIPreferences {
  language: string;
  tone: string;
  autoSuggest: boolean;
  contextualHelp: boolean;
  historyRetention: string;
}

const DEFAULTS: AIPreferences = {
  language: "English",
  tone: "Professional",
  autoSuggest: true,
  contextualHelp: true,
  historyRetention: "7 days",
};

export default function AISettings() {
  const { data: providerInfo } = useAIProvider();
  const { data: savedPrefs, isLoading: loadingPrefs } =
    useUserPreferences<AIPreferences>("teacher_ai_preferences");
  const saveMutation = useSaveUserPreferences("teacher_ai_preferences");

  const [prefs, setPrefs] = useState<AIPreferences>(DEFAULTS);

  useEffect(() => {
    if (savedPrefs) {
      setPrefs({ ...DEFAULTS, ...savedPrefs });
    }
  }, [savedPrefs]);

  function save() {
    saveMutation.mutate(prefs, {
      onSuccess: () => toast.success("AI preferences saved"),
      onError: () => toast.error("Failed to save AI preferences"),
    });
  }

  if (loadingPrefs) {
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
            <Settings className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">AI Settings</h1>
            <p className="text-xs text-gray-400">Configure AI preferences</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-5">
          {/* Live provider status */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-gray-50 border border-gray-100">
            <div className="flex items-center gap-2.5">
              {providerInfo?.providerStatus === "available" ? (
                <Wifi className="w-4 h-4 text-emerald-500 shrink-0" />
              ) : (
                <WifiOff className="w-4 h-4 text-red-400 shrink-0" />
              )}
              <div>
                <p className="text-xs font-semibold text-gray-800">
                  {providerInfo
                    ? `${providerInfo.provider === "gemini" ? "Gemini" : "Ollama"} · ${providerInfo.model}`
                    : "Loading provider…"}
                </p>
                <p className="text-[10px] text-gray-400 mt-0.5">
                  Streaming responses always enabled
                </p>
              </div>
            </div>
            {providerInfo?.providerStatus === "available" && (
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            )}
          </div>

          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Response Language
              </label>
              <select
                value={prefs.language}
                onChange={(e) =>
                  setPrefs({ ...prefs, language: e.target.value })
                }
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
              >
                {[
                  "English",
                  "Spanish",
                  "French",
                  "Arabic",
                  "German",
                  "Portuguese",
                ].map((l) => (
                  <option key={l}>{l}</option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <label className="block text-xs font-medium text-gray-600 mb-1">
                Default Tone
              </label>
              <select
                value={prefs.tone}
                onChange={(e) => setPrefs({ ...prefs, tone: e.target.value })}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
              >
                {[
                  "Professional",
                  "Friendly",
                  "Formal",
                  "Concise",
                  "Detailed",
                ].map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">
              Chat History Retention
            </label>
            <select
              value={prefs.historyRetention}
              onChange={(e) =>
                setPrefs({ ...prefs, historyRetention: e.target.value })
              }
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300"
            >
              {["1 day", "7 days", "30 days", "90 days", "Never"].map((h) => (
                <option key={h}>{h}</option>
              ))}
            </select>
          </div>

          <div className="space-y-3">
            {(
              [
                {
                  key: "autoSuggest",
                  label: "Auto-Suggest Responses",
                  desc: "Show AI suggestions while typing",
                },
                {
                  key: "contextualHelp",
                  label: "Contextual Help",
                  desc: "AI adapts based on current page context",
                },
              ] as { key: keyof AIPreferences; label: string; desc: string }[]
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
                    className={`absolute top-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform ${prefs[key] ? "translate-x-5.5" : "translate-x-0.5"}`}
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
