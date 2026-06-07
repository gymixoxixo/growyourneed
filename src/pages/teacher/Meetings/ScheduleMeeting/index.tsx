import { isAxiosError } from "axios";
import { CalendarPlus, Loader2, MapPin, Save, Video } from "lucide-react";
import { motion } from "motion/react";
import { type FormEvent, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { useCreateTeacherMeeting } from "../../../../hooks/teacher";

interface MeetingForm {
  title: string;
  with: string;
  date: string;
  time: string;
  type: "video" | "in-person" | "phone";
  link: string;
  location: string;
  notes: string;
}

interface ApiErrorResponse {
  message?: string;
}

const empty: MeetingForm = {
  title: "",
  with: "",
  date: "",
  time: "",
  type: "video",
  link: "",
  location: "",
  notes: "",
};

const getApiErrorMessage = (error: unknown, fallback: string) => {
  if (isAxiosError<ApiErrorResponse>(error)) {
    return error.response?.data?.message || fallback;
  }

  return fallback;
};

export default function ScheduleMeeting() {
  const { t } = useTranslation();
  const [form, setForm] = useState<MeetingForm>(empty);
  const navigate = useNavigate();
  const createMeeting = useCreateTeacherMeeting();

  const set = <Key extends keyof MeetingForm>(
    key: Key,
    value: MeetingForm[Key],
  ) => setForm((previous) => ({ ...previous, [key]: value }));

  const handleSchedule = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const title = form.title.trim();
    const meetingDate = form.date.trim();
    const startTime = form.time.trim();
    if (!title || !meetingDate || !startTime) {
      toast.error(
        t(
          "teacher.meetings.schedule.required",
          "Title, date, and time are required",
        ),
      );
      return;
    }

    createMeeting.mutate(
      {
        title,
        with_name: form.with.trim() || undefined,
        meeting_type: form.type,
        meeting_date: meetingDate,
        start_time: startTime,
        location:
          form.type === "in-person"
            ? form.location.trim() || undefined
            : undefined,
        video_link:
          form.type === "video" ? form.link.trim() || undefined : undefined,
        notes: form.notes.trim() || undefined,
      },
      {
        onSuccess: () => {
          toast.success(
            t(
              "teacher.meetings.schedule.success",
              "Meeting scheduled successfully",
            ),
          );
          setForm(empty);
          navigate("/t/meetings/upcoming");
        },
        onError: (error) => {
          toast.error(
            getApiErrorMessage(
              error,
              t(
                "teacher.meetings.schedule.failure",
                "Failed to schedule meeting",
              ),
            ),
          );
        },
      },
    );
  };

  const meetingTypes: Array<{
    value: MeetingForm["type"];
    label: string;
  }> = [
    {
      value: "video",
      label: t("teacher.meetings.schedule.type_video", "Video Call"),
    },
    {
      value: "in-person",
      label: t("teacher.meetings.schedule.type_in_person", "In Person"),
    },
    {
      value: "phone",
      label: t("teacher.meetings.schedule.type_phone", "Phone"),
    },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <form
        id="teacher-schedule-meeting-form"
        onSubmit={handleSchedule}
        className="mx-auto max-w-2xl space-y-4"
      >
        <div className="flex items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-500 shadow-sm">
              <CalendarPlus className="h-5 w-5 text-white" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg font-black text-gray-900">
                {t("teacher.meetings.schedule.title", "Schedule Meeting")}
              </h1>
              <p className="text-xs text-gray-400">
                {t(
                  "teacher.meetings.schedule.subtitle",
                  "Set up a new meeting",
                )}
              </p>
            </div>
          </div>
          <button
            type="submit"
            disabled={createMeeting.isPending}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:opacity-60"
          >
            {createMeeting.isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {createMeeting.isPending
              ? t("teacher.meetings.schedule.scheduling", "Scheduling...")
              : t("teacher.meetings.schedule.submit", "Schedule")}
          </button>
        </div>

        <div className="space-y-4 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          <div>
            <label
              htmlFor="teacher-meeting-title"
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500"
            >
              {t("teacher.meetings.schedule.meeting_title", "Meeting Title")} *
            </label>
            <input
              id="teacher-meeting-title"
              type="text"
              value={form.title}
              onChange={(event) => set("title", event.target.value)}
              required
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div>
            <label
              htmlFor="teacher-meeting-with"
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500"
            >
              {t("teacher.meetings.schedule.meeting_with", "Meeting With")}
            </label>
            <input
              id="teacher-meeting-with"
              type="text"
              value={form.with}
              onChange={(event) => set("with", event.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="teacher-meeting-date"
                className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500"
              >
                {t("teacher.meetings.schedule.date", "Date")} *
              </label>
              <input
                id="teacher-meeting-date"
                type="date"
                value={form.date}
                onChange={(event) => set("date", event.target.value)}
                required
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label
                htmlFor="teacher-meeting-time"
                className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500"
              >
                {t("teacher.meetings.schedule.time", "Time")} *
              </label>
              <input
                id="teacher-meeting-time"
                type="time"
                value={form.time}
                onChange={(event) => set("time", event.target.value)}
                required
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          <div>
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500">
              {t("teacher.meetings.schedule.meeting_type", "Meeting Type")}
            </span>
            <div className="flex flex-wrap gap-3">
              {meetingTypes.map((item) => (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => set("type", item.value)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors ${
                    form.type === item.value
                      ? "border-teal-600 bg-teal-600 text-white"
                      : "border-gray-200 text-gray-600 hover:bg-gray-50"
                  }`}
                >
                  {item.value === "video" ? (
                    <Video className="h-3.5 w-3.5" />
                  ) : item.value === "in-person" ? (
                    <MapPin className="h-3.5 w-3.5" />
                  ) : null}
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {form.type === "video" ? (
            <div>
              <label
                htmlFor="teacher-meeting-link"
                className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500"
              >
                {t("teacher.meetings.schedule.meeting_link", "Meeting Link")}
              </label>
              <input
                id="teacher-meeting-link"
                type="url"
                value={form.link}
                onChange={(event) => set("link", event.target.value)}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          ) : null}

          {form.type === "in-person" ? (
            <div>
              <label
                htmlFor="teacher-meeting-location"
                className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500"
              >
                {t("teacher.meetings.schedule.location", "Location")}
              </label>
              <input
                id="teacher-meeting-location"
                type="text"
                value={form.location}
                onChange={(event) => set("location", event.target.value)}
                className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          ) : null}

          <div>
            <label
              htmlFor="teacher-meeting-notes"
              className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500"
            >
              {t("teacher.meetings.schedule.notes", "Notes")}
            </label>
            <textarea
              id="teacher-meeting-notes"
              value={form.notes}
              onChange={(event) => set("notes", event.target.value)}
              rows={3}
              className="w-full resize-none rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
            />
          </div>
        </div>
      </form>
    </motion.div>
  );
}
