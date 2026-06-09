import { ChevronLeft, ChevronRight, Loader2, Wallet } from "lucide-react";
import type { FormEvent, ReactNode } from "react";
import { useState } from "react";
import toast from "react-hot-toast";
import {
  type BillingEvent,
  type BillingEventType,
  type BillingListResponse,
  type ChangePlanPayload,
  type RecordBillingEventPayload,
  type School,
  useChangePlan,
  useExtendTrial,
  useRecordBillingEvent,
} from "../../../hooks/useSaasAdmin";

type BadgeStyle = {
  bg: string;
  text: string;
  border?: string;
};

type FieldWrapperProps = {
  children: ReactNode;
  id: string;
  label: string;
};

type ModalFrameProps = {
  children: ReactNode;
  maxWidth: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  title: string;
};

type ModalActionsProps = {
  isPending: boolean;
  onClose: () => void;
  submitLabel: string;
};

export const PLAN_STYLES: Record<School["plan"], Required<BadgeStyle>> = {
  starter: { bg: "bg-gray-100", text: "text-gray-700", border: "border-gray-200" },
  professional: { bg: "bg-blue-50", text: "text-blue-700", border: "border-blue-200" },
  enterprise: { bg: "bg-purple-50", text: "text-purple-700", border: "border-purple-200" },
};

export const STATUS_STYLES: Record<School["status"], BadgeStyle> = {
  trial: { bg: "bg-amber-50", text: "text-amber-700" },
  active: { bg: "bg-emerald-50", text: "text-emerald-700" },
  suspended: { bg: "bg-red-50", text: "text-red-700" },
  cancelled: { bg: "bg-gray-100", text: "text-gray-500" },
};

const EVENT_STYLES: Record<BillingEventType, BadgeStyle & { label: string }> = {
  plan_change: { bg: "bg-purple-50", text: "text-purple-700", label: "Plan Change" },
  trial_extension: { bg: "bg-amber-50", text: "text-amber-700", label: "Trial Extended" },
  payment: { bg: "bg-emerald-50", text: "text-emerald-700", label: "Payment" },
  refund: { bg: "bg-red-50", text: "text-red-700", label: "Refund" },
  suspension: { bg: "bg-red-50", text: "text-red-700", label: "Suspended" },
  reactivation: { bg: "bg-blue-50", text: "text-blue-700", label: "Reactivated" },
  cancellation: { bg: "bg-gray-100", text: "text-gray-600", label: "Cancelled" },
  note: { bg: "bg-gray-50", text: "text-gray-600", label: "Note" },
};

const PLAN_OPTIONS: ChangePlanPayload["plan"][] = ["starter", "professional", "enterprise"];
const PLAN_PRESETS: Record<
  ChangePlanPayload["plan"],
  { max_students: number; max_teachers: number }
> = {
  starter: { max_students: 500, max_teachers: 50 },
  professional: { max_students: 2000, max_teachers: 200 },
  enterprise: { max_students: 10000, max_teachers: 500 },
};
const MANUAL_EVENT_OPTIONS: { label: string; value: BillingEventType }[] = [
  { value: "payment", label: "Payment received" },
  { value: "refund", label: "Refund issued" },
  { value: "note", label: "Admin note" },
];
const controlClass =
  "border border-gray-200 rounded-xl px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-400 focus:outline-none";

export function fmtDate(iso: string | null) {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

export function fmtDateTime(iso: string) {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export function fmtMoney(value: number | null, currency = "USD") {
  if (value === null || value === undefined) return "-";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(value);
}

function parsePositiveInteger(value: string) {
  const parsed = Number.parseInt(value, 10);
  return Number.isNaN(parsed) || parsed < 1 ? 1 : parsed;
}

function FieldWrapper({ children, id, label }: FieldWrapperProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider" htmlFor={id}>
        {label}
      </label>
      {children}
    </div>
  );
}

function ModalFrame({ children, maxWidth, onSubmit, title }: ModalFrameProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4">
      <form
        className={`bg-white rounded-3xl shadow-2xl p-8 w-full ${maxWidth} space-y-5`}
        onSubmit={onSubmit}
      >
        <h2 className="text-lg font-bold text-gray-900">{title}</h2>
        {children}
      </form>
    </div>
  );
}

function ModalActions({ isPending, onClose, submitLabel }: ModalActionsProps) {
  return (
    <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
      <button
        className="px-4 py-2 text-sm text-gray-500 hover:text-gray-800 transition-colors"
        onClick={onClose}
        type="button"
      >
        Cancel
      </button>
      <button
        className="px-5 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-60 flex items-center gap-2"
        disabled={isPending}
        type="submit"
      >
        {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
        {submitLabel}
      </button>
    </div>
  );
}

function PlanPicker({
  plan,
  onSelect,
}: {
  onSelect: (plan: ChangePlanPayload["plan"]) => void;
  plan: ChangePlanPayload["plan"];
}) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {PLAN_OPTIONS.map((option) => {
        const style = PLAN_STYLES[option];
        const activeClass =
          plan === option
            ? `${style.bg} ${style.text} ${style.border}`
            : "bg-gray-50 text-gray-500 border-gray-200 hover:bg-gray-100";
        return (
          <button
            className={`py-2.5 rounded-xl text-sm font-semibold capitalize border transition-colors ${activeClass}`}
            key={option}
            onClick={() => onSelect(option)}
            type="button"
          >
            {option}
          </button>
        );
      })}
    </div>
  );
}

function LimitFields({
  maxStudents,
  maxTeachers,
  schoolId,
  setMaxStudents,
  setMaxTeachers,
}: {
  maxStudents: number;
  maxTeachers: number;
  schoolId: string;
  setMaxStudents: (value: number) => void;
  setMaxTeachers: (value: number) => void;
}) {
  const studentsId = `change-plan-${schoolId}-max-students`;
  const teachersId = `change-plan-${schoolId}-max-teachers`;

  return (
    <div className="grid grid-cols-2 gap-4">
      <FieldWrapper id={studentsId} label="Max Students">
        <input
          className={controlClass}
          id={studentsId}
          min={1}
          onChange={(event) => setMaxStudents(parsePositiveInteger(event.target.value))}
          required
          type="number"
          value={maxStudents}
        />
      </FieldWrapper>
      <FieldWrapper id={teachersId} label="Max Teachers">
        <input
          className={controlClass}
          id={teachersId}
          min={1}
          onChange={(event) => setMaxTeachers(parsePositiveInteger(event.target.value))}
          required
          type="number"
          value={maxTeachers}
        />
      </FieldWrapper>
    </div>
  );
}

function NotesField({
  id,
  label,
  notes,
  onChange,
  placeholder,
  required = false,
}: {
  id: string;
  label: string;
  notes: string;
  onChange: (value: string) => void;
  placeholder: string;
  required?: boolean;
}) {
  return (
    <FieldWrapper id={id} label={label}>
      <textarea
        className={`${controlClass} resize-none`}
        id={id}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        required={required}
        rows={2}
        value={notes}
      />
    </FieldWrapper>
  );
}

export function ChangePlanModal({ onClose, school }: { onClose: () => void; school: School }) {
  const [plan, setPlan] = useState<ChangePlanPayload["plan"]>(school.plan);
  const [maxStudents, setMaxStudents] = useState(school.max_students);
  const [maxTeachers, setMaxTeachers] = useState(school.max_teachers);
  const [notes, setNotes] = useState("");
  const changePlan = useChangePlan();

  function applyPreset(nextPlan: ChangePlanPayload["plan"]) {
    setPlan(nextPlan);
    setMaxStudents(PLAN_PRESETS[nextPlan].max_students);
    setMaxTeachers(PLAN_PRESETS[nextPlan].max_teachers);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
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
    <ModalFrame maxWidth="max-w-md" onSubmit={handleSubmit} title={`Change Plan - ${school.name}`}>
      <PlanPicker onSelect={applyPreset} plan={plan} />
      <LimitFields
        maxStudents={maxStudents}
        maxTeachers={maxTeachers}
        schoolId={school.id}
        setMaxStudents={setMaxStudents}
        setMaxTeachers={setMaxTeachers}
      />
      <NotesField
        id={`change-plan-${school.id}-notes`}
        label="Notes (optional)"
        notes={notes}
        onChange={setNotes}
        placeholder="Reason for plan change..."
      />
      <ModalActions
        isPending={changePlan.isPending}
        onClose={onClose}
        submitLabel="Confirm Change"
      />
    </ModalFrame>
  );
}

export function ExtendTrialModal({ onClose, school }: { onClose: () => void; school: School }) {
  const defaultTrialEnd = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
  const [trialEndsAt, setTrialEndsAt] = useState(
    school.trial_ends_at?.slice(0, 10) ?? defaultTrialEnd,
  );
  const [notes, setNotes] = useState("");
  const extendTrial = useExtendTrial();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await extendTrial.mutateAsync({
      id: school.id,
      payload: { trial_ends_at: trialEndsAt, notes: notes || undefined },
    });
    toast.success("Trial extended");
    onClose();
  }

  return (
    <ModalFrame maxWidth="max-w-sm" onSubmit={handleSubmit} title={`Extend Trial - ${school.name}`}>
      <FieldWrapper id={`extend-trial-${school.id}-end-date`} label="New Trial End Date">
        <input
          className={controlClass}
          id={`extend-trial-${school.id}-end-date`}
          min={new Date().toISOString().slice(0, 10)}
          onChange={(event) => setTrialEndsAt(event.target.value)}
          required
          type="date"
          value={trialEndsAt}
        />
      </FieldWrapper>
      <NotesField
        id={`extend-trial-${school.id}-notes`}
        label="Notes (optional)"
        notes={notes}
        onChange={setNotes}
        placeholder="Reason for extension..."
      />
      <ModalActions
        isPending={extendTrial.isPending}
        onClose={onClose}
        submitLabel="Extend Trial"
      />
    </ModalFrame>
  );
}

function AmountCurrencyFields({
  amount,
  currency,
  onAmountChange,
  onCurrencyChange,
  schoolId,
}: {
  amount: string;
  currency: string;
  onAmountChange: (value: string) => void;
  onCurrencyChange: (value: string) => void;
  schoolId: string;
}) {
  const amountId = `billing-event-${schoolId}-amount`;
  const currencyId = `billing-event-${schoolId}-currency`;

  return (
    <div className="grid grid-cols-3 gap-3">
      <div className="col-span-2">
        <FieldWrapper id={amountId} label="Amount">
          <input
            className={controlClass}
            id={amountId}
            min="0.01"
            onChange={(event) => onAmountChange(event.target.value)}
            placeholder="0.00"
            required
            step="0.01"
            type="number"
            value={amount}
          />
        </FieldWrapper>
      </div>
      <FieldWrapper id={currencyId} label="Currency">
        <input
          className={`${controlClass} font-mono`}
          id={currencyId}
          maxLength={3}
          onChange={(event) => onCurrencyChange(event.target.value.toUpperCase().slice(0, 3))}
          value={currency}
        />
      </FieldWrapper>
    </div>
  );
}

function EventTypeField({
  eventType,
  onChange,
  schoolId,
}: {
  eventType: BillingEventType;
  onChange: (value: BillingEventType) => void;
  schoolId: string;
}) {
  const eventTypeId = `billing-event-${schoolId}-type`;

  return (
    <FieldWrapper id={eventTypeId} label="Event Type">
      <select
        className={controlClass}
        id={eventTypeId}
        onChange={(event) => onChange(event.target.value as BillingEventType)}
        value={eventType}
      >
        {MANUAL_EVENT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </FieldWrapper>
  );
}

export function RecordEventModal({ onClose, schoolId }: { onClose: () => void; schoolId: string }) {
  const [eventType, setEventType] = useState<BillingEventType>("payment");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [notes, setNotes] = useState("");
  const record = useRecordBillingEvent();

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const payload: RecordBillingEventPayload = { event_type: eventType, notes: notes || undefined };
    if (amount && eventType !== "note") {
      payload.amount = Number.parseFloat(amount);
      payload.currency = currency;
    }
    await record.mutateAsync({ id: schoolId, payload });
    toast.success("Billing event recorded");
    onClose();
  }

  return (
    <ModalFrame maxWidth="max-w-sm" onSubmit={handleSubmit} title="Record Billing Event">
      <EventTypeField eventType={eventType} onChange={setEventType} schoolId={schoolId} />
      {eventType !== "note" && (
        <AmountCurrencyFields
          amount={amount}
          currency={currency}
          onAmountChange={setAmount}
          onCurrencyChange={setCurrency}
          schoolId={schoolId}
        />
      )}
      <NotesField
        id={`billing-event-${schoolId}-notes`}
        label="Notes"
        notes={notes}
        onChange={setNotes}
        placeholder="Add a note..."
        required={eventType === "note"}
      />
      <ModalActions isPending={record.isPending} onClose={onClose} submitLabel="Save" />
    </ModalFrame>
  );
}

export function UsageBar({ label, max, value }: { label: string; max: number; value: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
  const color = pct >= 90 ? "bg-red-500" : pct >= 70 ? "bg-amber-400" : "bg-indigo-500";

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

function BillingEventDetails({ event }: { event: BillingEvent }) {
  if (event.old_value && event.new_value) {
    return (
      <span className="text-xs text-gray-500">
        {event.old_value} <span className="text-gray-400">-&gt;</span>{" "}
        <span className="font-medium text-gray-700">{event.new_value}</span>
      </span>
    );
  }
  if (event.notes) {
    return (
      <span className="text-xs text-gray-600 truncate block max-w-[200px]">{event.notes}</span>
    );
  }
  return <span className="text-xs text-gray-400">-</span>;
}

function BillingEventAmount({ event }: { event: BillingEvent }) {
  const amountClass =
    event.event_type === "refund"
      ? "text-red-600"
      : event.event_type === "payment"
        ? "text-emerald-600"
        : "text-gray-400";
  return (
    <span className={`text-sm font-semibold ${amountClass}`}>
      {event.amount !== null ? fmtMoney(event.amount, event.currency) : "-"}
    </span>
  );
}

function BillingEventRow({ event }: { event: BillingEvent }) {
  const style = EVENT_STYLES[event.event_type];

  return (
    <tr className="hover:bg-gray-50 transition-colors" key={event.id}>
      <td className="px-6 py-3">
        <span
          className={`text-xs font-semibold px-2.5 py-1 rounded-full ${style.bg} ${style.text}`}
        >
          {style.label}
        </span>
      </td>
      <td className="px-4 py-3 max-w-xs">
        <BillingEventDetails event={event} />
      </td>
      <td className="px-4 py-3 text-end">
        <BillingEventAmount event={event} />
      </td>
      <td className="px-6 py-3 text-end text-xs text-gray-500 whitespace-nowrap">
        {fmtDateTime(event.created_at)}
      </td>
    </tr>
  );
}

function BillingPagination({
  data,
  onPageChange,
  page,
}: {
  data: BillingListResponse;
  onPageChange: (page: number) => void;
  page: number;
}) {
  if (data.meta.totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between px-6 py-3 border-t border-gray-100">
      <span className="text-xs text-gray-400">
        {data.meta.total} events - page {data.meta.page} of {data.meta.totalPages}
      </span>
      <div className="flex gap-1">
        <button
          aria-label="Previous billing page"
          className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-40"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          type="button"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          aria-label="Next billing page"
          className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 disabled:opacity-40"
          disabled={page >= data.meta.totalPages}
          onClick={() => onPageChange(page + 1)}
          type="button"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
}

export function BillingHistoryEmpty() {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-gray-400">
      <Wallet className="w-8 h-8 mb-2 opacity-40" />
      <p className="text-sm">No billing events yet</p>
    </div>
  );
}

export function BillingEventsTable({
  data,
  onPageChange,
  page,
}: {
  data: BillingListResponse;
  onPageChange: (page: number) => void;
  page: number;
}) {
  return (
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
            {data.data.map((event) => (
              <BillingEventRow event={event} key={event.id} />
            ))}
          </tbody>
        </table>
      </div>
      <BillingPagination data={data} onPageChange={onPageChange} page={page} />
    </>
  );
}
