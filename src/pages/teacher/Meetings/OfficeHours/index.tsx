import { Clock, Loader2, Save } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  useSaveTeacherOfficeHours,
  useTeacherOfficeHours,
} from "../../../../hooks/teacher";

const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

interface DaySlot {
  enabled: boolean;
  start: string;
  end: string;
  location: string;
}

const defaultHours: Record<string, DaySlot> = {
  Monday: { enabled: false, start: "", end: "", location: "" },
  Tuesday: { enabled: false, start: "", end: "", location: "" },
  Wednesday: { enabled: false, start: "", end: "", location: "" },
  Thursday: { enabled: false, start: "", end: "", location: "" },
  Friday: { enabled: false, start: "", end: "", location: "" },
};

export default function OfficeHours() {
  const [hours, setHours] = useState<Record<string, DaySlot>>(defaultHours);
  const { data: serverHours, isLoading } = useTeacherOfficeHours();
  const saveMutation = useSaveTeacherOfficeHours();

  // Populate form from server data on load
  useEffect(() => {
    if (serverHours && serverHours.length > 0) {
      const fromServer: Record<string, DaySlot> = { ...defaultHours };
      for (const slot of serverHours) {
        fromServer[slot.day_of_week] = {
          enabled: slot.enabled,
          start: slot.start_time,
          end: slot.end_time,
          location: slot.location || "",
        };
      }
      setHours(fromServer);
    }
  }, [serverHours]);

  const setDay = (day: string, field: keyof DaySlot, value: string | boolean) =>
    setHours((prev) => ({ ...prev, [day]: { ...prev[day], [field]: value } }));

  const save = () => {
    const slots = days.map((day) => ({
      day_of_week: day,
      start_time: hours[day].start,
      end_time: hours[day].end,
      location: hours[day].location || undefined,
      enabled: hours[day].enabled,
    }));
    saveMutation.mutate(slots, {
      onSuccess: () => toast.success("Office hours saved"),
      onError: () => toast.error("Failed to save office hours"),
    });
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-teal-500" />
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
            <div className="w-10 h-10 rounded-xl bg-teal-500 flex items-center justify-center shadow-sm">
              <Clock className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">Office Hours</h1>
              <p className="text-xs text-gray-400">Weekly availability slots</p>
            </div>
          </div>
          <button
            onClick={save}
            disabled={saveMutation.isPending}
            className="flex items-center gap-2 px-4 py-2 bg-teal-600 text-white rounded-xl text-sm font-semibold hover:bg-teal-700 transition-colors cursor-pointer disabled:opacity-60"
          >
            {saveMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {saveMutation.isPending ? "Saving…" : "Save"}
          </button>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-3">
          {days.map((day) => {
            const slot = hours[day];
            return (
              <div key={day} className="border border-gray-100 rounded-xl p-4">
                <div className="flex items-center gap-3 mb-3">
                  <input
                    type="checkbox"
                    checked={slot.enabled}
                    onChange={(e) => setDay(day, "enabled", e.target.checked)}
                    className="w-4 h-4 rounded text-teal-600"
                    id={`day-${day}`}
                  />
                  <label
                    htmlFor={`day-${day}`}
                    className="text-sm font-semibold text-gray-800 cursor-pointer"
                  >
                    {day}
                  </label>
                </div>
                {slot.enabled && (
                  <div className="grid grid-cols-3 gap-3 mt-1">
                    <div>
                      <label className="block text-xs text-gray-400 mb-1">
                        Start
                      </label>
                      <input
                        type="time"
                        value={slot.start}
                        onChange={(e) => setDay(day, "start", e.target.value)}
                        className="w-full border border-gray-200 rounded-xl px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-400 mb-1">
                        End
                      </label>
                      <input
                        type="time"
                        value={slot.end}
                        onChange={(e) => setDay(day, "end", e.target.value)}
                        className="w-full border border-gray-200 rounded-xl px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-gray-400 mb-1">
                        Location
                      </label>
                      <input
                        type="text"
                        value={slot.location}
                        onChange={(e) =>
                          setDay(day, "location", e.target.value)
                        }
                        placeholder="Room / Online"
                        className="w-full border border-gray-200 rounded-xl px-2 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-teal-500"
                      />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
