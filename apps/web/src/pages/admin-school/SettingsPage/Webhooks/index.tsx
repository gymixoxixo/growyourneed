import {
  Activity,
  CheckCircle,
  ChevronDown,
  ChevronUp,
  Copy,
  Edit2,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
  Webhook,
  XCircle,
  Zap,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type WebhookSubscriptionEvent,
  webhookSubscriptionEvents,
} from "../../../../../shared/webhooks";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  type CreateWebhookPayload,
  type UpdateWebhookPayload,
  useCreateWebhook,
  useDeleteWebhook,
  usePingWebhook,
  useUpdateWebhook,
  useWebhookDeliveries,
  useWebhooks,
  type Webhook as WebhookType,
} from "../../../../hooks/admin-school/useWebhooks";

// ── Constants ─────────────────────────────────────────────────────────────────

interface WebhookEventOption {
  value: WebhookSubscriptionEvent;
  label: string;
  group: string;
}

const WEBHOOK_EVENT_LABELS: Record<WebhookSubscriptionEvent, Omit<WebhookEventOption, "value">> = {
  "student.created": { label: "Student Created", group: "Students" },
  "student.updated": { label: "Student Updated", group: "Students" },
  "student.deleted": { label: "Student Deleted", group: "Students" },
  "invoice.created": { label: "Invoice Created", group: "Finance" },
  "invoice.paid": { label: "Invoice Paid", group: "Finance" },
  "invoice.overdue": { label: "Invoice Overdue", group: "Finance" },
  "announcement.created": {
    label: "Announcement Created",
    group: "Communication",
  },
  "attendance.marked": { label: "Attendance Marked", group: "Academics" },
  "grade.recorded": { label: "Grade Recorded", group: "Academics" },
  "enrollment.created": { label: "Enrollment Created", group: "Admissions" },
  "leave.approved": { label: "Leave Approved", group: "HR" },
  "leave.rejected": { label: "Leave Rejected", group: "HR" },
  "user.created": { label: "User Created", group: "Users" },
  "assignment.created": { label: "Assignment Created", group: "Academics" },
  "*": { label: "All Events", group: "Wildcard" },
};

const ALL_EVENTS: WebhookEventOption[] = webhookSubscriptionEvents.map((value) => ({
  value,
  ...WEBHOOK_EVENT_LABELS[value],
}));

const EVENT_GROUPS = Array.from(new Set(ALL_EVENTS.map((event) => event.group)));

// ── Webhook form ──────────────────────────────────────────────────────────────

interface WebhookFormProps {
  initial?: WebhookType;
  onClose: () => void;
}

function WebhookForm({ initial, onClose }: WebhookFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [url, setUrl] = useState(initial?.url ?? "");
  const [selectedEvents, setSelectedEvents] = useState<Set<WebhookSubscriptionEvent>>(
    new Set(initial?.events ?? []),
  );
  const [isActive, setIsActive] = useState(initial?.is_active ?? true);

  const createMutation = useCreateWebhook();
  const updateMutation = useUpdateWebhook();
  const isPending = createMutation.isPending || updateMutation.isPending;

  function toggleEvent(ev: WebhookSubscriptionEvent) {
    setSelectedEvents((prev) => {
      const next = new Set(prev);
      if (ev === "*") {
        if (next.has("*")) {
          next.clear();
        } else {
          next.clear();
          next.add("*");
        }
        return next;
      }
      next.delete("*");
      if (next.has(ev)) next.delete(ev);
      else next.add(ev);
      return next;
    });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (selectedEvents.size === 0) {
      toast.error("Select at least one event");
      return;
    }
    const events = [...selectedEvents];
    if (initial) {
      const payload: UpdateWebhookPayload = {
        name,
        url,
        events,
        is_active: isActive,
      };
      await updateMutation.mutateAsync({ id: initial.id, payload });
    } else {
      const payload: CreateWebhookPayload = {
        name,
        url,
        events,
        is_active: isActive,
      };
      await createMutation.mutateAsync(payload);
    }
    onClose();
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="webhook-name"
            className="text-xs font-semibold text-gray-500 uppercase tracking-wider"
          >
            Name
          </label>
          <input
            id="webhook-name"
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            placeholder="My Integration"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
            minLength={2}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="webhook-url"
            className="text-xs font-semibold text-gray-500 uppercase tracking-wider"
          >
            Endpoint URL
          </label>
          <input
            id="webhook-url"
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 font-mono"
            placeholder="https://your-server.com/webhook"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
            type="url"
          />
        </div>
      </div>

      {/* Events */}
      <fieldset className="flex flex-col gap-2">
        <legend className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
          Subscribe to Events ({selectedEvents.size} selected)
        </legend>
        <div className="border border-gray-200 rounded-xl p-4 max-h-60 overflow-y-auto space-y-3">
          {EVENT_GROUPS.map((group) => (
            <div key={group}>
              <p className="text-[10px] font-bold uppercase tracking-wider text-gray-400 mb-1.5">
                {group}
              </p>
              <div className="flex flex-wrap gap-2">
                {ALL_EVENTS.filter((e) => e.group === group).map((ev) => (
                  <button
                    key={ev.value}
                    type="button"
                    onClick={() => toggleEvent(ev.value)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors border ${
                      selectedEvents.has(ev.value)
                        ? "bg-indigo-600 text-white border-indigo-600"
                        : "bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100"
                    }`}
                  >
                    {ev.label}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </fieldset>

      {/* Active toggle */}
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setIsActive((v) => !v)}
          className={`relative w-10 h-5.5 rounded-full transition-colors ${
            isActive ? "bg-indigo-600" : "bg-gray-300"
          }`}
        >
          <span
            className={`absolute top-0.5 inset-s-0.5 w-4.5 h-4.5 bg-white rounded-full shadow transition-transform ${
              isActive ? "translate-x-4.5" : "translate-x-0"
            }`}
          />
        </button>
        <span className="text-sm text-gray-600 font-medium">
          {isActive ? "Active" : "Inactive"}
        </span>
      </div>

      <div className="flex justify-end gap-3 pt-2 border-t border-gray-100">
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-900 transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isPending}
          className="px-5 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors disabled:opacity-60 flex items-center gap-2"
        >
          {isPending && <Loader2 className="w-4 h-4 animate-spin" />}
          {initial ? "Save Changes" : "Create Webhook"}
        </button>
      </div>
    </form>
  );
}

// ── Delivery log panel ────────────────────────────────────────────────────────

function DeliveryLog({ webhookId, onClose }: { webhookId: string; onClose: () => void }) {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useWebhookDeliveries(webhookId, page);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-bold text-gray-900 flex items-center gap-2">
          <Activity className="w-4 h-4 text-indigo-500" />
          Delivery Log
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="text-xs text-gray-400 hover:text-gray-700 transition-colors"
        >
          Close
        </button>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="w-6 h-6 text-indigo-500 animate-spin" />
        </div>
      ) : !data || data.data.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-10 text-gray-400">
          <Activity className="w-8 h-8 mb-2 opacity-40" />
          <p className="text-sm">No deliveries yet</p>
        </div>
      ) : (
        <>
          <div className="space-y-2 overflow-y-auto flex-1">
            {data.data.map((d) => (
              <div
                key={d.id}
                className="flex items-start gap-3 p-3 bg-gray-50 rounded-xl border border-gray-100"
              >
                {d.status === "success" ? (
                  <CheckCircle className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                ) : d.status === "failed" ? (
                  <XCircle className="w-4 h-4 text-red-500 mt-0.5 shrink-0" />
                ) : (
                  <Loader2 className="w-4 h-4 text-amber-500 animate-spin mt-0.5 shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-gray-700">{d.event}</span>
                    {d.response_status && (
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                          d.response_status >= 200 && d.response_status < 300
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-red-100 text-red-700"
                        }`}
                      >
                        HTTP {d.response_status}
                      </span>
                    )}
                  </div>
                  {d.error_message && (
                    <p className="text-xs text-red-600 mt-0.5 truncate">{d.error_message}</p>
                  )}
                  <p className="text-[10px] text-gray-400 mt-0.5">
                    {d.delivered_at
                      ? new Date(d.delivered_at).toLocaleString()
                      : new Date(d.created_at).toLocaleString()}
                  </p>
                </div>
              </div>
            ))}
          </div>
          {data.meta.totalPages > 1 && (
            <div className="flex items-center justify-between pt-3 border-t border-gray-100 mt-3">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700 disabled:text-gray-300 disabled:cursor-not-allowed"
              >
                Prev
              </button>
              <span className="text-xs text-gray-400">
                {page} / {data.meta.totalPages}
              </span>
              <button
                type="button"
                disabled={page >= data.meta.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="text-xs font-medium text-indigo-600 hover:text-indigo-700 disabled:text-gray-300 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Webhook card ──────────────────────────────────────────────────────────────

interface WebhookCardProps {
  hook: WebhookType;
  onEdit: (h: WebhookType) => void;
  onDelete: (h: WebhookType) => void;
  onViewLog: (id: string) => void;
}

function WebhookCard({ hook, onEdit, onDelete, onViewLog }: WebhookCardProps) {
  const [showSecret, setShowSecret] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const pingMutation = usePingWebhook();

  function copySecret() {
    navigator.clipboard.writeText(hook.secret);
    toast.success("Secret copied to clipboard");
  }

  return (
    <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
      <div className="p-5">
        <div className="flex items-start gap-3">
          <div
            className={`p-2.5 rounded-xl shrink-0 ${hook.is_active ? "bg-indigo-50" : "bg-gray-100"}`}
          >
            <Webhook
              className={`w-5 h-5 ${hook.is_active ? "text-indigo-600" : "text-gray-400"}`}
            />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-sm font-bold text-gray-900 truncate">{hook.name}</h3>
              <span
                className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full border ${
                  hook.is_active
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-gray-100 text-gray-500 border-gray-200"
                }`}
              >
                {hook.is_active ? "Active" : "Disabled"}
              </span>
            </div>
            <p className="text-xs text-gray-400 font-mono truncate mt-0.5">{hook.url}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => pingMutation.mutate(hook.id)}
              disabled={pingMutation.isPending || !hook.is_active}
              title="Send test ping"
              className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 transition-colors disabled:opacity-40"
            >
              {pingMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Zap className="w-4 h-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onViewLog(hook.id)}
              title="View deliveries"
              className="p-1.5 rounded-lg text-gray-400 hover:text-sky-600 hover:bg-sky-50 transition-colors"
            >
              <Activity className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onEdit(hook)}
              aria-label="Edit webhook"
              className="p-1.5 rounded-lg text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 transition-colors"
            >
              <Edit2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(hook)}
              aria-label="Delete webhook"
              className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition-colors"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Signing secret */}
        <div className="mt-3 flex items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-gray-400">
            Secret:
          </span>
          <code className="text-[10px] font-mono text-gray-600 flex-1 truncate">
            {showSecret ? hook.secret : "********************************"}
          </code>
          <button
            type="button"
            onClick={() => setShowSecret((v) => !v)}
            aria-label={showSecret ? "Hide signing secret" : "Show signing secret"}
            className="text-gray-400 hover:text-gray-700"
          >
            {showSecret ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            onClick={copySecret}
            aria-label="Copy signing secret"
            className="text-gray-400 hover:text-gray-700"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Events collapsed/expanded */}
        <button
          type="button"
          className="mt-3 flex items-center gap-1 text-xs text-gray-500 hover:text-gray-800 transition-colors"
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
          {hook.events.length} event{hook.events.length !== 1 ? "s" : ""} subscribed
        </button>

        <AnimatePresence>
          {expanded && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden"
            >
              <div className="flex flex-wrap gap-1.5 mt-2">
                {hook.events.map((ev) => (
                  <span
                    key={ev}
                    className="text-[10px] font-mono bg-indigo-50 text-indigo-700 border border-indigo-100 px-2 py-0.5 rounded-lg"
                  >
                    {ev}
                  </span>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function Webhooks() {
  const { t } = useTranslation();
  const { data: hooks, isLoading, isError, refetch } = useWebhooks();
  const deleteMutation = useDeleteWebhook();

  const [showForm, setShowForm] = useState(false);
  const [editHook, setEditHook] = useState<WebhookType | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<WebhookType | null>(null);
  const [logWebhookId, setLogWebhookId] = useState<string | null>(null);

  function openCreate() {
    setEditHook(null);
    setShowForm(true);
  }

  function openEdit(hook: WebhookType) {
    setEditHook(hook);
    setShowForm(true);
  }

  function closeForm() {
    setShowForm(false);
    setEditHook(null);
  }

  function retryWebhooks() {
    refetch().catch(() => {
      toast.error(t("settings.webhooks_reload_failed", "Unable to reload webhooks"));
    });
  }

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
      </div>
    );
  }

  if (isError) return <ErrorState onRetry={retryWebhooks} />;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
            <Webhook className="w-5 h-5 text-indigo-600" />
            {t("settings.webhooks", "Webhooks")}
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">
            {t("settings.webhooks_sub", "Send real-time events to external systems via HTTP POST")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={retryWebhooks}
            aria-label={t("settings.refresh_webhooks", "Refresh webhooks")}
            className="p-2 text-gray-400 hover:text-gray-700 transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-2 px-4 py-2 bg-[#4F46E5] text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            New Webhook
          </button>
        </div>
      </div>

      {/* HMAC info banner */}
      <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4">
        <p className="text-xs text-amber-800 font-medium leading-relaxed">
          <strong>Security:</strong> Each delivery is signed with{" "}
          <code className="font-mono bg-amber-100 px-1 rounded">HMAC-SHA256</code> in the{" "}
          <code className="font-mono bg-amber-100 px-1 rounded">X-EduFlow-Signature</code> header.
          Verify it on your server to authenticate requests. Deliveries time out after{" "}
          <strong>10 seconds</strong> and are logged regardless of outcome.
        </p>
      </div>

      {/* Form panel */}
      <AnimatePresence>
        {showForm && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm"
          >
            <h2 className="text-sm font-bold text-gray-900 mb-5">
              {editHook ? "Edit Webhook" : "New Webhook"}
            </h2>
            <WebhookForm initial={editHook ?? undefined} onClose={closeForm} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Log panel */}
      <AnimatePresence>
        {logWebhookId && (
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm max-h-125 overflow-y-auto"
          >
            <DeliveryLog webhookId={logWebhookId} onClose={() => setLogWebhookId(null)} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Webhook list */}
      {hooks && hooks.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 rounded-3xl border-2 border-dashed border-gray-200">
          <Webhook className="w-10 h-10 text-gray-300 mb-3" />
          <p className="text-sm font-semibold text-gray-400">No webhooks configured</p>
          <p className="text-xs text-gray-400 mt-1 mb-4">
            Create your first webhook to start receiving events
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Create Webhook
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {(hooks ?? []).map((hook) => (
            <WebhookCard
              key={hook.id}
              hook={hook}
              onEdit={openEdit}
              onDelete={setDeleteTarget}
              onViewLog={(id) => setLogWebhookId((prev) => (prev === id ? null : id))}
            />
          ))}
        </div>
      )}

      {/* Delete modal */}
      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title="Delete Webhook"
        message={`Are you sure you want to delete "${deleteTarget?.name}"? All delivery logs will also be removed.`}
        confirmLabel="Delete"
        variant="danger"
        loading={deleteMutation.isPending}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteMutation.mutateAsync(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
