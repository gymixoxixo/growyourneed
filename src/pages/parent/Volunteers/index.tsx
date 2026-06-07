import {
  Calendar,
  CheckCircle2,
  Clock,
  Heart,
  Loader2,
  MapPin,
  UserCheck,
  Users,
  X,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { ComponentType, FormEvent, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { useLocation } from "react-router-dom";
import ConfirmModal from "../../../components/ConfirmModal";
import {
  useCancelVolunteerSignup,
  useMyVolunteerSignups,
  useSignUpVolunteer,
  useVolunteerOpportunities,
  type ParentVolunteerOpportunity,
  type ParentVolunteerSignup,
  type ParentVolunteerSignupStatus,
} from "../../../hooks/parent";
import { parentVolunteerSignupNotesMaxLength } from "../../../../shared/parent-volunteers";
import ParentDataErrorState from "../components/ParentDataErrorState";

interface SignupDialogProps {
  opportunity: ParentVolunteerOpportunity;
  onClose: () => void;
}

function formatDate(value: string | null, language: string) {
  if (!value) {
    return null;
  }

  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat(language, {
    dateStyle: "medium",
  }).format(date);
}

function formatTimeRange(
  startTime: string | null,
  endTime: string | null,
  fallback: string,
) {
  if (!startTime && !endTime) {
    return null;
  }

  if (startTime && endTime) {
    return `${startTime} - ${endTime}`;
  }

  return startTime ?? endTime ?? fallback;
}

function spotsLeft(opportunity: Pick<ParentVolunteerOpportunity, "max_volunteers" | "signed_up">) {
  return Math.max(0, opportunity.max_volunteers - opportunity.signed_up);
}

function isActiveSignup(opportunity: ParentVolunteerOpportunity) {
  return (
    opportunity.my_signup_id !== null &&
    opportunity.my_signup_status !== null &&
    opportunity.my_signup_status !== "cancelled"
  );
}

function statusLabel(
  status: ParentVolunteerSignupStatus,
  t: ReturnType<typeof useTranslation>["t"],
) {
  const labels: Record<ParentVolunteerSignupStatus, string> = {
    confirmed: t("parent.volunteers.status.confirmed", "Confirmed"),
    waitlisted: t("parent.volunteers.status.waitlisted", "Waitlisted"),
    cancelled: t("parent.volunteers.status.cancelled", "Cancelled"),
  };

  return labels[status];
}

function statusClass(status: ParentVolunteerSignupStatus) {
  const classes: Record<ParentVolunteerSignupStatus, string> = {
    confirmed: "bg-emerald-100 text-emerald-700",
    waitlisted: "bg-amber-100 text-amber-700",
    cancelled: "bg-gray-100 text-gray-500",
  };

  return classes[status];
}

function SignupStatusIcon({ status }: { status: ParentVolunteerSignupStatus }) {
  if (status === "confirmed") {
    return <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />;
  }

  if (status === "waitlisted") {
    return <Clock className="w-5 h-5 text-amber-400 shrink-0" />;
  }

  return <XCircle className="w-5 h-5 text-gray-300 shrink-0" />;
}

function SignupDialog({ opportunity, onClose }: SignupDialogProps) {
  const { t, i18n } = useTranslation();
  const signUpVolunteer = useSignUpVolunteer();
  const [notes, setNotes] = useState("");
  const availableSpots = spotsLeft(opportunity);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    signUpVolunteer.mutate(
      {
        opportunity_id: opportunity.id,
        notes: notes.trim() || undefined,
      },
      {
        onSuccess: (signup) => {
          toast.success(
            signup.status === "waitlisted"
              ? t("parent.volunteers.waitlist_success", "Added to waitlist.")
              : t("parent.volunteers.signup_success", "Signed up successfully."),
          );
          onClose();
        },
        onError: (error) => {
          toast.error(
            error.message ||
              t(
                "parent.volunteers.signup_error",
                "Volunteer sign-up could not be submitted.",
              ),
          );
        },
      },
    );
  }

  return (
    <div
      className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4"
      role="presentation"
      onClick={() => {
        if (!signUpVolunteer.isPending) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="parent-volunteer-signup-title"
        className="bg-white rounded-2xl shadow-xl max-w-md w-full p-5 space-y-4"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2
              id="parent-volunteer-signup-title"
              className="font-black text-gray-900 text-lg"
            >
              {opportunity.title}
            </h2>
            <p className="mt-1 text-xs font-semibold text-gray-500">
              {formatDate(opportunity.event_date, i18n.language)}
              {opportunity.location ? ` | ${opportunity.location}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={signUpVolunteer.isPending}
            aria-label={t("common.close", "Close")}
            className="rounded-xl p-2 text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-60"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="rounded-xl bg-pink-50 px-3 py-2 text-sm font-semibold text-pink-700">
          {availableSpots > 0
            ? t("parent.volunteers.signup_spots_left", {
                defaultValue: "{{count}} spot left",
                defaultValue_plural: "{{count}} spots left",
                count: availableSpots,
              })
            : t(
                "parent.volunteers.signup_waitlist_notice",
                "This opportunity is full. You can join the waitlist.",
              )}
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="space-y-1">
            <label
              htmlFor="parent-volunteer-notes"
              className="text-sm font-semibold text-gray-700"
            >
              {t("parent.volunteers.notes_label", "Notes")}
              <span className="text-gray-400 font-normal">
                {" "}
                {t("common.optional", "(optional)")}
              </span>
            </label>
            <textarea
              id="parent-volunteer-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              rows={3}
              maxLength={parentVolunteerSignupNotesMaxLength}
              placeholder={t(
                "parent.volunteers.notes_placeholder",
                "Share availability or helpful context",
              )}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-pink-300"
            />
            <p className="text-end text-[11px] font-semibold text-gray-400">
              {t("parent.volunteers.notes_count", {
                defaultValue: "{{count}}/{{max}} characters",
                count: notes.length,
                max: parentVolunteerSignupNotesMaxLength,
              })}
            </p>
          </div>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={signUpVolunteer.isPending}
              className="flex-1 inline-flex items-center justify-center gap-2 bg-emerald-500 text-white text-sm font-semibold rounded-xl py-2.5 hover:bg-emerald-600 transition disabled:opacity-60 cursor-pointer"
            >
              {signUpVolunteer.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Heart className="h-4 w-4" />
              )}
              {signUpVolunteer.isPending
                ? t("parent.volunteers.signing_up", "Submitting")
                : availableSpots > 0
                  ? t("parent.volunteers.signup_action", "Sign up")
                  : t("parent.volunteers.waitlist_action", "Join waitlist")}
            </button>
            <button
              type="button"
              onClick={onClose}
              disabled={signUpVolunteer.isPending}
              className="px-4 py-2 text-sm text-gray-500 border border-gray-200 rounded-xl hover:bg-gray-50 transition disabled:opacity-60"
            >
              {t("common.cancel", "Cancel")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function OpportunityCard({
  opportunity,
  onSignUp,
  onCancel,
  cancelPending,
}: {
  opportunity: ParentVolunteerOpportunity;
  onSignUp: (opportunity: ParentVolunteerOpportunity) => void;
  onCancel: (signupId: string, title: string) => void;
  cancelPending: boolean;
}) {
  const { t, i18n } = useTranslation();
  const availableSpots = spotsLeft(opportunity);
  const alreadySigned = isActiveSignup(opportunity);
  const activeSignupId = alreadySigned ? opportunity.my_signup_id : null;
  const timeRange = formatTimeRange(
    opportunity.start_time,
    opportunity.end_time,
    t("common.not_recorded", "Not recorded"),
  );

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md transition-all">
      <div className="h-1 bg-pink-400" />
      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 flex-1 min-w-0">
            <p className="font-semibold text-gray-800 text-sm">
              {opportunity.title}
            </p>
            {opportunity.description ? (
              <p className="text-xs text-gray-500 line-clamp-2">
                {opportunity.description}
              </p>
            ) : null}
            <div className="flex flex-wrap gap-2 text-xs text-gray-400">
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {formatDate(opportunity.event_date, i18n.language)}
              </span>
              {timeRange ? (
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {timeRange}
                </span>
              ) : null}
              {opportunity.location ? (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3" />
                  {opportunity.location}
                </span>
              ) : null}
              <span className="flex items-center gap-1">
                <Users className="w-3 h-3" />
                {availableSpots > 0
                  ? t("parent.volunteers.spots_left", {
                      defaultValue: "{{count}} spot left",
                      defaultValue_plural: "{{count}} spots left",
                      count: availableSpots,
                    })
                  : t("parent.volunteers.full", "Full")}
              </span>
            </div>
          </div>

          <div className="shrink-0">
            {activeSignupId ? (
              <button
                type="button"
                onClick={() => onCancel(activeSignupId, opportunity.title)}
                disabled={cancelPending}
                className="flex items-center gap-1 bg-red-50 text-red-500 text-xs font-semibold px-3 py-1.5 rounded-xl hover:bg-red-100 transition disabled:opacity-60"
              >
                {cancelPending ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <XCircle className="w-3 h-3" />
                )}
                {t("parent.volunteers.cancel_action", "Cancel")}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onSignUp(opportunity)}
                className="flex items-center gap-1 bg-emerald-500 text-white text-xs font-semibold px-3 py-1.5 rounded-xl hover:bg-emerald-600 transition cursor-pointer"
              >
                <Heart className="w-3 h-3" />
                {availableSpots > 0
                  ? t("parent.volunteers.signup_action", "Sign up")
                  : t("parent.volunteers.waitlist_action", "Join waitlist")}
              </button>
            )}
          </div>
        </div>

        {alreadySigned && opportunity.my_signup_status ? (
          <div
            className={`text-xs font-semibold px-2 py-0.5 rounded-full w-fit ${statusClass(opportunity.my_signup_status)}`}
          >
            {statusLabel(opportunity.my_signup_status, t)}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Opportunities() {
  const { t } = useTranslation();
  const opportunitiesQuery = useVolunteerOpportunities();
  const cancelVolunteerSignup = useCancelVolunteerSignup();
  const [signupTarget, setSignupTarget] =
    useState<ParentVolunteerOpportunity | null>(null);
  const [cancelTarget, setCancelTarget] = useState<{
    signupId: string;
    title: string;
  } | null>(null);

  const opportunities = opportunitiesQuery.data ?? [];

  function confirmCancel() {
    if (!cancelTarget) {
      return;
    }

    cancelVolunteerSignup.mutate(cancelTarget.signupId, {
      onSuccess: () => {
        toast.success(
          t("parent.volunteers.cancel_success", "Sign-up cancelled."),
        );
        setCancelTarget(null);
      },
      onError: (error) => {
        toast.error(
          error.message ||
            t(
              "parent.volunteers.cancel_error",
              "Volunteer sign-up could not be cancelled.",
            ),
        );
      },
    });
  }

  if (opportunitiesQuery.isError) {
    return (
      <ParentDataErrorState
        title={t(
          "parent.volunteers.opportunities_error_title",
          "Volunteer opportunities could not be loaded",
        )}
        description={t(
          "parent.volunteers.opportunities_error_description",
          "Try again to reload upcoming volunteer activities.",
        )}
        retryLabel={t("common.retry", "Retry")}
        isFetching={opportunitiesQuery.isFetching}
        onRetry={() => void opportunitiesQuery.refetch()}
        tone="rose"
      />
    );
  }

  if (opportunitiesQuery.isLoading) {
    return (
      <div className="p-4 space-y-3">
        {[1, 2, 3].map((item) => (
          <div
            key={item}
            className="h-28 bg-gray-100 rounded-2xl animate-pulse"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="bg-linear-to-br from-pink-600 to-rose-800 rounded-2xl p-5 text-white relative overflow-hidden">
          <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-10 pointer-events-none">
            <Heart className="w-36 h-36 absolute -inset-e-4 -top-4" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <Heart className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">
                {t(
                  "parent.volunteers.opportunities_title",
                  "Volunteer Opportunities",
                )}
              </h1>
              <p className="text-pink-200 text-xs">
                {t("parent.volunteers.opportunity_count", {
                  defaultValue: "{{count}} opportunity available",
                  defaultValue_plural: "{{count}} opportunities available",
                  count: opportunities.length,
                })}
              </p>
            </div>
          </div>
        </div>

        {opportunities.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-pink-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-pink-100 flex items-center justify-center">
              <Heart className="w-7 h-7 text-pink-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              {t(
                "parent.volunteers.empty_opportunities_title",
                "No upcoming volunteer opportunities",
              )}
            </p>
            <p className="text-xs text-gray-400">
              {t(
                "parent.volunteers.empty_opportunities_description",
                "Check back later for new events.",
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {opportunities.map((opportunity) => (
              <OpportunityCard
                key={opportunity.id}
                opportunity={opportunity}
                onSignUp={setSignupTarget}
                onCancel={(signupId, title) =>
                  setCancelTarget({ signupId, title })
                }
                cancelPending={
                  cancelVolunteerSignup.isPending &&
                  cancelVolunteerSignup.variables ===
                    opportunity.my_signup_id
                }
              />
            ))}
          </div>
        )}
      </div>

      {signupTarget ? (
        <SignupDialog
          opportunity={signupTarget}
          onClose={() => setSignupTarget(null)}
        />
      ) : null}

      <ConfirmModal
        isOpen={cancelTarget !== null}
        title={t(
          "parent.volunteers.cancel_confirm_title",
          "Cancel volunteer sign-up?",
        )}
        message={
          cancelTarget
            ? t("parent.volunteers.cancel_confirm_message", {
                defaultValue:
                  "This will cancel your sign-up for {{title}}.",
                title: cancelTarget.title,
              })
            : ""
        }
        confirmLabel={t(
          "parent.volunteers.cancel_confirm_action",
          "Cancel sign-up",
        )}
        cancelLabel={t("common.keep", "Keep")}
        closeLabel={t("common.close", "Close")}
        variant="danger"
        loading={cancelVolunteerSignup.isPending}
        onConfirm={confirmCancel}
        onClose={() => {
          if (!cancelVolunteerSignup.isPending) {
            setCancelTarget(null);
          }
        }}
      />
    </div>
  );
}

function MySignups() {
  const { t, i18n } = useTranslation();
  const signupsQuery = useMyVolunteerSignups();
  const cancelVolunteerSignup = useCancelVolunteerSignup();
  const [cancelTarget, setCancelTarget] =
    useState<ParentVolunteerSignup | null>(null);
  const signups = signupsQuery.data ?? [];
  const signupCountLabel = useMemo(
    () =>
      t("parent.volunteers.signup_count", {
        defaultValue: "{{count}} sign-up",
        defaultValue_plural: "{{count}} sign-ups",
        count: signups.length,
      }),
    [signups.length, t],
  );

  function confirmCancel() {
    if (!cancelTarget) {
      return;
    }

    cancelVolunteerSignup.mutate(cancelTarget.id, {
      onSuccess: () => {
        toast.success(
          t("parent.volunteers.cancel_success", "Sign-up cancelled."),
        );
        setCancelTarget(null);
      },
      onError: (error) => {
        toast.error(
          error.message ||
            t(
              "parent.volunteers.cancel_error",
              "Volunteer sign-up could not be cancelled.",
            ),
        );
      },
    });
  }

  if (signupsQuery.isError) {
    return (
      <ParentDataErrorState
        title={t(
          "parent.volunteers.signups_error_title",
          "Volunteer sign-ups could not be loaded",
        )}
        description={t(
          "parent.volunteers.signups_error_description",
          "Try again to reload your volunteer activity registrations.",
        )}
        retryLabel={t("common.retry", "Retry")}
        isFetching={signupsQuery.isFetching}
        onRetry={() => void signupsQuery.refetch()}
        tone="rose"
      />
    );
  }

  if (signupsQuery.isLoading) {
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
              {t("parent.volunteers.my_signups_title", "My Sign-ups")}
            </h1>
            <p className="text-xs text-gray-400">{signupCountLabel}</p>
          </div>
        </div>

        {signups.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-emerald-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 flex items-center justify-center">
              <Clock className="w-7 h-7 text-emerald-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              {t(
                "parent.volunteers.empty_signups_title",
                "You have not signed up for activities yet",
              )}
            </p>
            <p className="text-xs text-gray-400">
              {t(
                "parent.volunteers.empty_signups_description",
                "Browse opportunities to get started.",
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {signups.map((signup) => (
              <div
                key={signup.id}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-3"
              >
                <SignupStatusIcon status={signup.status} />
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-800 text-sm truncate">
                    {signup.opportunity_title ??
                      t("parent.volunteers.activity_fallback", "Activity")}
                  </p>
                  {signup.opportunity_date ? (
                    <p className="text-xs text-gray-500">
                      {formatDate(signup.opportunity_date, i18n.language)}
                    </p>
                  ) : null}
                  {signup.notes ? (
                    <p className="text-xs text-gray-400 break-words">
                      {signup.notes}
                    </p>
                  ) : null}
                </div>
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${statusClass(signup.status)}`}
                >
                  {statusLabel(signup.status, t)}
                </span>
                {signup.status !== "cancelled" ? (
                  <button
                    type="button"
                    onClick={() => setCancelTarget(signup)}
                    disabled={
                      cancelVolunteerSignup.isPending &&
                      cancelVolunteerSignup.variables === signup.id
                    }
                    className="rounded-xl p-2 text-red-400 hover:bg-red-50 disabled:opacity-60"
                    aria-label={t(
                      "parent.volunteers.cancel_action",
                      "Cancel",
                    )}
                    title={t("parent.volunteers.cancel_action", "Cancel")}
                  >
                    {cancelVolunteerSignup.isPending &&
                    cancelVolunteerSignup.variables === signup.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <XCircle className="h-4 w-4" />
                    )}
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={cancelTarget !== null}
        title={t(
          "parent.volunteers.cancel_confirm_title",
          "Cancel volunteer sign-up?",
        )}
        message={
          cancelTarget
            ? t("parent.volunteers.cancel_confirm_message", {
                defaultValue:
                  "This will cancel your sign-up for {{title}}.",
                title:
                  cancelTarget.opportunity_title ??
                  t("parent.volunteers.activity_fallback", "Activity"),
              })
            : ""
        }
        confirmLabel={t(
          "parent.volunteers.cancel_confirm_action",
          "Cancel sign-up",
        )}
        cancelLabel={t("common.keep", "Keep")}
        closeLabel={t("common.close", "Close")}
        variant="danger"
        loading={cancelVolunteerSignup.isPending}
        onConfirm={confirmCancel}
        onClose={() => {
          if (!cancelVolunteerSignup.isPending) {
            setCancelTarget(null);
          }
        }}
      />
    </div>
  );
}

export const parentVolunteerViewKeys = [
  "opportunities",
  "my-signups",
] as const;

type ParentVolunteerViewKey = (typeof parentVolunteerViewKeys)[number];

const parentVolunteerViewKeySet: ReadonlySet<string> = new Set(
  parentVolunteerViewKeys,
);

function isParentVolunteerViewKey(
  value: string,
): value is ParentVolunteerViewKey {
  return parentVolunteerViewKeySet.has(value);
}

const componentMap: Record<ParentVolunteerViewKey, ComponentType> = {
  opportunities: Opportunities,
  "my-signups": MySignups,
};

export default function ParentVolunteers() {
  const location = useLocation();
  const slug = location.pathname.split("/").pop() ?? "opportunities";
  const ActiveComponent = isParentVolunteerViewKey(slug)
    ? componentMap[slug]
    : Opportunities;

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
