import { ClipboardList, Edit3, Loader2, Plus, Trash2 } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  useSaveUserPreferences,
  useUserPreferences,
} from "../../../../hooks/useUserPreferences";

type Tab = "active" | "create" | "escalation";

interface Policy {
  id: string;
  name: string;
  responseTime: string;
  priority: string;
}

interface EscalationRules {
  escalateDeptHead: boolean;
  autoAssignUrgent: boolean;
}

interface SlaData {
  policies: Policy[];
  escalationRules: EscalationRules;
}

const seedPolicies: Policy[] = [
  {
    id: "default_1",
    name: "Standard Response",
    responseTime: "24h",
    priority: "normal",
  },
  {
    id: "default_2",
    name: "Urgent Escalation",
    responseTime: "2h",
    priority: "high",
  },
];

const defaultRules: EscalationRules = {
  escalateDeptHead: true,
  autoAssignUrgent: true,
};

export default function SlaPolicies() {
  const { data: savedData, isLoading: loadingPrefs } =
    useUserPreferences<SlaData>("teacher_sla_policies");
  const savePoliciesMutation = useSaveUserPreferences("teacher_sla_policies");

  const [tab, setTab] = useState<Tab>("active");
  const [policies, setPolicies] = useState<Policy[]>(seedPolicies);
  const [form, setForm] = useState({
    name: "",
    responseTime: "24h",
    priority: "normal",
  });
  const [editId, setEditId] = useState<string | null>(null);
  const [rules, setRules] = useState<EscalationRules>(defaultRules);

  useEffect(() => {
    if (savedData) {
      if (savedData.policies) setPolicies(savedData.policies);
      if (savedData.escalationRules) setRules(savedData.escalationRules);
    }
  }, [savedData]);

  const persistAll = (
    updatedPolicies: Policy[],
    updatedRules: EscalationRules,
  ) => {
    setPolicies(updatedPolicies);
    setRules(updatedRules);
    savePoliciesMutation.mutate(
      { policies: updatedPolicies, escalationRules: updatedRules },
      { onError: () => toast.error("Failed to save SLA data") },
    );
  };

  const addPolicy = () => {
    if (!form.name) {
      toast.error("Policy name required");
      return;
    }
    let updated: Policy[];
    if (editId) {
      updated = policies.map((p) => (p.id === editId ? { ...p, ...form } : p));
      setEditId(null);
      toast.success("Policy updated");
    } else {
      updated = [...policies, { ...form, id: Date.now().toString() }];
      toast.success("Policy created");
    }
    persistAll(updated, rules);
    setForm({ name: "", responseTime: "24h", priority: "normal" });
    setTab("active");
  };

  const deletePolicy = (id: string) => {
    const updated = policies.filter((p) => p.id !== id);
    persistAll(updated, rules);
    toast.success("Policy deleted");
  };

  const startEdit = (p: Policy) => {
    setEditId(p.id);
    setForm({
      name: p.name,
      responseTime: p.responseTime,
      priority: p.priority,
    });
    setTab("create");
  };

  if (loadingPrefs) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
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
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500 flex items-center justify-center shadow-sm">
            <ClipboardList className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">SLA Policies</h1>
            <p className="text-xs text-gray-400">Response time commitments</p>
          </div>
        </div>

        <div className="flex gap-2">
          {(["active", "create", "escalation"] as Tab[]).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors cursor-pointer ${tab === t ? "bg-indigo-600 text-white" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"}`}
            >
              {t === "create"
                ? editId
                  ? "Edit Policy"
                  : "Create Policy"
                : t === "escalation"
                  ? "Escalation Rules"
                  : "Active Policies"}
            </button>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          {tab === "active" && (
            <div className="space-y-3">
              {policies.length === 0 ? (
                <div className="flex flex-col items-center py-12 gap-2">
                  <ClipboardList className="w-10 h-10 text-gray-200" />
                  <p className="text-sm text-gray-400">No policies yet</p>
                </div>
              ) : (
                policies.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between p-3 border border-gray-100 rounded-xl hover:bg-gray-50 group"
                  >
                    <div>
                      <p className="text-sm font-semibold text-gray-800">
                        {p.name}
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        Response: {p.responseTime} · Priority:{" "}
                        <span
                          className={`font-semibold ${p.priority === "high" || p.priority === "critical" ? "text-red-600" : "text-gray-600"}`}
                        >
                          {p.priority}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-1">
                      <span className="px-2 py-0.5 rounded-lg bg-green-100 text-green-700 text-xs font-semibold">
                        Active
                      </span>
                      <button
                        onClick={() => startEdit(p)}
                        className="p-1.5 opacity-0 group-hover:opacity-100 hover:bg-white rounded-lg text-gray-400 hover:text-amber-600 transition-all cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => deletePolicy(p.id)}
                        className="p-1.5 opacity-0 group-hover:opacity-100 hover:bg-red-50 rounded-lg text-gray-400 hover:text-red-600 transition-all cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
              <button
                onClick={() => setTab("create")}
                className="w-full flex items-center justify-center gap-2 py-2.5 border-2 border-dashed border-gray-200 text-gray-400 rounded-xl text-sm hover:border-indigo-300 hover:text-indigo-500 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                New Policy
              </button>
            </div>
          )}
          {tab === "create" && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                  Policy Name
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, name: e.target.value }))
                  }
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                    Response Time
                  </label>
                  <select
                    value={form.responseTime}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, responseTime: e.target.value }))
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="1h">1 hour</option>
                    <option value="2h">2 hours</option>
                    <option value="4h">4 hours</option>
                    <option value="8h">8 hours</option>
                    <option value="24h">24 hours</option>
                    <option value="48h">48 hours</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
                    Priority
                  </label>
                  <select
                    value={form.priority}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, priority: e.target.value }))
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="critical">Critical</option>
                  </select>
                </div>
              </div>
              <button
                onClick={addPolicy}
                className="flex items-center gap-2 px-5 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                {editId ? "Update Policy" : "Create Policy"}
              </button>
            </div>
          )}
          {tab === "escalation" && (
            <div className="space-y-3">
              <p className="text-sm text-gray-500">
                Rules that trigger escalation when SLA thresholds are breached.
              </p>
              {[
                {
                  key: "escalateDeptHead" as const,
                  label: "Escalate to department head after 48h",
                },
                {
                  key: "autoAssignUrgent" as const,
                  label: "Auto-assign urgent messages to available staff",
                },
              ].map((rule) => (
                <label
                  key={rule.key}
                  className="flex items-center gap-3 p-3 border border-gray-100 rounded-xl cursor-pointer hover:bg-gray-50"
                >
                  <input
                    type="checkbox"
                    checked={rules[rule.key]}
                    onChange={(e) => {
                      const updated = {
                        ...rules,
                        [rule.key]: e.target.checked,
                      };
                      persistAll(policies, updated);
                      toast.success("Rule updated");
                    }}
                    className="w-4 h-4 rounded text-indigo-600"
                  />
                  <span className="text-sm text-gray-700">{rule.label}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
