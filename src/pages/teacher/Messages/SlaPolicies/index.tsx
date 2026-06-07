import {
  AlertCircle,
  ClipboardList,
  Edit3,
  Loader2,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import { v4 as uuidv4 } from "uuid";
import ConfirmModal from "../../../../components/ConfirmModal";
import {
  teacherSlaPoliciesPreferenceDefaults,
  teacherSlaPolicyPriorities,
  teacherSlaPolicyResponseTimes,
  type TeacherSlaPoliciesPreference,
  type TeacherSlaPolicy,
  type TeacherSlaPolicyPriority,
  type TeacherSlaPolicyResponseTime,
} from "../../../../../shared/teacher-message-preferences";
import {
  useTeacherSlaPolicies,
  useUpdateTeacherSlaPolicies,
} from "../../../../hooks/teacher/useTeacherSlaPolicies";

type Tab = "active" | "create" | "escalation";

interface PolicyForm {
  name: string;
  responseTime: TeacherSlaPolicyResponseTime;
  priority: TeacherSlaPolicyPriority;
}

const emptyForm: PolicyForm = {
  name: "",
  responseTime: "24h",
  priority: "normal",
};

const priorityClasses: Record<TeacherSlaPolicyPriority, string> = {
  low: "text-slate-600",
  normal: "text-gray-600",
  high: "text-red-600",
  critical: "text-red-700",
};

function clonePreferences(
  preferences: TeacherSlaPoliciesPreference,
): TeacherSlaPoliciesPreference {
  return {
    policies: preferences.policies.map((policy) => ({ ...policy })),
    escalationRules: { ...preferences.escalationRules },
  };
}

export default function SlaPolicies() {
  const { t } = useTranslation();
  const {
    data: savedPreferences,
    isError,
    isFetching,
    isLoading,
    refetch,
  } = useTeacherSlaPolicies();
  const updatePolicies = useUpdateTeacherSlaPolicies();
  const [preferences, setPreferences] = useState<TeacherSlaPoliciesPreference>(
    clonePreferences(teacherSlaPoliciesPreferenceDefaults),
  );
  const [tab, setTab] = useState<Tab>("active");
  const [form, setForm] = useState<PolicyForm>(emptyForm);
  const [editId, setEditId] = useState<string | null>(null);
  const [policyToDelete, setPolicyToDelete] = useState<TeacherSlaPolicy | null>(
    null,
  );

  useEffect(() => {
    if (savedPreferences) {
      setPreferences(clonePreferences(savedPreferences));
    }
  }, [savedPreferences]);

  function persistPreferences(
    nextPreferences: TeacherSlaPoliciesPreference,
    successMessage: string,
    onSuccess?: () => void,
  ) {
    updatePolicies.mutate(nextPreferences, {
      onSuccess: (updated) => {
        setPreferences(clonePreferences(updated));
        toast.success(successMessage);
        onSuccess?.();
      },
      onError: () =>
        toast.error(
          t(
            "teacher.messages.slaPolicies.saveError",
            "Failed to save SLA policies",
          ),
        ),
    });
  }

  function submitPolicy() {
    const name = form.name.trim();

    if (!name) {
      toast.error(
        t(
          "teacher.messages.slaPolicies.nameRequired",
          "Policy name required",
        ),
      );
      return;
    }

    const nextPolicies = editId
      ? preferences.policies.map((policy) =>
          policy.id === editId
            ? {
                ...policy,
                name,
                responseTime: form.responseTime,
                priority: form.priority,
              }
            : policy,
        )
      : [
          ...preferences.policies,
          {
            id: uuidv4(),
            name,
            responseTime: form.responseTime,
            priority: form.priority,
          },
        ];
    const nextPreferences: TeacherSlaPoliciesPreference = {
      ...preferences,
      policies: nextPolicies,
    };

    persistPreferences(
      nextPreferences,
      editId
        ? t("teacher.messages.slaPolicies.updated", "Policy updated")
        : t("teacher.messages.slaPolicies.created", "Policy created"),
      () => {
        setEditId(null);
        setForm(emptyForm);
        setTab("active");
      },
    );
  }

  function deletePolicy() {
    if (!policyToDelete) return;

    const nextPreferences: TeacherSlaPoliciesPreference = {
      ...preferences,
      policies: preferences.policies.filter(
        (policy) => policy.id !== policyToDelete.id,
      ),
    };

    persistPreferences(
      nextPreferences,
      t("teacher.messages.slaPolicies.deleted", "Policy deleted"),
      () => setPolicyToDelete(null),
    );
  }

  function startEdit(policy: TeacherSlaPolicy) {
    setEditId(policy.id);
    setForm({
      name: policy.name,
      responseTime: policy.responseTime,
      priority: policy.priority,
    });
    setTab("create");
  }

  function cancelEdit() {
    setEditId(null);
    setForm(emptyForm);
    setTab("active");
  }

  function updateEscalationRule(
    key: keyof TeacherSlaPoliciesPreference["escalationRules"],
    value: boolean,
  ) {
    const nextPreferences: TeacherSlaPoliciesPreference = {
      ...preferences,
      escalationRules: {
        ...preferences.escalationRules,
        [key]: value,
      },
    };

    persistPreferences(
      nextPreferences,
      t("teacher.messages.slaPolicies.ruleUpdated", "Rule updated"),
    );
  }

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-indigo-500" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <div className="w-full max-w-md rounded-2xl border border-red-100 bg-white p-6 text-center shadow-sm">
          <AlertCircle className="mx-auto h-8 w-8 text-red-500" />
          <h1 className="mt-3 text-sm font-bold text-gray-900">
            {t(
              "teacher.messages.slaPolicies.errorTitle",
              "SLA policies unavailable",
            )}
          </h1>
          <p className="mt-1 text-xs text-gray-500">
            {t(
              "teacher.messages.slaPolicies.errorDescription",
              "Your response-time policies could not be loaded right now.",
            )}
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
          >
            {isFetching ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <RotateCcw className="h-4 w-4" />
            )}
            {t("common.retry", "Retry")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full overflow-y-auto p-3 md:p-4 xl:p-6"
    >
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500 shadow-sm">
            <ClipboardList className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              {t("teacher.messages.slaPolicies.title", "SLA Policies")}
            </h1>
            <p className="text-xs text-gray-400">
              {t(
                "teacher.messages.slaPolicies.subtitle",
                "Response time commitments",
              )}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          {(["active", "create", "escalation"] as Tab[]).map((item) => {
            const label =
              item === "create"
                ? editId
                  ? t("teacher.messages.slaPolicies.editPolicy", "Edit Policy")
                  : t(
                      "teacher.messages.slaPolicies.createPolicy",
                      "Create Policy",
                    )
                : item === "escalation"
                  ? t(
                      "teacher.messages.slaPolicies.escalationRules",
                      "Escalation Rules",
                    )
                  : t(
                      "teacher.messages.slaPolicies.activePolicies",
                      "Active Policies",
                    );

            return (
              <button
                key={item}
                type="button"
                onClick={() => setTab(item)}
                className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors ${tab === item ? "bg-indigo-600 text-white" : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-50"}`}
              >
                {label}
              </button>
            );
          })}
        </div>

        <div className="rounded-2xl border border-gray-100 bg-white p-6 shadow-sm">
          {tab === "active" && (
            <div className="space-y-3">
              {preferences.policies.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-12">
                  <ClipboardList className="h-10 w-10 text-gray-200" />
                  <p className="text-sm text-gray-400">
                    {t(
                      "teacher.messages.slaPolicies.empty",
                      "No policies yet",
                    )}
                  </p>
                </div>
              ) : (
                preferences.policies.map((policy) => (
                  <div
                    key={policy.id}
                    className="group flex items-center justify-between gap-3 rounded-xl border border-gray-100 p-3 transition-colors hover:bg-gray-50"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-gray-800">
                        {policy.name}
                      </p>
                      <p className="mt-0.5 text-xs text-gray-500">
                        {t("teacher.messages.slaPolicies.response", "Response")}
                        : {policy.responseTime}{" "}
                        <span aria-hidden="true">/</span>{" "}
                        {t("teacher.messages.slaPolicies.priority", "Priority")}
                        :{" "}
                        <span
                          className={`font-semibold ${priorityClasses[policy.priority]}`}
                        >
                          {policy.priority}
                        </span>
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="rounded-lg bg-green-100 px-2 py-0.5 text-xs font-semibold text-green-700">
                        {t("teacher.messages.slaPolicies.active", "Active")}
                      </span>
                      <button
                        type="button"
                        onClick={() => startEdit(policy)}
                        disabled={updatePolicies.isPending}
                        aria-label={t(
                          "teacher.messages.slaPolicies.editPolicyNamed",
                          "Edit {{name}}",
                          { name: policy.name },
                        )}
                        className="rounded-lg p-1.5 text-gray-400 opacity-100 transition-all hover:bg-white hover:text-amber-600 disabled:opacity-50 sm:opacity-0 sm:group-hover:opacity-100"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPolicyToDelete(policy)}
                        disabled={updatePolicies.isPending}
                        aria-label={t(
                          "teacher.messages.slaPolicies.deletePolicyNamed",
                          "Delete {{name}}",
                          { name: policy.name },
                        )}
                        className="rounded-lg p-1.5 text-gray-400 opacity-100 transition-all hover:bg-red-50 hover:text-red-600 disabled:opacity-50 sm:opacity-0 sm:group-hover:opacity-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
              <button
                type="button"
                onClick={() => {
                  setEditId(null);
                  setForm(emptyForm);
                  setTab("create");
                }}
                disabled={updatePolicies.isPending}
                className="flex w-full items-center justify-center gap-2 rounded-xl border-2 border-dashed border-gray-200 py-2.5 text-sm text-gray-400 transition-colors hover:border-indigo-300 hover:text-indigo-500 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                {t("teacher.messages.slaPolicies.newPolicy", "New Policy")}
              </button>
            </div>
          )}

          {tab === "create" && (
            <div className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500">
                  {t(
                    "teacher.messages.slaPolicies.policyName",
                    "Policy Name",
                  )}
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500">
                    {t(
                      "teacher.messages.slaPolicies.responseTime",
                      "Response Time",
                    )}
                  </label>
                  <select
                    value={form.responseTime}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        responseTime: event.target
                          .value as TeacherSlaPolicyResponseTime,
                      }))
                    }
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {teacherSlaPolicyResponseTimes.map((responseTime) => (
                      <option key={responseTime} value={responseTime}>
                        {responseTime}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wider text-gray-500">
                    {t("teacher.messages.slaPolicies.priority", "Priority")}
                  </label>
                  <select
                    value={form.priority}
                    onChange={(event) =>
                      setForm((current) => ({
                        ...current,
                        priority: event.target
                          .value as TeacherSlaPolicyPriority,
                      }))
                    }
                    className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    {teacherSlaPolicyPriorities.map((priority) => (
                      <option key={priority} value={priority}>
                        {priority}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={submitPolicy}
                  disabled={updatePolicies.isPending}
                  className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
                >
                  {updatePolicies.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Plus className="h-4 w-4" />
                  )}
                  {editId
                    ? t(
                        "teacher.messages.slaPolicies.updatePolicy",
                        "Update Policy",
                      )
                    : t(
                        "teacher.messages.slaPolicies.createPolicy",
                        "Create Policy",
                      )}
                </button>
                {editId && (
                  <button
                    type="button"
                    onClick={cancelEdit}
                    disabled={updatePolicies.isPending}
                    className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-semibold text-gray-600 transition-colors hover:bg-gray-50 disabled:opacity-50"
                  >
                    {t("common.cancel", "Cancel")}
                  </button>
                )}
              </div>
            </div>
          )}

          {tab === "escalation" && (
            <div className="space-y-3">
              <p className="text-sm text-gray-500">
                {t(
                  "teacher.messages.slaPolicies.escalationDescription",
                  "Rules that trigger escalation when SLA thresholds are breached.",
                )}
              </p>
              {(
                [
                  {
                    key: "escalateDeptHead",
                    label: t(
                      "teacher.messages.slaPolicies.escalateDeptHead",
                      "Escalate to department head after 48h",
                    ),
                  },
                  {
                    key: "autoAssignUrgent",
                    label: t(
                      "teacher.messages.slaPolicies.autoAssignUrgent",
                      "Auto-assign urgent messages to available staff",
                    ),
                  },
                ] as Array<{
                  key: keyof TeacherSlaPoliciesPreference["escalationRules"];
                  label: string;
                }>
              ).map((rule) => (
                <label
                  key={rule.key}
                  className="flex items-center gap-3 rounded-xl border border-gray-100 p-3 hover:bg-gray-50"
                >
                  <input
                    type="checkbox"
                    checked={preferences.escalationRules[rule.key]}
                    disabled={updatePolicies.isPending}
                    onChange={(event) =>
                      updateEscalationRule(rule.key, event.target.checked)
                    }
                    className="h-4 w-4 rounded text-indigo-600 disabled:opacity-50"
                  />
                  <span className="text-sm text-gray-700">{rule.label}</span>
                </label>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        isOpen={Boolean(policyToDelete)}
        title={t(
          "teacher.messages.slaPolicies.deleteTitle",
          "Delete SLA policy",
        )}
        message={t(
          "teacher.messages.slaPolicies.deleteMessage",
          "This removes {{name}} from your response-time policies.",
          { name: policyToDelete?.name ?? "" },
        )}
        confirmLabel={t("common.delete", "Delete")}
        loading={updatePolicies.isPending}
        onConfirm={deletePolicy}
        onCancel={() => setPolicyToDelete(null)}
      />
    </motion.div>
  );
}
