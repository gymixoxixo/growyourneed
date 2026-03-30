import {
  Activity,
  ArrowLeft,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  ClipboardList,
  Clock,
  CreditCard,
  Edit2,
  FileText,
  Loader2,
  Package,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  Users,
  Wallet,
  XCircle,
} from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useNavigate, useSearchParams } from "react-router-dom";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  type BillingEvent,
  type BillingEventType,
  type ChangePlanPayload,
  type RecordBillingEventPayload,
  type School,
  useActivateSchool,
  useChangePlan,
  useExtendTrial,
  useRecordBillingEvent,
  useSaasSchool,
  useSchoolBilling,
  useSchoolUsage,
  useSuspendSchool,
} from "../../../hooks/useSaasAdmin";

// ── Plan config ───────────────────────────────────────────────────────────────

const PLAN_STYLES: Record<
  School["plan"],
  { bg: string; text: string; border: string }
> = {
  starter: {
    bg: "bg-gray-100",
    text: "text-gray-700",
    border: "border-gray-200",
  },
  professional: {
    bg: "bg-blue-50",
    text: "text-blue-700",
    border: "border-blue-200",
  },
  enterprise: {
    bg: "bg-purple-50",
    text: "text-purple-700",
    border: "border-purple-200",
  },
};

const STATUS_STYLES: Record<
  School["status"],
  { bg: string; text: string; icon: React.ReactNode }
> = {
  trial: {
    bg: "bg-amber-50",
    text: "text-amber-700",
    icon: <Clock className="w-3.5 h-3.5" />,
  },
  active: {
    bg: "bg-emerald-50",
    text: "text-emerald-700",
    icon: <CheckCircle className="w-3.5 h-3.5" />,
  },
  suspended: {
    bg: "bg-red-50",
    text: "text-red-700",
    icon: <PauseCircle className="w-3.5 h-3.5" />,
  },
  cancelled: {
    bg: "bg-gray-100",
    text: "text-gray-500",
    icon: <XCircle className="w-3.5 h-3.5" />,
  },
};

const EVENT_STYLES: Record<
  BillingEventType,
  { bg: string; text: string; label: string }
> = {
  plan_change: {
    bg: "bg-purple-50",
    text: "text-purple-700",
    label: "Plan Change",
  },
  trial_extension: {
    bg: "bg-amber-50",
    text: "text-amber-700",
    label: "Trial Extended",
  },
  payment: { bg: "bg-emerald-50", text: "text-emerald-700", label: "Payment" },
  refund: { bg: "bg-red-50", text: "text-red-700", label: "Refund" },
  suspension: { bg: "bg-red-50", text: "text-red-700", label: "Suspended" },
  reactivation: {
    bg: "bg-blue-50",
    text: "text-blue-700",
    label: "Reactivated",
  },
  cancellation: {
    bg: "bg-gray-100",
    text: "text-gray-600",
    label: "Cancelled",
  },
  note: { bg: "bg-gray-50", text: "text-gray-600", label: "Note" },
};

// ── Utilities ─────────────────────────────────────────────────────────────────

function fmtDate(iso: string | null) {
  if (!iso) return "—";
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function fmtMoney(n: number | null, currency = "USD") {
  if (n === null || n === undefined) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(n);
}

// ── Usage gauge ───────────────────────────────────────────────────────────────

function UsageBar({
  value,
  max,
  label,
}: {
  value: number;
  max: number;
  label: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const color =
    pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-400" : "bg-indigo-500";

  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-gray-500 font-medium">{label}</span>
        <span className="font-semibold text-gray-700">
          {value.toLocaleString()} / {max.toLocaleString()}
          <span className="text-gray-400 font-normal ml-1">({pct}%)</span>
        </span>
      </div>
      <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

// ── Plan change modal ─────────────────────────────────────────────────────────

function ChangePlanModal({
  school,
  onClose,
}: {
  school: School;
  onClose: () => void;
}) {
  const [plan, setPlan] = useState<ChangePlanPayload["plan"]>(school.plan);
  const [maxStudents, setMaxStudents] = useState(school.max_students);
  const [maxTeachers, setMaxTeachers] = useState(school.max_teachers);
  const [notes, setNotes] = useState("");
  const changePlan = useChangePlan();

  const PLAN_PRESETS: Record<
    ChangePlanPayload["plan"],
    { max_students: number; max_teachers: number }
  > = {
    starter: { max_students: 500, max_teachers: 50 },
    professional: { max_students: 2000, max_teachers: 200 },
    enterprise: { max_students: 10000, max_teachers: 500 },
  };

  function applyPreset(p: ChangePlanPayload["plan"]) {
    setPlan(p);
    setMaxStudents(PLAN_PRESETS[p].max_students);
    setMaxTeachers(PLAN_PRESETS[p].max_teachers);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await changePlan.mutateAsync({
      id: school.id,
      payload: {
        plan,
        max_students: maxStudents,
        max_teachers: maxTeachers,
        notes: notes || undefined,
      },
    });
    toast.success(`Plan changed to ${plan}`);
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl shadow-2xl p-8 w-full max-w-md space-y-5"
      >
        <h2 className="text-lg font-bold text-gray-900">Change Plan</h2>

        {/* Plan buttons */}
        <div className="grid grid-cols-3 gap-2">
          {(["starter", "professional", "enterprise"] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => applyPreset(p)}
              className={`py-2.5 rounded-xl text-sm font-semibold capitalize border transition-colors ${
                plan === p
                  ? `${PLAN_STYLES[p].bg} ${PLAN_STYLES[p].text} ${PLAN_STYLES[p].border} border`
                  : "bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100"
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        {/* Limits */}
        <div className="grid grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Max Students
            </label>
            <input
              type="number"
              min={1}
              value={maxStudents}
              onChange={(e) => setMaxStudents(parseInt(e.target.value, 10))}
              className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-400 focus:outline-none"
              required
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
              Max Teachers
            </label>
            <input
              type="number"
              min={1}
              value={maxTeachers}
              onChange={(e) => setMaxTeachers(parseInt(e.target.value, 10))}
              className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-400 focus:outline-none"
              required
            />
          </div>
        </div>

        {/* Notes */}
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Notes (optional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-400 focus:outline-none resize-none"
            rows={2}
            placeholder="Reason for plan change..."
          />
        </div>

        <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-500 hover:text-gray-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={changePlan.isPending}
            className="px-5 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 flex items-center gap-2"
          >
            {changePlan.isPending && (
              <Loader2 className="w-4 h-4 animate-spin" />
            )}
            Confirm Change
          </button>
        </div>
      </form>
    </div>
  );
}

// ── Extend trial modal ────────────────────────────────────────────────────────

function ExtendTrialModal({
  school,
  onClose,
}: {
  school: School;
  onClose: () => void;
}) {
  const [trialEndsAt, setTrialEndsAt] = useState(
    school.trial_ends_at
      ? school.trial_ends_at.slice(0, 10)
      : new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
  );
  const [notes, setNotes] = useState("");
  const extendTrial = useExtendTrial();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    await extendTrial.mutateAsync({
      id: school.id,
      payload: { trial_ends_at: trialEndsAt, notes: notes || undefined },
    });
    toast.success("Trial extended");
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl shadow-2xl p-8 w-full max-w-sm space-y-5"
      >
        <h2 className="text-lg font-bold text-gray-900">Extend Trial</h2>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
            New Trial End Date
          </label>
          <input
            type="date"
            value={trialEndsAt}
            min={new Date().toISOString().slice(0, 10)}
            onChange={(e) => setTrialEndsAt(e.target.value)}
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-400 focus:outline-none"
            required
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Notes (optional)
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-400 focus:outline-none resize-none"
            rows={2}
            placeholder="Reason for extension..."
          />
        </div>

        <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-500 hover:text-gray-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={extendTrial.isPending}
            className="px-5 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 flex items-center gap-2"
          >
            {extendTrial.isPending && (
              <Loader2 className="w-4 h-4 animate-spin" />
            )}
            Extend Trial
          </button>
        </div>
      </form>
    </div>
  );
}

// ── Record billing event modal ────────────────────────────────────────────────

function RecordEventModal({
  schoolId,
  onClose,
}: {
  schoolId: string;
  onClose: () => void;
}) {
  const [eventType, setEventType] = useState<BillingEventType>("payment");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [notes, setNotes] = useState("");
  const record = useRecordBillingEvent();

  const MANUAL_TYPES: { value: BillingEventType; label: string }[] = [
    { value: "payment", label: "Payment received" },
    { value: "refund", label: "Refund issued" },
    { value: "note", label: "Admin note" },
  ];

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload: RecordBillingEventPayload = {
      event_type: eventType,
      notes: notes || undefined,
    };
    if (amount && eventType !== "note") {
      payload.amount = parseFloat(amount);
      payload.currency = currency;
    }
    await record.mutateAsync({ id: schoolId, payload });
    toast.success("Billing event recorded");
    onClose();
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-3xl shadow-2xl p-8 w-full max-w-sm space-y-5"
      >
        <h2 className="text-lg font-bold text-gray-900">
          Record Billing Event
        </h2>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Event Type
          </label>
          <select
            value={eventType}
            onChange={(e) => setEventType(e.target.value as BillingEventType)}
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-400 focus:outline-none"
          >
            {MANUAL_TYPES.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        {eventType !== "note" && (
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Amount
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-400 focus:outline-none"
                placeholder="0.00"
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                Currency
              </label>
              <input
                value={currency}
                onChange={(e) =>
                  setCurrency(e.target.value.toUpperCase().slice(0, 3))
                }
                className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-400 focus:outline-none font-mono"
                maxLength={3}
              />
            </div>
          </div>
        )}

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Notes
          </label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-400 focus:outline-none resize-none"
            rows={2}
            placeholder="Add a note..."
            required={eventType === "note"}
          />
        </div>

        <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-500 hover:text-gray-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={record.isPending}
            className="px-5 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 flex items-center gap-2"
          >
            {record.isPending && <Loader2 className="w-4 h-4 animate-spin" />}
            Save
          </button>
        </div>
      </form>
    </div>
  );
}

// ── Billing history table ─────────────────────────────────────────────────────

function BillingHistory({ schoolId }: { schoolId: string }) {
  const [page, setPage] = useState(1);
  const [showRecordModal, setShowRecordModal] = useState(false);
  const { data, isLoading } = useSchoolBilling(schoolId, page);

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm">
      <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
        <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-indigo-500" />
          Billing History
        </h3>
        <button
          onClick={() => setShowRecordModal(true)}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg text-xs font-semibold hover:bg-indigo-100 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          Record Event
        </button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
        </div>
      ) : !data || data.data.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-12 text-gray-400">
          <Wallet className="w-8 h-8 mb-2 opacity-40" />
          <p className="text-sm">No billing events yet</p>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100">
                  <th className="text-start px-6 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    Event
                  </th>
                  <th className="text-start px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    Details
                  </th>
                  <th className="text-end px-4 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    Amount
                  </th>
                  <th className="text-end px-6 py-3 text-xs font-semibold text-gray-400 uppercase tracking-wider">
                    Date
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {data.data.map((ev: BillingEvent) => {
                  const style = EVENT_STYLES[ev.event_type];
                  return (
                    <tr
                      key={ev.id}
                      className="hover:bg-gray-50 transition-colors"
                    >
                      <td className="px-6 py-3">
                        <span
                          className={`text-xs font-semibold px-2.5 py-1 rounded-full ${style.bg} ${style.text}`}
                        >
                          {style.label}
                        </span>
                      </td>
                      <td className="px-4 py-3 max-w-xs">
                        {ev.old_value && ev.new_value ? (
                          <span className="text-xs text-gray-500">
                            {ev.old_value}{" "}
                            <span className="text-gray-400">→</span>{" "}
                            <span className="font-medium text-gray-700">
                              {ev.new_value}
                            </span>
                          </span>
                        ) : ev.notes ? (
                          <span className="text-xs text-gray-600 truncate block max-w-[200px]">
                            {ev.notes}
                          </span>
                        ) : (
                          <span className="text-xs text-gray-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-end">
                        <span
                          className={`text-sm font-semibold ${
                            ev.event_type === "refund"
                              ? "text-red-600"
                              : ev.event_type === "payment"
                                ? "text-emerald-600"
                                : "text-gray-400"
                          }`}
                        >
                          {ev.amount !== null
                            ? fmtMoney(ev.amount, ev.currency)
                            : "—"}
                        </span>
                      </td>
                      <td className="px-6 py-3 text-end text-xs text-gray-500 whitespace-nowrap">
                        {fmtDateTime(ev.created_at)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {data.meta.totalPages > 1 && (
            <div className="flex items-center justify-between px-6 py-3 border-t border-gray-100">
              <span className="text-xs text-gray-400">
                {data.meta.total} events · page {data.meta.page} of{" "}
                {data.meta.totalPages}
              </span>
              <div className="flex gap-1">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-40"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  disabled={page >= data.meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-40"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {showRecordModal && (
        <RecordEventModal
          schoolId={schoolId}
          onClose={() => setShowRecordModal(false)}
        />
      )}
    </div>
  );
}

// ── Main SchoolDetail page ────────────────────────────────────────────────────

export default function SchoolDetail() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const schoolId = searchParams.get("id") ?? "";
  const onBack = () => navigate("/saas/schools");
  const {
    data: school,
    isLoading: schoolLoading,
    isError,
    refetch,
  } = useSaasSchool(schoolId);
  const { data: usage, isLoading: usageLoading } = useSchoolUsage(schoolId);
  const suspendMutation = useSuspendSchool();
  const activateMutation = useActivateSchool();

  const [showChangePlan, setShowChangePlan] = useState(false);
  const [showExtendTrial, setShowExtendTrial] = useState(false);
  const [confirmSuspend, setConfirmSuspend] = useState(false);
  const [confirmActivate, setConfirmActivate] = useState(false);

  if (schoolLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      </div>
    );
  }

  if (isError || !school) return <ErrorState />;

  const planStyle = PLAN_STYLES[school.plan];
  const statusStyle = STATUS_STYLES[school.status];

  const usageStats = usage
    ? [
        {
          icon: <Users className="w-4 h-4 text-indigo-500" />,
          label: "Students",
          value: usage.student_count,
        },
        {
          icon: <BookOpen className="w-4 h-4 text-blue-500" />,
          label: "Courses",
          value: usage.course_count,
        },
        {
          icon: <ClipboardList className="w-4 h-4 text-amber-500" />,
          label: "Enrollments",
          value: usage.active_enrollment_count,
        },
        {
          icon: <FileText className="w-4 h-4 text-purple-500" />,
          label: "Invoices",
          value: usage.invoice_count,
        },
        {
          icon: <CircleDollarSign className="w-4 h-4 text-emerald-500" />,
          label: "Revenue Collected",
          value: fmtMoney(usage.revenue_total),
        },
        {
          icon: <Activity className="w-4 h-4 text-rose-500" />,
          label: "Attendance Records",
          value: usage.attendance_records.toLocaleString(),
        },
        {
          icon: <Package className="w-4 h-4 text-sky-500" />,
          label: "Assignments",
          value: usage.assignment_count,
        },
        {
          icon: <FileText className="w-4 h-4 text-gray-500" />,
          label: "Documents",
          value: usage.storage_doc_count,
        },
      ]
    : [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center gap-4">
        <button
          onClick={onBack}
          className="p-2 rounded-xl hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-indigo-600" />
              {school.name}
            </h1>
            <span
              className={`text-xs font-bold uppercase tracking-wider px-2.5 py-1 rounded-full border ${planStyle.bg} ${planStyle.text} ${planStyle.border}`}
            >
              {school.plan}
            </span>
            <span
              className={`text-xs font-semibold px-2.5 py-1 rounded-full flex items-center gap-1 ${statusStyle.bg} ${statusStyle.text}`}
            >
              {statusStyle.icon}
              {school.status}
            </span>
          </div>
          <p className="text-sm text-gray-500 mt-0.5">
            {school.admin_email} · {school.timezone} · Created{" "}
            {fmtDate(school.created_at)}
          </p>
        </div>
        <button
          onClick={() => refetch()}
          className="p-2 text-gray-400 hover:text-gray-700"
        >
          <RefreshCw className="w-4 h-4" />
        </button>
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={() => setShowChangePlan(true)}
          className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors"
        >
          <Edit2 className="w-4 h-4" />
          Change Plan
        </button>
        <button
          onClick={() => setShowExtendTrial(true)}
          className="flex items-center gap-2 px-4 py-2 bg-amber-50 text-amber-700 border border-amber-200 rounded-xl text-sm font-semibold hover:bg-amber-100 transition-colors"
        >
          <Calendar className="w-4 h-4" />
          Extend Trial
        </button>
        {school.status !== "suspended" ? (
          <button
            onClick={() => setConfirmSuspend(true)}
            className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-700 border border-red-200 rounded-xl text-sm font-semibold hover:bg-red-100 transition-colors"
          >
            <PauseCircle className="w-4 h-4" />
            Suspend
          </button>
        ) : (
          <button
            onClick={() => setConfirmActivate(true)}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-sm font-semibold hover:bg-emerald-100 transition-colors"
          >
            <PlayCircle className="w-4 h-4" />
            Reactivate
          </button>
        )}
      </div>

      {/* Trial warning */}
      {school.status === "trial" && school.trial_ends_at && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
          <p className="text-sm text-amber-800 font-medium">
            <Clock className="w-4 h-4 inline mb-0.5 mr-1" />
            Trial ends on <strong>
              {fmtDate(school.trial_ends_at)}
            </strong> ·{" "}
            {Math.ceil(
              (new Date(school.trial_ends_at).getTime() - Date.now()) /
                86400000,
            )}{" "}
            days remaining
          </p>
        </div>
      )}

      {/* Usage stats grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {usageLoading
          ? Array.from({ length: 8 }).map((_, i) => (
              <div
                key={i}
                className="bg-white rounded-2xl border border-gray-100 p-4 animate-pulse h-20"
              />
            ))
          : usageStats.map((s) => (
              <div
                key={s.label}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4"
              >
                <div className="flex items-center gap-2 mb-1">
                  {s.icon}
                  <span className="text-xs text-gray-500 font-medium">
                    {s.label}
                  </span>
                </div>
                <p className="text-lg font-bold text-gray-900">
                  {typeof s.value === "number"
                    ? s.value.toLocaleString()
                    : s.value}
                </p>
              </div>
            ))}
      </div>

      {/* Capacity gauges */}
      {usage && (
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          <h3 className="text-sm font-bold text-gray-900">
            Capacity Utilization
          </h3>
          <UsageBar
            value={usage.student_count}
            max={usage.max_students}
            label="Students"
          />
          <UsageBar
            value={usage.teacher_count}
            max={usage.max_teachers}
            label="Teachers / Staff"
          />
        </div>
      )}

      {/* Billing history */}
      <BillingHistory schoolId={schoolId} />

      {/* Modals */}
      {showChangePlan && (
        <ChangePlanModal
          school={school}
          onClose={() => setShowChangePlan(false)}
        />
      )}
      {showExtendTrial && (
        <ExtendTrialModal
          school={school}
          onClose={() => setShowExtendTrial(false)}
        />
      )}

      <ConfirmModal
        isOpen={confirmSuspend}
        title="Suspend School"
        message={`Suspend "${school.name}"? Users will lose access immediately.`}
        confirmLabel="Suspend"
        variant="danger"
        loading={suspendMutation.isPending}
        onConfirm={async () => {
          await suspendMutation.mutateAsync(school.id);
          toast.success("School suspended");
          setConfirmSuspend(false);
        }}
        onCancel={() => setConfirmSuspend(false)}
      />
      <ConfirmModal
        isOpen={confirmActivate}
        title="Reactivate School"
        message={`Reactivate "${school.name}"? This will restore user access.`}
        confirmLabel="Reactivate"
        variant="info"
        loading={activateMutation.isPending}
        onConfirm={async () => {
          await activateMutation.mutateAsync(school.id);
          toast.success("School reactivated");
          setConfirmActivate(false);
        }}
        onCancel={() => setConfirmActivate(false)}
      />
    </div>
  );
}
