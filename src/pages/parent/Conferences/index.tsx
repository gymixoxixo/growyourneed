import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  RefreshCw,
  Trash2,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { ComponentType, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import ConfirmModal from "../../../components/ConfirmModal";
import {
  useBookConference,
  useCancelConference,
  useConferenceSlots,
  useMyConferenceBookings,
  useParentChildren,
  type ParentConferenceBooking,
  type ParentConferenceBookingStatus,
  type ParentConferenceSlot,
} from "../../../hooks/parent";
import { parentConferenceNotesMaxLength } from "../../../../shared/parent-conferences";
import ParentDataErrorState from "../components/ParentDataErrorState";

function formatTime(value: string | null) {
  if (!value) {
    return "--";
  }

  const [hours, minutes = "00"] = value.split(":");
  const parsedHour = Number.parseInt(hours, 10);
  if (Number.isNaN(parsedHour)) {
    return value;
  }

  const period = parsedHour >= 12 ? "PM" : "AM";
  return `${parsedHour % 12 || 12}:${minutes} ${period}`;
}

function formatSlotDate(value: string | null, language: string) {
  if (!value) {
    return "--";
  }

  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
  }).format(date);
}

function bookingStatusLabel(
  status: ParentConferenceBookingStatus,
  t: ReturnType<typeof useTranslation>["t"],
) {
  const labels: Record<ParentConferenceBookingStatus, string> = {
    booked: t("parent.conferences.status.booked", "Booked"),
    cancelled: t("parent.conferences.status.cancelled", "Cancelled"),
    completed: t("parent.conferences.status.completed", "Completed"),
  };

  return labels[status];
}

function bookingStatusClass(status: ParentConferenceBookingStatus) {
  const classes: Record<ParentConferenceBookingStatus, string> = {
    booked: "bg-emerald-100 text-emerald-700",
    cancelled: "bg-gray-100 text-gray-500",
    completed: "bg-blue-100 text-blue-700",
  };

  return classes[status];
}

function ConferenceHero({
  availableCount,
}: {
  availableCount: number;
}) {
  const { t } = useTranslation();

  return (
    <div className="bg-linear-to-br from-cyan-600 to-teal-800 rounded-2xl p-5 text-white relative overflow-hidden">
      <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-10 pointer-events-none">
        <Calendar className="w-36 h-36 absolute -inset-e-4 -top-4" />
      </div>
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
          <Calendar className="w-5 h-5 text-white" />
        </div>
        <div>
          <h1 className="text-lg font-black">
            {t("parent.conferences.book_title", "Book a Conference Slot")}
          </h1>
          <p className="text-cyan-200 text-xs">
            {t("parent.conferences.available_count", {
              defaultValue: "{{count}} slot available",
              defaultValue_plural: "{{count}} slots available",
              count: availableCount,
            })}
          </p>
        </div>
      </div>
    </div>
  );
}

function SlotCard({
  slot,
  children,
  childrenError,
  childrenFetching,
  onRetryChildren,
}: {
  slot: ParentConferenceSlot;
  children: Array<{ id: string; name: string }>;
  childrenError: boolean;
  childrenFetching: boolean;
  onRetryChildren: () => void;
}) {
  const { t, i18n } = useTranslation();
  const bookConference = useBookConference();
  const [studentId, setStudentId] = useState("");
  const [notes, setNotes] = useState("");
  const [open, setOpen] = useState(false);

  function handleBook() {
    bookConference.mutate(
      {
        slot_id: slot.id,
        student_id: studentId || undefined,
        notes: notes.trim() || undefined,
      },
      {
        onSuccess: () => {
          toast.success(
            t("parent.conferences.book_success", "Conference slot booked."),
          );
          setStudentId("");
          setNotes("");
          setOpen(false);
        },
        onError: (error) => {
          toast.error(
            error.message ||
              t(
                "parent.conferences.book_error",
                "Conference slot could not be booked.",
              ),
          );
        },
      },
    );
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md transition-all">
      <div className="h-1 bg-cyan-400" />
      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <p className="font-semibold text-gray-800 text-sm">
              {slot.teacher_name ??
                t("parent.conferences.teacher_fallback", "Teacher")}
            </p>
            <p className="text-xs text-gray-500">
              {formatSlotDate(slot.slot_date, i18n.language)} {" | "}
              {formatTime(slot.start_time)} - {formatTime(slot.end_time)}
            </p>
            <p className="text-xs text-gray-400">
              {t("parent.conferences.duration", {
                defaultValue: "{{count}} min session",
                count: slot.duration_minutes,
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOpen((current) => !current)}
            className="shrink-0 flex items-center gap-1 bg-emerald-500 text-white text-xs font-semibold px-3 py-1.5 rounded-xl hover:bg-emerald-600 transition cursor-pointer"
          >
            <Calendar className="w-3 h-3" />
            {open
              ? t("parent.conferences.close_booking", "Close")
              : t("parent.conferences.book_action", "Book")}
          </button>
        </div>

        {open ? (
          <div className="space-y-2 border-t border-gray-100 pt-3">
            {childrenError ? (
              <div className="rounded-xl border border-amber-100 bg-amber-50 px-3 py-2 text-xs text-amber-700">
                <div className="flex items-center gap-2 font-semibold">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  {t(
                    "parent.conferences.children_error_inline",
                    "Children could not be loaded.",
                  )}
                </div>
                <button
                  type="button"
                  onClick={onRetryChildren}
                  disabled={childrenFetching}
                  className="mt-2 inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 font-semibold text-amber-700 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${childrenFetching ? "animate-spin" : ""}`}
                  />
                  {t("common.retry", "Retry")}
                </button>
              </div>
            ) : null}

            {!childrenError && children.length > 0 ? (
              <select
                value={studentId}
                onChange={(event) => setStudentId(event.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              >
                <option value="">
                  {t(
                    "parent.conferences.child_optional",
                    "Select child (optional)",
                  )}
                </option>
                {children.map((child) => (
                  <option key={child.id} value={child.id}>
                    {child.name}
                  </option>
                ))}
              </select>
            ) : null}

            <div className="space-y-1">
              <input
                type="text"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder={t(
                  "parent.conferences.notes_placeholder",
                  "Notes (optional)",
                )}
                maxLength={parentConferenceNotesMaxLength}
                className="w-full border border-gray-200 rounded-xl px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              />
              <p className="text-end text-[11px] font-semibold text-gray-400">
                {t("parent.conferences.notes_count", {
                  defaultValue: "{{count}}/{{max}} characters",
                  count: notes.length,
                  max: parentConferenceNotesMaxLength,
                })}
              </p>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={handleBook}
                disabled={bookConference.isPending}
                className="flex-1 inline-flex items-center justify-center gap-2 bg-emerald-500 text-white text-sm font-semibold rounded-xl py-2 hover:bg-emerald-600 transition disabled:opacity-60 cursor-pointer"
              >
                {bookConference.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : null}
                {bookConference.isPending
                  ? t("parent.conferences.booking", "Booking")
                  : t(
                      "parent.conferences.confirm_booking",
                      "Confirm booking",
                    )}
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                disabled={bookConference.isPending}
                className="px-4 py-2 text-sm text-gray-500 hover:text-gray-800 rounded-xl border border-gray-200 hover:bg-gray-50 transition disabled:opacity-60"
              >
                {t("common.cancel", "Cancel")}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function AvailableSlots() {
  const { t } = useTranslation();
  const slotsQuery = useConferenceSlots();
  const childrenQuery = useParentChildren();
  const slots = slotsQuery.data ?? [];
  const children = childrenQuery.data ?? [];

  if (slotsQuery.isError) {
    return (
      <ParentDataErrorState
        title={t(
          "parent.conferences.slots_error_title",
          "Conference slots could not be loaded",
        )}
        description={t(
          "parent.conferences.slots_error_description",
          "Try again to reload available parent-teacher conference times.",
        )}
        retryLabel={t("common.retry", "Retry")}
        isFetching={slotsQuery.isFetching}
        onRetry={() => void slotsQuery.refetch()}
        tone="sky"
      />
    );
  }

  if (slotsQuery.isLoading) {
    return (
      <div className="p-4 space-y-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-24 bg-gray-100 rounded-2xl animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-2xl mx-auto space-y-4">
        <ConferenceHero availableCount={slots.length} />

        {slots.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-cyan-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-cyan-100 flex items-center justify-center">
              <Users className="w-7 h-7 text-cyan-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              {t(
                "parent.conferences.no_slots_title",
                "No available slots at this time",
              )}
            </p>
            <p className="text-xs text-gray-400">
              {t(
                "parent.conferences.no_slots_description",
                "Check back later for openings.",
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {slots.map((slot) => (
              <SlotCard
                key={slot.id}
                slot={slot}
                children={children}
                childrenError={childrenQuery.isError}
                childrenFetching={childrenQuery.isFetching}
                onRetryChildren={() => void childrenQuery.refetch()}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function BookingStatusIcon({ status }: { status: ParentConferenceBookingStatus }) {
  if (status === "completed") {
    return <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />;
  }

  if (status === "cancelled") {
    return <XCircle className="w-5 h-5 text-gray-400 shrink-0" />;
  }

  return null;
}

function MyBookings() {
  const { t, i18n } = useTranslation();
  const bookingsQuery = useMyConferenceBookings();
  const cancelConference = useCancelConference();
  const [cancelTarget, setCancelTarget] =
    useState<ParentConferenceBooking | null>(null);

  const bookings = bookingsQuery.data ?? [];
  const bookingCountLabel = useMemo(
    () =>
      t("parent.conferences.booking_count", {
        defaultValue: "{{count}} conference booked",
        defaultValue_plural: "{{count}} conferences booked",
        count: bookings.length,
      }),
    [bookings.length, t],
  );

  function confirmCancel() {
    if (!cancelTarget) {
      return;
    }

    cancelConference.mutate(cancelTarget.id, {
      onSuccess: () => {
        toast.success(
          t("parent.conferences.cancel_success", "Booking cancelled."),
        );
        setCancelTarget(null);
      },
      onError: (error) => {
        toast.error(
          error.message ||
            t(
              "parent.conferences.cancel_error",
              "Booking could not be cancelled.",
            ),
        );
      },
    });
  }

  if (bookingsQuery.isError) {
    return (
      <ParentDataErrorState
        title={t(
          "parent.conferences.bookings_error_title",
          "Conference bookings could not be loaded",
        )}
        description={t(
          "parent.conferences.bookings_error_description",
          "Try again to reload your parent-teacher conference bookings.",
        )}
        retryLabel={t("common.retry", "Retry")}
        isFetching={bookingsQuery.isFetching}
        onRetry={() => void bookingsQuery.refetch()}
        tone="sky"
      />
    );
  }

  if (bookingsQuery.isLoading) {
    return (
      <div className="p-4 space-y-3">
        {[1, 2].map((item) => (
          <div
            key={item}
            className="h-20 bg-gray-100 rounded-2xl animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center shadow-sm">
            <UserCheck className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              {t("parent.conferences.my_bookings_title", "My bookings")}
            </h1>
            <p className="text-xs text-gray-400">{bookingCountLabel}</p>
          </div>
        </div>

        {bookings.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-emerald-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 flex items-center justify-center">
              <Clock className="w-7 h-7 text-emerald-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              {t(
                "parent.conferences.no_bookings_title",
                "No conference bookings yet",
              )}
            </p>
            <p className="text-xs text-gray-400">
              {t(
                "parent.conferences.no_bookings_description",
                "Book a slot to get started.",
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {bookings.map((booking) => (
              <div
                key={booking.id}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <p className="font-semibold text-gray-800 text-sm">
                    {booking.teacher_name ??
                      t("parent.conferences.teacher_fallback", "Teacher")}
                  </p>
                  <p className="text-xs text-gray-500">
                    {formatSlotDate(booking.slot_date, i18n.language)} {" | "}
                    {formatTime(booking.start_time)} -{" "}
                    {formatTime(booking.end_time)}
                  </p>
                  {booking.student_name ? (
                    <p className="text-xs text-gray-400">
                      {t("parent.conferences.for_student", {
                        defaultValue: "For: {{student}}",
                        student: booking.student_name,
                      })}
                    </p>
                  ) : null}
                  {booking.notes ? (
                    <p className="text-xs text-gray-400 break-words">
                      {booking.notes}
                    </p>
                  ) : null}
                  <span
                    className={`inline-block text-xs font-semibold px-2 py-0.5 rounded-full ${bookingStatusClass(booking.status)}`}
                  >
                    {bookingStatusLabel(booking.status, t)}
                  </span>
                </div>

                {booking.status === "booked" ? (
                  <button
                    type="button"
                    onClick={() => setCancelTarget(booking)}
                    disabled={
                      cancelConference.isPending &&
                      cancelConference.variables === booking.id
                    }
                    title={t(
                      "parent.conferences.cancel_booking",
                      "Cancel booking",
                    )}
                    aria-label={t(
                      "parent.conferences.cancel_booking",
                      "Cancel booking",
                    )}
                    className="p-2 rounded-xl text-red-400 hover:bg-red-50 transition disabled:opacity-40"
                  >
                    {cancelConference.isPending &&
                    cancelConference.variables === booking.id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </button>
                ) : (
                  <BookingStatusIcon status={booking.status} />
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={cancelTarget !== null}
        title={t(
          "parent.conferences.cancel_confirm_title",
          "Cancel conference booking?",
        )}
        message={
          cancelTarget
            ? t("parent.conferences.cancel_confirm_message", {
                defaultValue:
                  "This will cancel the booking with {{teacher}} on {{date}}.",
                teacher:
                  cancelTarget.teacher_name ??
                  t("parent.conferences.teacher_fallback", "Teacher"),
                date: formatSlotDate(cancelTarget.slot_date, i18n.language),
              })
            : ""
        }
        confirmLabel={t(
          "parent.conferences.cancel_confirm_action",
          "Cancel booking",
        )}
        cancelLabel={t("common.keep", "Keep")}
        closeLabel={t("common.close", "Close")}
        variant="danger"
        loading={cancelConference.isPending}
        onConfirm={confirmCancel}
        onClose={() => {
          if (!cancelConference.isPending) {
            setCancelTarget(null);
          }
        }}
      />
    </div>
  );
}

export const parentConferenceViewKeys = ["book", "my-bookings"] as const;

type ParentConferenceViewKey = (typeof parentConferenceViewKeys)[number];

const parentConferenceViewKeySet: ReadonlySet<string> = new Set(
  parentConferenceViewKeys,
);

function isParentConferenceViewKey(
  value: string,
): value is ParentConferenceViewKey {
  return parentConferenceViewKeySet.has(value);
}

const componentMap: Record<ParentConferenceViewKey, ComponentType> = {
  book: AvailableSlots,
  "my-bookings": MyBookings,
};

export default function ParentConferences() {
  const location = useLocation();
  const slug = location.pathname.split("/").pop() ?? "book";
  const ActiveComponent = isParentConferenceViewKey(slug)
    ? componentMap[slug]
    : AvailableSlots;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full"
    >
      <ActiveComponent />
    </motion.div>
  );
}
