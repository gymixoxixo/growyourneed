import { Bell, Loader2, Save } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  useSaveUserPreferences,
  useUserPreferences,
} from "../../../../hooks/useUserPreferences";

type Tab = "channels" | "rules" | "quiet";

interface ChannelSettings {
  email: boolean;
  push: boolean;
  sms: boolean;
}
interface QuietHours {
  enabled: boolean;
  start: string;
  end: string;
}
interface RuleSettings {
  newMessage: boolean;
  reply: boolean;
  urgent: boolean;
  unreadReminder: boolean;
}
interface NotificationData {
  channels: ChannelSettings;
  quiet: QuietHours;
  rules: RuleSettings;
}

const FALLBACK: NotificationData = {
  channels: { email: true, push: true, sms: false },
  quiet: { enabled: false, start: "22:00", end: "07:00" },
  rules: {
    newMessage: true,
    reply: true,
    urgent: true,
    unreadReminder: true,
  },
};

export default function MessageNotifications() {
  const { data: savedData, isLoading: loadingPrefs } =
    useUserPreferences<NotificationData>("teacher_message_notifications");
  const saveMutation = useSaveUserPreferences("teacher_message_notifications");

  const stored = savedData ?? FALLBACK;
  const [tab, setTab] = useState<Tab>("channels");
  const [channels, setChannels] = useState<ChannelSettings>(stored.channels);
  const [quiet, setQuiet] = useState<QuietHours>(stored.quiet);
  const [rules, setRules] = useState<RuleSettings>(stored.rules);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (savedData) {
      setChannels(savedData.channels);
      setQuiet(savedData.quiet);
      setRules(savedData.rules);
      setDirty(false);
    }
  }, [savedData]);

  useEffect(() => {
    setDirty(true);
  }, [channels, quiet, rules]);

  const save = () => {
    const data: NotificationData = { channels, quiet, rules };
    saveMutation.mutate(data, {
      onSuccess: () => {
        setDirty(false);
        toast.success("Notification settings saved");
      },
      onError: () => toast.error("Failed to save notification settings"),
    });
  };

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
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500 flex items-center justify-center shadow-sm">
              <Bell className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Notification Settings
              </h1>
              <p className="text-xs text-gray-400">Manage alert preferences</p>
            </div>
          </div>
          <button
            onClick={save}
            disabled={saveMutation.isPending || !dirty}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            {saveMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {saveMutation.isPending ? "Saving…" : "Save"}
          </button>
        </div>

        <div className="flex gap-2">
          {(["channels", "rules", "quiet"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors cursor-pointer ${tab === t ? "bg-indigo-600 text-white" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"}`}
            >
              {t === "quiet" ? "Quiet Hours" : t}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          {tab === "channels" && (
            <>
              <p className="text-sm text-gray-500 mb-2">
                Choose how you receive message notifications.
              </p>
              {(["email", "push", "sms"] as (keyof ChannelSettings)[]).map(
                (ch) => (
                  <label
                    key={ch}
                    className="flex items-center justify-between p-3 border border-gray-100 rounded-xl cursor-pointer hover:bg-gray-50"
                  >
                    <span className="text-sm font-medium text-gray-700 capitalize">
                      {ch === "sms" ? "SMS" : ch} Notifications
                    </span>
                    <input
                      type="checkbox"
                      checked={channels[ch]}
                      onChange={(e) =>
                        setChannels((p) => ({ ...p, [ch]: e.target.checked }))
                      }
                      className="w-4 h-4 rounded text-indigo-600"
                    />
                  </label>
                ),
              )}
            </>
          )}
          {tab === "rules" && (
            <div className="space-y-3">
              <p className="text-sm text-gray-500">
                Configure notification rules and triggers.
              </p>
              {[
                { key: "newMessage" as const, label: "New message received" },
                { key: "reply" as const, label: "Reply to your message" },
                { key: "urgent" as const, label: "Message marked urgent" },
                {
                  key: "unreadReminder" as const,
                  label: "Unread reminder after 24h",
                },
              ].map((rule) => (
                <label
                  key={rule.key}
                  className="flex items-center justify-between p-3 border border-gray-100 rounded-xl cursor-pointer hover:bg-gray-50"
                >
                  <span className="text-sm text-gray-700">{rule.label}</span>
                  <input
                    type="checkbox"
                    checked={rules[rule.key]}
                    onChange={(e) =>
                      setRules((p) => ({ ...p, [rule.key]: e.target.checked }))
                    }
                    className="w-4 h-4 rounded text-indigo-600"
                  />
                </label>
              ))}
            </div>
          )}
          {tab === "quiet" && (
            <>
              <label className="flex items-center gap-3 cursor-pointer mb-3">
                <input
                  type="checkbox"
                  checked={quiet.enabled}
                  onChange={(e) =>
                    setQuiet((p) => ({ ...p, enabled: e.target.checked }))
                  }
                  className="w-4 h-4 rounded text-indigo-600"
                />
                <span className="text-sm font-medium text-gray-700">
                  Enable quiet hours (suppress notifications)
                </span>
              </label>
              {quiet.enabled && (
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                      Start
                    </label>
                    <input
                      type="time"
                      value={quiet.start}
                      onChange={(e) =>
                        setQuiet((p) => ({ ...p, start: e.target.value }))
                      }
                      className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                      End
                    </label>
                    <input
                      type="time"
                      value={quiet.end}
                      onChange={(e) =>
                        setQuiet((p) => ({ ...p, end: e.target.value }))
                      }
                      className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
