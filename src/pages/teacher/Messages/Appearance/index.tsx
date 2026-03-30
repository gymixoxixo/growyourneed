import { Loader2, PieChart, Save } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  useSaveUserPreferences,
  useUserPreferences,
} from "../../../../hooks/useUserPreferences";

type Tab = "theme" | "layout" | "signature";

interface ThemePrefs {
  accentColor: string;
  fontSize: string;
  density: string;
}
interface LayoutPrefs {
  preview: string;
  sortBy: string;
}
interface SignaturePrefs {
  text: string;
  showAvatar: boolean;
}
interface MessagesAppearanceData {
  theme: ThemePrefs;
  layout: LayoutPrefs;
  signature: SignaturePrefs;
}

const FALLBACK: MessagesAppearanceData = {
  theme: {
    accentColor: "#4F46E5",
    fontSize: "medium",
    density: "comfortable",
  },
  layout: { preview: "split", sortBy: "newest" },
  signature: { text: "", showAvatar: true },
};

export default function MessagesAppearance() {
  const { data: savedData, isLoading: loadingPrefs } =
    useUserPreferences<MessagesAppearanceData>("teacher_messages_appearance");
  const saveMutation = useSaveUserPreferences("teacher_messages_appearance");

  const stored = savedData ?? FALLBACK;
  const [tab, setTab] = useState<Tab>("theme");
  const [theme, setTheme] = useState<ThemePrefs>(stored.theme);
  const [layout, setLayout] = useState<LayoutPrefs>(stored.layout);
  const [signature, setSignature] = useState<SignaturePrefs>(stored.signature);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (savedData) {
      setTheme(savedData.theme);
      setLayout(savedData.layout);
      setSignature(savedData.signature);
      setDirty(false);
    }
  }, [savedData]);

  useEffect(() => {
    setDirty(true);
  }, [theme, layout, signature]);

  const save = () => {
    const data: MessagesAppearanceData = { theme, layout, signature };
    saveMutation.mutate(data, {
      onSuccess: () => {
        setDirty(false);
        toast.success("Appearance saved");
      },
      onError: () => toast.error("Failed to save appearance"),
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
              <PieChart className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Messages Appearance
              </h1>
              <p className="text-xs text-gray-400">Customize look & feel</p>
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
          {(["theme", "layout", "signature"] as Tab[]).map((t) => (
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
          {tab === "theme" && (
            <>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                  Accent Color
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={theme.accentColor}
                    onChange={(e) =>
                      setTheme((p) => ({ ...p, accentColor: e.target.value }))
                    }
                    className="w-10 h-10 rounded-lg border border-gray-200 cursor-pointer"
                  />
                  <span className="text-sm font-mono text-gray-600">
                    {theme.accentColor}
                  </span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                  Font Size
                </label>
                <div className="flex gap-2">
                  {["small", "medium", "large"].map((s) => (
                    <button
                      key={s}
                      onClick={() => setTheme((p) => ({ ...p, fontSize: s }))}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize cursor-pointer transition-colors ${theme.fontSize === s ? "bg-indigo-600 text-white" : "border border-gray-200 text-gray-600 hover:bg-gray-50"}`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                  Density
                </label>
                <div className="flex gap-2">
                  {["compact", "comfortable", "spacious"].map((d) => (
                    <button
                      key={d}
                      onClick={() => setTheme((p) => ({ ...p, density: d }))}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize cursor-pointer transition-colors ${theme.density === d ? "bg-indigo-600 text-white" : "border border-gray-200 text-gray-600 hover:bg-gray-50"}`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}
          {tab === "layout" && (
            <>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                  Preview Pane
                </label>
                <div className="flex gap-2">
                  {["split", "full", "hidden"].map((v) => (
                    <button
                      key={v}
                      onClick={() => setLayout((p) => ({ ...p, preview: v }))}
                      className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize cursor-pointer transition-colors ${layout.preview === v ? "bg-indigo-600 text-white" : "border border-gray-200 text-gray-600 hover:bg-gray-50"}`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                  Sort Messages By
                </label>
                <select
                  value={layout.sortBy}
                  onChange={(e) =>
                    setLayout((p) => ({ ...p, sortBy: e.target.value }))
                  }
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="newest">Newest First</option>
                  <option value="oldest">Oldest First</option>
                  <option value="unread">Unread First</option>
                </select>
              </div>
            </>
          )}
          {tab === "signature" && (
            <>
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                  Email Signature
                </label>
                <textarea
                  value={signature.text}
                  onChange={(e) =>
                    setSignature((p) => ({ ...p, text: e.target.value }))
                  }
                  rows={5}
                  placeholder="Best regards,&#10;[Your Name]&#10;[Your Title]"
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
                />
              </div>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={signature.showAvatar}
                  onChange={(e) =>
                    setSignature((p) => ({
                      ...p,
                      showAvatar: e.target.checked,
                    }))
                  }
                  className="w-4 h-4 rounded text-indigo-600"
                />
                <span className="text-sm text-gray-700">
                  Show profile picture in signature
                </span>
              </label>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
