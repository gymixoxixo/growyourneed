import {
  CheckCircle2,
  ClipboardList,
  FileCheck,
  PenLine,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import { ComponentType, useState } from "react";
import toast from "react-hot-toast";
import { useLocation } from "react-router-dom";
import { useParentChildren } from "../../../hooks/parent/useParentChildren";
import {
  PermissionForm,
  useParentFormResponses,
  useParentForms,
  useRespondToForm,
} from "../../../hooks/parent/useParentForms";

// ── Sign Modal ────────────────────────────────────────────────────────────────

function SignModal({
  form,
  onClose,
}: {
  form: PermissionForm;
  onClose: () => void;
}) {
  const { data: children = [] } = useParentChildren();
  const { mutate: respond, isPending } = useRespondToForm();
  const [studentId, setStudentId] = useState(children[0]?.id ?? "");
  const [response, setResponse] = useState<"approved" | "declined">("approved");
  const [signature, setSignature] = useState("");
  const [notes, setNotes] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!signature.trim()) {
      toast.error("Please enter your full name as signature");
      return;
    }
    respond(
      {
        form_id: form.id,
        student_id: studentId,
        response,
        signature_name: signature.trim(),
        notes: notes || undefined,
      },
      {
        onSuccess: () => {
          toast.success("Form signed successfully");
          onClose();
        },
        onError: (e: Error) => toast.error(e.message || "Failed to submit"),
      },
    );
  }

  return (
    <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-5 space-y-4">
        <h2 className="font-black text-gray-900 text-lg">{form.title}</h2>
        {form.description && (
          <p className="text-sm text-gray-600">{form.description}</p>
        )}
        <form onSubmit={handleSubmit} className="space-y-3">
          {children.length > 0 && (
            <div className="space-y-1">
              <label className="text-sm font-semibold text-gray-700">
                Child
              </label>
              <select
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              >
                {children.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="space-y-1">
            <label className="text-sm font-semibold text-gray-700">
              Response
            </label>
            <div className="flex gap-3">
              {(["approved", "declined"] as const).map((v) => (
                <label
                  key={v}
                  className="flex items-center gap-2 cursor-pointer"
                >
                  <input
                    type="radio"
                    name="response"
                    value={v}
                    checked={response === v}
                    onChange={() => setResponse(v)}
                    className="accent-emerald-500"
                  />
                  <span className="text-sm capitalize">{v}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="space-y-1">
            <label className="text-sm font-semibold text-gray-700">
              Full Name (Signature)
            </label>
            <input
              type="text"
              value={signature}
              onChange={(e) => setSignature(e.target.value)}
              placeholder="Your full name"
              maxLength={100}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400"
              required
            />
          </div>
          <div className="space-y-1">
            <label className="text-sm font-semibold text-gray-700">
              Notes{" "}
              <span className="text-gray-400 font-normal">(optional)</span>
            </label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
              maxLength={500}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-emerald-400"
            />
          </div>
          <div className="flex gap-2 pt-1">
            <button
              type="submit"
              disabled={isPending}
              className="flex-1 bg-emerald-500 text-white text-sm font-semibold rounded-xl py-2.5 hover:bg-emerald-600 transition disabled:opacity-60 cursor-pointer"
            >
              {isPending ? "Submitting…" : "Submit Response"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm text-gray-500 border border-gray-200 rounded-xl hover:bg-gray-50 transition"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Pending Forms ─────────────────────────────────────────────────────────────

function PendingForms() {
  const { data: forms = [], isLoading } = useParentForms();
  const [signing, setSigning] = useState<PermissionForm | null>(null);

  const pending = forms.filter((f) => f.status === "active" && !f.my_response);

  if (isLoading) {
    return (
      <div className="p-4 space-y-3">
        {[1, 2].map((i) => (
          <div key={i} className="h-24 bg-gray-100 rounded-2xl animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="bg-linear-to-br from-violet-600 to-purple-800 rounded-2xl p-5 text-white relative overflow-hidden">
          <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-10 pointer-events-none">
            <FileCheck className="w-36 h-36 absolute -inset-e-4 -top-4" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <FileCheck className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">Pending Forms</h1>
              <p className="text-violet-200 text-xs">
                {pending.length} form{pending.length !== 1 ? "s" : ""} awaiting
                signature
              </p>
            </div>
          </div>
        </div>
        {pending.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-violet-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-violet-100 flex items-center justify-center">
              <ClipboardList className="w-7 h-7 text-violet-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              All forms signed — nothing pending
            </p>
            <p className="text-xs text-gray-400">You're all caught up</p>
          </div>
        ) : (
          <div className="space-y-3">
            {pending.map((f) => (
              <div
                key={f.id}
                className="bg-white rounded-2xl border border-violet-100 shadow-sm overflow-hidden hover:shadow-md transition-all"
              >
                <div className="h-1 bg-violet-400" />
                <div className="p-4 flex items-start justify-between gap-3">
                  <div className="space-y-1 flex-1 min-w-0">
                    <p className="font-semibold text-gray-800 text-sm">
                      {f.title}
                    </p>
                    {f.description && (
                      <p className="text-xs text-gray-500 line-clamp-2">
                        {f.description}
                      </p>
                    )}
                    {f.due_date && (
                      <p className="text-xs text-rose-500">Due: {f.due_date}</p>
                    )}
                  </div>
                  <button
                    onClick={() => setSigning(f)}
                    className="shrink-0 flex items-center gap-1 bg-violet-500 text-white text-xs font-semibold px-3 py-1.5 rounded-xl hover:bg-violet-600 transition cursor-pointer"
                  >
                    <PenLine className="w-3 h-3" /> Sign
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        {signing && (
          <SignModal form={signing} onClose={() => setSigning(null)} />
        )}
      </div>
    </div>
  );
}

// ── Signed Forms ──────────────────────────────────────────────────────────────

function SignedForms() {
  const { data: responses = [], isLoading } = useParentFormResponses();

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
            <ClipboardList className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">Signed Forms</h1>
            <p className="text-xs text-gray-400">
              {responses.length} response{responses.length !== 1 ? "s" : ""}
            </p>
          </div>
        </div>
        {responses.length === 0 ? (
          <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-emerald-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 flex items-center justify-center">
              <FileCheck className="w-7 h-7 text-emerald-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              No signed forms yet
            </p>
            <p className="text-xs text-gray-400">
              Signed forms will appear here
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {responses.map((r) => (
              <div
                key={r.id}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4 flex items-center gap-3"
              >
                {r.response === "approved" ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-500 shrink-0" />
                ) : (
                  <XCircle className="w-5 h-5 text-red-400 shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <p className="font-semibold text-gray-800 text-sm truncate">
                    {r.form_title ?? "Form"}
                  </p>
                  <p className="text-xs text-gray-500">
                    Signed by {r.signature_name} · {r.student_name ?? ""}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                    r.response === "approved"
                      ? "bg-emerald-100 text-emerald-700"
                      : "bg-red-100 text-red-600"
                  }`}
                >
                  {r.response}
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
  pending: PendingForms,
  signed: SignedForms,
};

export default function ParentForms() {
  const location = useLocation();
  const slug = location.pathname.split("/").pop() ?? "pending";
  const ActiveComponent = componentMap[slug] ?? PendingForms;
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
