import { CalendarPlus, Loader2, Save, Video } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useNavigate } from "react-router-dom";
import { useCreateTeacherMeeting } from "../../../../hooks/teacher";

interface MeetingForm {
  title: string;
  with: string;
  date: string;
  time: string;
  type: "video" | "in-person" | "phone";
  link: string;
  notes: string;
}

const empty: MeetingForm = {
  title: "",
  with: "",
  date: "",
  time: "",
  type: "video",
  link: "",
  notes: "",
};

export default function ScheduleMeeting() {
  const [form, setForm] = useState<MeetingForm>(empty);
  const navigate = useNavigate();
  const createMeeting = useCreateTeacherMeeting();
  const set = (key: keyof MeetingForm, val: string) =>
    setForm((p) => ({ ...p, [key]: val }));

  const handleSchedule = () => {
    if (!form.title || !form.date || !form.time) {
      toast.error("Title, date, and time are required");
      return;
    }
    createMeeting.mutate(
      {
        title: form.title.trim(),
        with_name: form.with.trim() || undefined,
        meeting_type: form.type,
        meeting_date: form.date,
        start_time: form.time,
        location: form.type === "in-person" ? undefined : undefined,
        video_link:
          form.type === "video" ? form.link.trim() || undefined : undefined,
        notes: form.notes.trim() || undefined,
      },
      {
        onSuccess: () => {
          toast.success("Meeting scheduled successfully");
          setForm(empty);
          navigate("/t/meetings/upcoming");
        },
        onError: () => {
          toast.error("Failed to schedule meeting");
        },
      },
    );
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
            <div className="w-10 h-10 rounded-xl bg-teal-500 flex items-center justify-center shadow-sm">
              <CalendarPlus className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Schedule Meeting
              </h1>
              <p className="text-xs text-gray-400">Set up a new meeting</p>
            </div>
          </div>
          <button
            onClick={handleSchedule}
            disabled={createMeeting.isPending}
            className="flex items-center gap-2 px-4 py-2 bg-teal-600 text-white rounded-xl text-sm font-semibold hover:bg-teal-700 transition-colors cursor-pointer disabled:opacity-60"
          >
            {createMeeting.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {createMeeting.isPending ? "Scheduling…" : "Schedule"}
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
              Meeting Title *
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => set("title", e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
              Meeting With
            </label>
            <input
              type="text"
              value={form.with}
              onChange={(e) => set("with", e.target.value)}
              placeholder="Parent name, student name, team…"
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                Date *
              </label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => set("date", e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                Time *
              </label>
              <input
                type="time"
                value={form.time}
                onChange={(e) => set("time", e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
              Meeting Type
            </label>
            <div className="flex gap-3">
              {[
                { val: "video", label: "Video Call" },
                { val: "in-person", label: "In Person" },
                { val: "phone", label: "Phone" },
              ].map(({ val, label }) => (
                <button
                  key={val}
                  onClick={() => set("type", val)}
                  className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${form.type === val ? "bg-teal-600 text-white border-teal-600" : "border-gray-200 text-gray-600 hover:bg-gray-50"}`}
                >
                  {val === "video" && <Video className="w-3.5 h-3.5" />}
                  {label}
                </button>
              ))}
            </div>
          </div>
          {form.type === "video" && (
            <div>
              <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                Meeting Link
              </label>
              <input
                type="url"
                value={form.link}
                onChange={(e) => set("link", e.target.value)}
                placeholder="https://meet.example.com/…"
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
              Notes
            </label>
            <textarea
              value={form.notes}
              onChange={(e) => set("notes", e.target.value)}
              rows={3}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
            />
          </div>
        </div>
      </div>
    </motion.div>
  );
}
