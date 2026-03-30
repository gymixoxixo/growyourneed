import {
  Calendar,
  CheckCircle2,
  Clock,
  Heart,
  MapPin,
  UserCheck,
  Users,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { ComponentType } from "react";
import toast from "react-hot-toast";
import { useLocation } from "react-router-dom";
import {
  VolunteerOpportunity,
  useCancelVolunteerSignup,
  useMyVolunteerSignups,
  useSignUpVolunteer,
  useVolunteerOpportunities,
} from "../../../hooks/parent/useParentVolunteers";

// ── Opportunity Card ──────────────────────────────────────────────────────────

function OpportunityCard({ opp }: { opp: VolunteerOpportunity }) {
  const { mutate: signUp, isPending: signing } = useSignUpVolunteer();
  const { mutate: cancel, isPending: cancelling } = useCancelVolunteerSignup();

  const spotsLeft = opp.max_volunteers - opp.signed_up;
  const alreadySigned =
    opp.my_signup_id !== null && opp.my_signup_status !== "cancelled";

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden hover:shadow-md transition-all">
      <div className="h-1 bg-pink-400" />
      <div className="p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 flex-1 min-w-0">
            <p className="font-semibold text-gray-800 text-sm">{opp.title}</p>
            {opp.description && (
              <p className="text-xs text-gray-500 line-clamp-2">
                {opp.description}
              </p>
            )}
            <div className="flex flex-wrap gap-2 text-xs text-gray-400">
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3" /> {opp.event_date}
              </span>
              {opp.location && (
                <span className="flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {opp.location}
                </span>
              )}
              <span className="flex items-center gap-1">
                <Users className="w-3 h-3" />
                {spotsLeft > 0 ? `${spotsLeft} spots left` : "Full"}
              </span>
            </div>
          </div>
          <div className="shrink-0">
            {alreadySigned ? (
              <button
                onClick={() =>
                  cancel(opp.my_signup_id!, {
                    onSuccess: () => toast.success("Sign-up cancelled"),
                    onError: () => toast.error("Failed to cancel"),
                  })
                }
                disabled={cancelling}
                className="flex items-center gap-1 bg-red-50 text-red-500 text-xs font-semibold px-3 py-1.5 rounded-xl hover:bg-red-100 transition disabled:opacity-60"
              >
                <XCircle className="w-3 h-3" /> Cancel
              </button>
            ) : (
              <button
                onClick={() =>
                  signUp(
                    { opportunity_id: opp.id },
                    {
                      onSuccess: (res) =>
                        toast.success(
                          res.status === "waitlisted"
                            ? "Added to waitlist"
                            : "Signed up successfully!",
                        ),
                      onError: (e: Error) =>
                        toast.error(e.message || "Failed to sign up"),
                    },
                  )
                }
                disabled={signing}
                className="flex items-center gap-1 bg-emerald-500 text-white text-xs font-semibold px-3 py-1.5 rounded-xl hover:bg-emerald-600 transition disabled:opacity-60 cursor-pointer"
              >
                <Heart className="w-3 h-3" />
                {signing ? "…" : spotsLeft === 0 ? "Waitlist" : "Sign Up"}
              </button>
            )}
          </div>
        </div>
      </div>
      {alreadySigned && opp.my_signup_status && (
        <div
          className={`text-xs font-semibold px-2 py-0.5 rounded-full w-fit ${
            opp.my_signup_status === "confirmed"
              ? "bg-emerald-100 text-emerald-700"
              : "bg-amber-100 text-amber-700"
          }`}
        >
          {opp.my_signup_status === "waitlisted" ? "On Waitlist" : "Confirmed"}
        </div>
      )}
    </div>
  );
}

// ── Opportunities ─────────────────────────────────────────────────────────────

function Opportunities() {
  const { data: opps = [], isLoading } = useVolunteerOpportunities();

  if (isLoading) {
    return (
      <div className="p-4 space-y-3">
        {[1, 2, 3].map((i) => (
          <div key={i} className="h-28 bg-gray-100 rounded-2xl animate-pulse" />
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
              <h1 className="text-lg font-black">Volunteer Opportunities</h1>
              <p className="text-pink-200 text-xs">
                {opps.length} opportunit{opps.length !== 1 ? "ies" : "y"}{" "}
                available
              </p>
            </div>
          </div>
        </div>
        {opps.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-pink-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-pink-100 flex items-center justify-center">
              <Heart className="w-7 h-7 text-pink-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              No upcoming volunteer opportunities
            </p>
            <p className="text-xs text-gray-400">
              Check back later for new events
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {opps.map((o) => (
              <OpportunityCard key={o.id} opp={o} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── My Signups ────────────────────────────────────────────────────────────────

function MySignups() {
  const { data: signups = [], isLoading } = useMyVolunteerSignups();

  if (isLoading) {
    return (
      <div className="p-4 space-y-3">
        {[1, 2].map((i) => (
          <div key={i} className="h-20 bg-gray-100 rounded-2xl animate-pulse" />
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
            <h1 className="text-lg font-black text-gray-900">My Sign-ups</h1>
            <p className="text-xs text-gray-400">
              {signups.length} sign-up{signups.length !== 1 ? "s" : ""}
            </p>
          </div>
        </div>
        {signups.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-emerald-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 flex items-center justify-center">
              <Clock className="w-7 h-7 text-emerald-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              You haven't signed up for any activities yet
            </p>
            <p className="text-xs text-gray-400">
              Browse opportunities to get started
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {signups.map((s) => (
              <div
                key={s.id}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-3"
              >
                {s.status === "confirmed" ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                ) : s.status === "waitlisted" ? (
                  <Clock className="w-5 h-5 text-amber-400 shrink-0" />
                ) : (
                  <XCircle className="w-5 h-5 text-gray-300 shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-800 text-sm truncate">
                    {s.opportunity_title ?? "Activity"}
                  </p>
                  {s.opportunity_date && (
                    <p className="text-xs text-gray-500">
                      {s.opportunity_date}
                    </p>
                  )}
                </div>
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                    s.status === "confirmed"
                      ? "bg-emerald-100 text-emerald-700"
                      : s.status === "waitlisted"
                        ? "bg-amber-100 text-amber-700"
                        : "bg-gray-100 text-gray-500"
                  }`}
                >
                  {s.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Router ────────────────────────────────────────────────────────────────────

const componentMap: Record<string, ComponentType> = {
  opportunities: Opportunities,
  "my-signups": MySignups,
};

export default function ParentVolunteers() {
  const location = useLocation();
  const slug = location.pathname.split("/").pop() ?? "opportunities";
  const ActiveComponent = componentMap[slug] ?? Opportunities;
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
