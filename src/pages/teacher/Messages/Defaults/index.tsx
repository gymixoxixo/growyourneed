import { Loader2, Save, Settings } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  useSaveUserPreferences,
  useUserPreferences,
} from "../../../../hooks/useUserPreferences";

type Tab = "general" | "reply" | "scheduling";

interface GeneralPrefs {
  signature: string;
  defaultSubject: string;
  autoReply: boolean;
}
interface ReplyPrefs {
  replyDelay: string;
  includeOriginal: boolean;
}
interface SchedulingPrefs {
  sendAt: string;
  timezone: string;
}
interface MessageDefaults {
  general: GeneralPrefs;
  reply: ReplyPrefs;
  scheduling: SchedulingPrefs;
}

const FALLBACK: MessageDefaults = {
  general: { signature: "", defaultSubject: "", autoReply: false },
  reply: { replyDelay: "immediately", includeOriginal: true },
  scheduling: { sendAt: "09:00", timezone: "UTC" },
};

export default function Defaults() {
  const { data: savedData, isLoading: loadingPrefs } =
    useUserPreferences<MessageDefaults>("teacher_message_defaults");
  const saveMutation = useSaveUserPreferences("teacher_message_defaults");

  const stored = savedData ?? FALLBACK;
  const [tab, setTab] = useState<Tab>("general");
  const [general, setGeneral] = useState<GeneralPrefs>(stored.general);
  const [reply, setReply] = useState<ReplyPrefs>(stored.reply);
  const [scheduling, setScheduling] = useState<SchedulingPrefs>(
    stored.scheduling,
  );
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (savedData) {
      setGeneral(savedData.general);
      setReply(savedData.reply);
      setScheduling(savedData.scheduling);
      setDirty(false);
    }
  }, [savedData]);

  useEffect(() => {
    setDirty(true);
  }, [general, reply, scheduling]);

  const save = () => {
    const data: MessageDefaults = { general, reply, scheduling };
    saveMutation.mutate(data, {
      onSuccess: () => {
        setDirty(false);
        toast.success("Defaults saved");
      },
      onError: () => toast.error("Failed to save defaults"),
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
              <Settings className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Message Defaults
              </h1>
              <p className="text-xs text-gray-400">
                Default messaging preferences
              </p>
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
          {(["general", "reply", "scheduling"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors cursor-pointer ${tab === t ? "bg-indigo-600 text-white" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"}`}
            >
              {t}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          {tab === "general" && (
            <>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                  Default Subject Prefix
                </label>
                <input
                  type="text"
                  value={general.defaultSubject}
                  onChange={(e) =>
                    setGeneral((p) => ({
                      ...p,
                      defaultSubject: e.target.value,
                    }))
                  }
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                  Email Signature
                </label>
                <textarea
                  value={general.signature}
                  onChange={(e) =>
                    setGeneral((p) => ({ ...p, signature: e.target.value }))
                  }
                  rows={4}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={general.autoReply}
                  onChange={(e) =>
                    setGeneral((p) => ({ ...p, autoReply: e.target.checked }))
                  }
                  className="w-4 h-4 rounded text-indigo-600"
                />
                <span className="text-sm text-gray-700">
                  Enable auto-reply when unavailable
                </span>
              </label>
            </>
          )}
          {tab === "reply" && (
            <>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                  Reply Delay
                </label>
                <select
                  value={reply.replyDelay}
                  onChange={(e) =>
                    setReply((p) => ({ ...p, replyDelay: e.target.value }))
                  }
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="immediately">Immediately</option>
                  <option value="1h">After 1 hour</option>
                  <option value="24h">After 24 hours</option>
                </select>
              </div>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={reply.includeOriginal}
                  onChange={(e) =>
                    setReply((p) => ({
                      ...p,
                      includeOriginal: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 rounded text-indigo-600"
                />
                <span className="text-sm text-gray-700">
                  Include original message in reply
                </span>
              </label>
            </>
          )}
          {tab === "scheduling" && (
            <>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                  Default Send Time
                </label>
                <input
                  type="time"
                  value={scheduling.sendAt}
                  onChange={(e) =>
                    setScheduling((p) => ({ ...p, sendAt: e.target.value }))
                  }
                  className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                  Timezone
                </label>
                <select
                  value={scheduling.timezone}
                  onChange={(e) =>
                    setScheduling((p) => ({ ...p, timezone: e.target.value }))
                  }
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="UTC">UTC</option>
                  <option value="America/New_York">Eastern</option>
                  <option value="America/Chicago">Central</option>
                  <option value="America/Los_Angeles">Pacific</option>
                  <option value="Europe/London">London</option>
                </select>
              </div>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
