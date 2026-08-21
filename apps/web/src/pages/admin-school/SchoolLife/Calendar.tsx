import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import {
  Calendar as CalIcon,
  Clock,
  Edit2,
  Loader2,
  MapPin,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import * as z from "zod";
import {
  type AdminEventType,
  adminEventTargetAudiences,
  adminEventTypes,
} from "../../../../shared/admin-events";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  type CreateEventPayload,
  type SchoolEvent,
  type UpdateEventPayload,
  useCreateEvent,
  useDeleteEvent,
  useEvents,
  useUpdateEvent,
} from "../../../hooks/admin-school/useEvents";
import { useUsers } from "../../../hooks/admin-school/useUsers";
import type { User } from "../../../types";

const dateFieldSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date must use YYYY-MM-DD");
const optionalDateFieldSchema = z.union([dateFieldSchema, z.literal("")]).optional();
const optionalTimeFieldSchema = z
  .union([z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Time must use HH:mm"), z.literal("")])
  .optional();

const eventFormSchema = z.object({
  title: z.string().trim().min(1, "Title is required").max(200),
  description: z.string().trim().max(1000).optional(),
  event_type: z.enum(adminEventTypes).default("academic"),
  start_date: dateFieldSchema,
  start_time: optionalTimeFieldSchema,
  end_date: optionalDateFieldSchema,
  end_time: optionalTimeFieldSchema,
  location: z.string().trim().max(255).optional(),
  organizer_id: z.union([z.string().uuid("Invalid organizer ID"), z.literal("")]).default(""),
  target_audience: z.enum(adminEventTargetAudiences).default("all"),
  is_holiday: z.boolean().default(false),
  color: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Color must be a 6-digit hex value")
    .default("#4F46E5"),
});

type EventFormData = z.infer<typeof eventFormSchema>;

const COLORS = [
  "#4F46E5",
  "#10B981",
  "#F59E0B",
  "#EF4444",
  "#8B5CF6",
  "#EC4899",
  "#06B6D4",
  "#6366F1",
];
const EVENT_FILTER_TYPES = ["all", ...adminEventTypes] as const;

interface ApiErrorResponse {
  message?: string;
}

function getApiErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError<ApiErrorResponse>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

function isEventFilterType(value: string): value is (typeof EVENT_FILTER_TYPES)[number] {
  return EVENT_FILTER_TYPES.some((eventType) => eventType === value);
}

function optionalFormValue(value: string | undefined): string {
  return value?.trim() ?? "";
}

function buildCreateEventPayload(formData: EventFormData): CreateEventPayload {
  return {
    title: formData.title.trim(),
    description: optionalFormValue(formData.description),
    event_type: formData.event_type,
    start_date: formData.start_date,
    start_time: optionalFormValue(formData.start_time),
    end_date: optionalFormValue(formData.end_date),
    end_time: optionalFormValue(formData.end_time),
    location: optionalFormValue(formData.location),
    organizer_id: formData.organizer_id.trim(),
    target_audience: formData.target_audience,
    is_holiday: formData.is_holiday,
    color: formData.color,
  };
}

function buildUpdateEventPayload(id: string, formData: EventFormData): UpdateEventPayload {
  return {
    id,
    ...buildCreateEventPayload(formData),
  };
}

function formatOrganizerOption(user: User): string {
  const name = user.name?.trim();
  return name ? `${name} (${user.email})` : user.email;
}

export default function CalendarPage() {
  const { t } = useTranslation();
  const [showModal, setShowModal] = useState(false);
  const [editingEvent, setEditingEvent] = useState<SchoolEvent | null>(null);
  const [search, setSearch] = useState("");
  const [filterType, setFilterType] = useState<AdminEventType | "all">("all");
  const [viewMonth, setViewMonth] = useState(new Date().getMonth());
  const [viewYear, setViewYear] = useState(new Date().getFullYear());
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const {
    data: events,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useEvents({
    event_type: filterType === "all" ? undefined : filterType,
    month: viewMonth + 1,
    year: viewYear,
  });
  const createEvent = useCreateEvent();
  const updateEvent = useUpdateEvent();
  const deleteEvent = useDeleteEvent();
  const {
    data: organizerUsers,
    isLoading: isUsersLoading,
    isError: isUsersError,
    refetch: refetchUsers,
  } = useUsers({ limit: 100, sortBy: "name", sortDir: "asc" });
  const organizerOptions = organizerUsers?.data ?? [];
  const saving = createEvent.isPending || updateEvent.isPending;

  const filtered = (events ?? []).filter((e) => {
    const matchSearch = !search || e.title.toLowerCase().includes(search.toLowerCase());
    return matchSearch;
  });

  // Group events by date for calendar view
  const eventsByDate: Record<string, SchoolEvent[]> = {};
  for (const e of filtered) {
    const dateKey = e.start_date;
    if (!eventsByDate[dateKey]) eventsByDate[dateKey] = [];
    eventsByDate[dateKey].push(e);
  }

  // Generate calendar grid
  const firstDay = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const weeks: (number | null)[][] = [];
  let currentWeek: (number | null)[] = Array(firstDay).fill(null);
  for (let d = 1; d <= daysInMonth; d++) {
    currentWeek.push(d);
    if (currentWeek.length === 7) {
      weeks.push(currentWeek);
      currentWeek = [];
    }
  }
  if (currentWeek.length > 0) {
    while (currentWeek.length < 7) currentWeek.push(null);
    weeks.push(currentWeek);
  }
  const calendarCells = weeks.flat().map((day, index) => ({
    day,
    key: day
      ? `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`
      : `empty-${viewYear}-${viewMonth}-${index}`,
  }));

  const monthNames = [
    t("common.january"),
    t("common.february"),
    t("common.march"),
    t("common.april"),
    t("common.may"),
    t("common.june"),
    t("common.july"),
    t("common.august"),
    t("common.september"),
    t("common.october"),
    t("common.november"),
    t("common.december"),
  ];

  const {
    register,
    handleSubmit: rhfHandleSubmit,
    reset,
    formState: { errors },
  } = useForm<EventFormData>({
    resolver: zodResolver(eventFormSchema),
    defaultValues: {
      title: "",
      description: "",
      event_type: "academic",
      start_date: "",
      start_time: "",
      end_date: "",
      end_time: "",
      location: "",
      organizer_id: "",
      target_audience: "all",
      is_holiday: false,
      color: "#4F46E5",
    },
  });

  useEffect(() => {
    if (showModal) {
      reset(
        editingEvent
          ? {
              title: editingEvent.title,
              description: editingEvent.description ?? "",
              event_type: editingEvent.event_type ?? "academic",
              start_date: editingEvent.start_date,
              start_time: editingEvent.start_time ?? "",
              end_date: editingEvent.end_date ?? "",
              end_time: editingEvent.end_time ?? "",
              location: editingEvent.location ?? "",
              organizer_id: editingEvent.organizer_id ?? "",
              target_audience: editingEvent.target_audience ?? "all",
              is_holiday: Boolean(editingEvent.is_holiday),
              color: editingEvent.color ?? "#4F46E5",
            }
          : {
              title: "",
              description: "",
              event_type: "academic",
              start_date: "",
              start_time: "",
              end_date: "",
              end_time: "",
              location: "",
              organizer_id: "",
              target_audience: "all",
              is_holiday: false,
              color: "#4F46E5",
            },
      );
    }
  }, [showModal, editingEvent, reset]);

  const closeEventModal = () => {
    if (saving) return;
    setShowModal(false);
    setEditingEvent(null);
  };

  const onSubmit = async (formData: EventFormData) => {
    try {
      if (editingEvent) {
        await updateEvent.mutateAsync(buildUpdateEventPayload(editingEvent.id, formData));
        toast.success(t("school_life.event_updated"));
      } else {
        await createEvent.mutateAsync(buildCreateEventPayload(formData));
        toast.success(t("school_life.event_created"));
      }
      setShowModal(false);
      setEditingEvent(null);
    } catch (err) {
      toast.error(getApiErrorMessage(err, t("school_life.event_save_error")));
    }
  };

  const handleDelete = (id: string) => setDeleteTarget(id);
  const confirmEventDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteEvent.mutateAsync(deleteTarget);
      toast.success(t("school_life.event_deleted"));
    } catch (err) {
      toast.error(getApiErrorMessage(err, t("school_life.event_delete_error")));
    } finally {
      setDeleteTarget(null);
    }
  };

  const reportUnexpectedActionError = (err: unknown) => {
    toast.error(getApiErrorMessage(err, t("common.error_loading")));
  };

  const retryEvents = () => {
    refetch().catch(reportUnexpectedActionError);
  };

  const retryOrganizers = () => {
    refetchUsers().catch(reportUnexpectedActionError);
  };

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError)
    return (
      <ErrorState
        message={t("school_life.events_load_error", {
          defaultValue: "Failed to load calendar events.",
        })}
        onRetry={retryEvents}
      />
    );

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col min-h-0 p-6"
    >
      <div className="flex items-center justify-between mb-6 shrink-0">
        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <CalIcon className="w-5 h-5 text-indigo-500" /> {t("school_life.school_calendar")}
        </h2>
        <button
          type="button"
          onClick={() => {
            setEditingEvent(null);
            setShowModal(true);
          }}
          className="bg-indigo-600 text-white px-4 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer"
        >
          <Plus className="w-4 h-4" /> {t("school_life.new_event")}
        </button>
      </div>

      <div className="flex gap-3 mb-6 shrink-0">
        <div className="relative flex-1">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            aria-label={t("school_life.search_events")}
            placeholder={t("school_life.search_events")}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          aria-label={t("school_life.event_type_label")}
          value={filterType}
          onChange={(e) => {
            if (isEventFilterType(e.target.value)) {
              setFilterType(e.target.value);
            }
          }}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
        >
          <option value="all">{t("school_life.all_types")}</option>
          {adminEventTypes.map((et) => (
            <option key={et} value={et} className="capitalize">
              {t(`school_life.event_type_${et}`)}
            </option>
          ))}
        </select>
        {isFetching && !isLoading && (
          <Loader2 className="w-5 h-5 text-indigo-500 animate-spin shrink-0 mt-2" />
        )}
      </div>

      {/* Calendar header */}
      <div className="flex items-center justify-between mb-4 shrink-0">
        <button
          type="button"
          onClick={() => {
            if (viewMonth === 0) {
              setViewMonth(11);
              setViewYear((y) => y - 1);
            } else setViewMonth((m) => m - 1);
          }}
          className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer text-sm font-medium"
        >
          &lt; {t("common.prev")}
        </button>
        <h3 className="text-lg font-bold text-gray-900">
          {monthNames[viewMonth]} {viewYear}
        </h3>
        <button
          type="button"
          onClick={() => {
            if (viewMonth === 11) {
              setViewMonth(0);
              setViewYear((y) => y + 1);
            } else setViewMonth((m) => m + 1);
          }}
          className="p-2 hover:bg-gray-100 rounded-lg cursor-pointer text-sm font-medium"
        >
          {t("common.next")} &gt;
        </button>
      </div>

      {/* Calendar grid */}
      <div className="flex-1 min-h-0 overflow-auto">
        <div className="grid grid-cols-7 border border-gray-200 rounded-2xl overflow-hidden shadow-[0_8px_30px_rgb(0,0,0,0.04)]">
          {[
            t("common.sun"),
            t("common.mon"),
            t("common.tue"),
            t("common.wed"),
            t("common.thu"),
            t("common.fri"),
            t("common.sat"),
          ].map((d) => (
            <div
              key={d}
              className="bg-gray-50 py-2 text-center text-xs font-semibold text-gray-500 border-b"
            >
              {d}
            </div>
          ))}
          {calendarCells.map(({ day, key }) => {
            const dateStr = day
              ? `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`
              : "";
            const dayEvents = dateStr ? eventsByDate[dateStr] || [] : [];
            const isToday = day && new Date().toISOString().split("T")[0] === dateStr;
            return (
              <div
                key={key}
                className={`min-h-20 border-b border-e border-gray-100 p-1.5 ${!day ? "bg-gray-50/50" : ""} ${isToday ? "bg-indigo-50/50" : ""}`}
              >
                {day && (
                  <>
                    <span
                      className={`inline-block w-6 h-6 text-center rounded-full text-xs leading-6 font-medium ${isToday ? "bg-indigo-600 text-white" : "text-gray-700"}`}
                    >
                      {day}
                    </span>
                    <div className="space-y-0.5 mt-0.5">
                      {dayEvents.slice(0, 3).map((ev) => (
                        <div key={ev.id} className="group relative">
                          <button
                            type="button"
                            aria-label={`${t("common.edit")} ${ev.title}`}
                            className="w-full px-1.5 py-0.5 rounded text-start text-[10px] font-medium truncate cursor-pointer flex items-center gap-0.5"
                            style={{
                              backgroundColor: `${ev.color}20`,
                              color: ev.color,
                            }}
                            onClick={() => {
                              setEditingEvent(ev);
                              setShowModal(true);
                            }}
                          >
                            {ev.title}
                          </button>
                          <div className="hidden group-hover:flex absolute top-0 inset-e-0 gap-0.5 bg-white rounded shadow-sm border border-gray-100 p-0.5 z-10">
                            <button
                              type="button"
                              aria-label={`${t("common.edit")} ${ev.title}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingEvent(ev);
                                setShowModal(true);
                              }}
                              className="p-0.5 hover:bg-gray-100 rounded cursor-pointer"
                              title={t("common.edit")}
                            >
                              <Edit2 className="w-2.5 h-2.5 text-gray-500" />
                            </button>
                            <button
                              type="button"
                              aria-label={`${t("common.delete")} ${ev.title}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDelete(ev.id);
                              }}
                              className="p-0.5 hover:bg-red-50 rounded cursor-pointer"
                              title={t("common.delete")}
                            >
                              <Trash2 className="w-2.5 h-2.5 text-red-500" />
                            </button>
                          </div>
                        </div>
                      ))}
                      {dayEvents.length > 3 && (
                        <div className="text-[10px] text-gray-400 ps-1">
                          +{dayEvents.length - 3} {t("common.more")}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
        {filtered.length === 0 && (
          <div className="mt-4 rounded-xl border border-dashed border-gray-200 bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">
            {search
              ? t("school_life.no_events_match", {
                  defaultValue: "No events match your search.",
                })
              : t("school_life.no_events_for_month", {
                  defaultValue: "No events scheduled for this view.",
                })}
          </div>
        )}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-black/30 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={rhfHandleSubmit(onSubmit)}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg max-h-[90vh] overflow-auto"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {editingEvent ? t("school_life.edit_event") : t("school_life.new_event")}
              </h3>
              <button
                type="button"
                onClick={closeEventModal}
                disabled={saving}
                className="p-1 hover:bg-gray-100 rounded-lg cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                aria-label={t("common.close", { defaultValue: "Close" })}
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label
                  htmlFor="calendar-event-title"
                  className="block text-xs font-medium text-gray-600 mb-1"
                >
                  {t("school_life.event_title")} *
                </label>
                <input
                  id="calendar-event-title"
                  {...register("title")}
                  className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.title ? "border-red-500" : "border-gray-200"}`}
                />
                {errors.title && (
                  <p className="text-xs text-red-500 mt-1">{errors.title.message}</p>
                )}
              </div>
              <div>
                <label
                  htmlFor="calendar-event-description"
                  className="block text-xs font-medium text-gray-600 mb-1"
                >
                  {t("common.description")}
                </label>
                <textarea
                  id="calendar-event-description"
                  {...register("description")}
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="calendar-event-type"
                    className="block text-xs font-medium text-gray-600 mb-1"
                  >
                    {t("school_life.event_type_label")}
                  </label>
                  <select
                    id="calendar-event-type"
                    {...register("event_type")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    {adminEventTypes.map((et) => (
                      <option key={et} value={et}>
                        {t(`school_life.event_type_${et}`)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="calendar-event-audience"
                    className="block text-xs font-medium text-gray-600 mb-1"
                  >
                    {t("school_life.audience")}
                  </label>
                  <select
                    id="calendar-event-audience"
                    {...register("target_audience")}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer"
                  >
                    {adminEventTargetAudiences.map((audience) => (
                      <option key={audience} value={audience}>
                        {audience === "all"
                          ? t("common.all")
                          : t(`school_life.audience_${audience}`)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="calendar-event-start-date"
                    className="block text-xs font-medium text-gray-600 mb-1"
                  >
                    {t("school_life.start_date")} *
                  </label>
                  <input
                    id="calendar-event-start-date"
                    {...register("start_date")}
                    type="date"
                    className={`w-full px-3 py-2 border rounded-xl text-sm ${errors.start_date ? "border-red-500" : "border-gray-200"}`}
                  />
                  {errors.start_date && (
                    <p className="text-xs text-red-500 mt-1">{errors.start_date.message}</p>
                  )}
                </div>
                <div>
                  <label
                    htmlFor="calendar-event-start-time"
                    className="text-xs font-medium text-gray-600 mb-1 flex items-center gap-1"
                  >
                    <Clock className="w-3 h-3" /> {t("school_life.start_time")}
                  </label>
                  <input
                    id="calendar-event-start-time"
                    {...register("start_time")}
                    type="time"
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="calendar-event-end-date"
                    className="block text-xs font-medium text-gray-600 mb-1"
                  >
                    {t("school_life.end_date")}
                  </label>
                  <input
                    id="calendar-event-end-date"
                    {...register("end_date")}
                    type="date"
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
                <div>
                  <label
                    htmlFor="calendar-event-end-time"
                    className="block text-xs font-medium text-gray-600 mb-1"
                  >
                    {t("school_life.end_time")}
                  </label>
                  <input
                    id="calendar-event-end-time"
                    {...register("end_time")}
                    type="time"
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                  />
                </div>
              </div>
              <div>
                <label
                  htmlFor="calendar-event-location"
                  className="text-xs font-medium text-gray-600 mb-1 flex items-center gap-1"
                >
                  <MapPin className="w-3 h-3" /> {t("school_life.location")}
                </label>
                <input
                  id="calendar-event-location"
                  {...register("location")}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="calendar-event-organizer"
                  className="block text-xs font-medium text-gray-600 mb-1"
                >
                  {t("school_life.organizer", {
                    defaultValue: "Organizer",
                  })}
                </label>
                {isUsersError ? (
                  <div className="rounded-xl border border-red-100 bg-red-50 px-3 py-2 text-xs text-red-700">
                    <div>
                      {t("school_life.organizers_load_error", {
                        defaultValue: "Failed to load organizer options.",
                      })}
                    </div>
                    <button
                      type="button"
                      onClick={retryOrganizers}
                      className="mt-2 font-medium text-red-700 underline underline-offset-2"
                    >
                      {t("common.retry")}
                    </button>
                  </div>
                ) : (
                  <select
                    id="calendar-event-organizer"
                    {...register("organizer_id")}
                    disabled={isUsersLoading}
                    className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm cursor-pointer disabled:cursor-not-allowed disabled:bg-gray-50 disabled:text-gray-400"
                  >
                    <option value="">
                      {isUsersLoading
                        ? t("school_life.loading_organizers", {
                            defaultValue: "Loading organizers...",
                          })
                        : t("school_life.no_organizer", {
                            defaultValue: "No organizer",
                          })}
                    </option>
                    {organizerOptions.map((user) => (
                      <option key={user.id} value={user.id}>
                        {formatOrganizerOption(user)}
                      </option>
                    ))}
                  </select>
                )}
                {errors.organizer_id && (
                  <p className="text-xs text-red-500 mt-1">{errors.organizer_id.message}</p>
                )}
              </div>
              <div className="flex items-center gap-4">
                <div>
                  <div className="block text-xs font-medium text-gray-600 mb-1">
                    {t("school_life.color")}
                  </div>
                  <div className="flex gap-1.5">
                    {COLORS.map((c) => (
                      <label key={c}>
                        <input
                          type="radio"
                          {...register("color")}
                          value={c}
                          className="sr-only peer"
                        />
                        <div
                          className="w-6 h-6 rounded-full cursor-pointer border-2 border-transparent peer-checked:border-gray-900 peer-checked:scale-110 transition-transform"
                          style={{ backgroundColor: c }}
                        />
                      </label>
                    ))}
                  </div>
                </div>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" {...register("is_holiday")} className="rounded" />
                  <span className="text-xs font-medium text-gray-600">
                    {t("school_life.holiday")}
                  </span>
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              {editingEvent && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => {
                    handleDelete(editingEvent.id);
                    setShowModal(false);
                    setEditingEvent(null);
                  }}
                  className="px-4 py-2 text-sm font-medium text-red-600 hover:bg-red-50 rounded-xl cursor-pointer me-auto disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {t("common.delete")}
                </button>
              )}
              <button
                type="button"
                onClick={closeEventModal}
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 rounded-xl cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 flex items-center gap-2"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingEvent ? t("common.update") : t("common.create")}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={t("school_life.delete_event_title")}
        message={t("school_life.delete_event_message")}
        loading={deleteEvent.isPending}
        onConfirm={confirmEventDelete}
        onCancel={() => {
          if (!deleteEvent.isPending) setDeleteTarget(null);
        }}
      />
    </motion.div>
  );
}
