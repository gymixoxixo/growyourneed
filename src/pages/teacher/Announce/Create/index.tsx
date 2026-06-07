import { Megaphone, Send } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useCreateTeacherAnnouncement } from "../../../../hooks/teacher/useTeacherAnnouncements";
import type { AnnouncementAudience } from "../../../../types";

interface AnnounceForm {
  title: string;
  content: string;
  target: AnnouncementAudience;
}

const empty: AnnounceForm = { title: "", content: "", target: "all" };
const audienceOptions: { value: AnnouncementAudience; label: string }[] = [
  { value: "all", label: "Everyone" },
  { value: "teachers", label: "Teachers Only" },
  { value: "students", label: "Students Only" },
  { value: "parents", label: "Parents Only" },
  { value: "staff", label: "Staff Only" },
];

function isAnnouncementAudience(value: string): value is AnnouncementAudience {
  return audienceOptions.some((option) => option.value === value);
}

export default function CreateAnnouncement() {
  const createAnnouncement = useCreateTeacherAnnouncement();
  const [form, setForm] = useState<AnnounceForm>(empty);

  const set = (key: keyof AnnounceForm, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async () => {
    if (!form.title || !form.content) {
      toast.error("Title and content are required");
      return;
    }
    try {
      await createAnnouncement.mutateAsync({
        title: form.title,
        content: form.content,
        target_audience: form.target,
        status: "published",
      });
      toast.success("Announcement published");
      setForm(empty);
    } catch {
      toast.error("Failed to publish");
    }
  };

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
            <div className="w-10 h-10 rounded-xl bg-pink-500 flex items-center justify-center shadow-sm">
              <Megaphone className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Create Announcement
              </h1>
              <p className="text-xs text-gray-400">
                Broadcast to your audience
              </p>
            </div>
          </div>
          <button
            onClick={handleSubmit}
            disabled={createAnnouncement.isPending}
            className="flex items-center gap-2 px-4 py-2 bg-pink-600 text-white rounded-xl text-sm font-semibold hover:bg-pink-700 disabled:opacity-50 transition-colors cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {createAnnouncement.isPending ? "Publishing…" : "Publish"}
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
              Title *
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
              Target Audience
            </label>
            <select
              value={form.target}
              onChange={(e) => {
                if (isAnnouncementAudience(e.target.value)) {
                  set("target", e.target.value);
                }
              }}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500"
            >
              {audienceOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
              Content *
            </label>
            <textarea
              value={form.content}
              onChange={(e) => set("content", e.target.value)}
              rows={7}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-pink-500 resize-none"
            />
          </div>
        </div>
      </div>
    </motion.div>
  );
}
