import {
  CheckCircle,
  Eye,
  EyeOff,
  History,
  Key,
  Loader2,
  Lock,
  Monitor,
  Save,
  Shield,
  XCircle,
} from "lucide-react";
import { motion } from "motion/react";
import type React from "react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../../components/ErrorState";
import {
  type SecuritySettings,
  useActiveSessions,
  useChangePassword,
  useLoginHistory,
  useRevokeActiveSession,
  useSecuritySettings,
} from "../../../../hooks/admin-school/useSettings";

const defaultSecuritySettings: SecuritySettings = {
  session_timeout_minutes: 30,
  min_password_length: 8,
  require_uppercase: true,
  require_numbers: true,
};

const formatDateTime = (value: string | null) => {
  if (!value) return "Unknown";
  return new Date(value).toLocaleString();
};

export default function Security() {
  const { t } = useTranslation();
  const { data: settings, isLoading, updateSettings, isUpdating, isError } = useSecuritySettings();
  const changePassword = useChangePassword();
  const { data: loginHistory, isLoading: historyLoading } = useLoginHistory();
  const { data: sessions, isLoading: sessionsLoading } = useActiveSessions();
  const revokeSession = useRevokeActiveSession();
  const [activeTab, setActiveTab] = useState<"access" | "passwords" | "sessions" | "history">(
    "access",
  );
  const [formData, setFormData] = useState<SecuritySettings>(defaultSecuritySettings);
  const [pwForm, setPwForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  useEffect(() => {
    if (settings) {
      setFormData(settings);
    }
  }, [settings]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();

    if (formData.session_timeout_minutes < 5 || formData.session_timeout_minutes > 1440) {
      toast.error(
        t("settings.session_timeout_range") || "Session timeout must be between 5 and 1440 minutes",
      );
      return;
    }

    if (formData.min_password_length < 8 || formData.min_password_length > 32) {
      toast.error("Minimum password length must be between 8 and 32.");
      return;
    }

    updateSettings(formData);
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();

    if (pwForm.newPassword.length < formData.min_password_length) {
      toast.error(`Password must be at least ${formData.min_password_length} characters.`);
      return;
    }

    if (formData.require_uppercase && !/[A-Z]/.test(pwForm.newPassword)) {
      toast.error("Password must include at least one uppercase letter.");
      return;
    }

    if (formData.require_numbers && !/\d/.test(pwForm.newPassword)) {
      toast.error("Password must include at least one number.");
      return;
    }

    if (pwForm.newPassword !== pwForm.confirmPassword) {
      toast.error(t("settings.passwords_no_match") || "Passwords do not match");
      return;
    }

    changePassword.mutate(
      {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      },
      {
        onSuccess: () =>
          setPwForm({
            currentPassword: "",
            newPassword: "",
            confirmPassword: "",
          }),
      },
    );
  };

  if (isLoading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[#1e3a5f]" />
      </div>
    );
  }

  if (isError) {
    return <ErrorState />;
  }

  const renderContent = () => {
    switch (activeTab) {
      case "passwords":
        return (
          <>
            <h1 className="mb-2 shrink-0 text-2xl font-black text-gray-900">
              {t("settings.password_settings") || "Password Settings"}
            </h1>
            <p className="mb-6 shrink-0 text-sm text-gray-500">
              Change your password and define the password requirements enforced across school
              accounts.
            </p>

            <div className="mb-6 rounded-2xl border border-gray-100 p-6">
              <h3 className="mb-4 flex items-center gap-2 font-bold text-gray-900">
                <Key className="h-4 w-4 text-indigo-500" />
                {t("settings.change_password") || "Change Password"}
              </h3>
              <form onSubmit={handleChangePassword} className="max-w-md space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="security-current-password"
                    className="text-sm font-medium text-gray-700"
                  >
                    {t("settings.current_password") || "Current Password"}
                  </label>
                  <div className="relative">
                    <input
                      id="security-current-password"
                      type={showCurrent ? "text" : "password"}
                      value={pwForm.currentPassword}
                      onChange={(e) =>
                        setPwForm((current) => ({
                          ...current,
                          currentPassword: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-gray-200 px-4 py-2.5 pe-10 outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrent((current) => !current)}
                      className="absolute inset-e-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      aria-label={
                        showCurrent
                          ? t("settings.hide_current_password", "Hide current password")
                          : t("settings.show_current_password", "Show current password")
                      }
                    >
                      {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="security-new-password"
                    className="text-sm font-medium text-gray-700"
                  >
                    {t("settings.new_password") || "New Password"}
                  </label>
                  <div className="relative">
                    <input
                      id="security-new-password"
                      type={showNew ? "text" : "password"}
                      value={pwForm.newPassword}
                      onChange={(e) =>
                        setPwForm((current) => ({
                          ...current,
                          newPassword: e.target.value,
                        }))
                      }
                      className="w-full rounded-xl border border-gray-200 px-4 py-2.5 pe-10 outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew((current) => !current)}
                      className="absolute inset-e-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                      aria-label={
                        showNew
                          ? t("settings.hide_new_password", "Hide new password")
                          : t("settings.show_new_password", "Show new password")
                      }
                    >
                      {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="security-confirm-password"
                    className="text-sm font-medium text-gray-700"
                  >
                    {t("settings.confirm_password") || "Confirm Password"}
                  </label>
                  <input
                    id="security-confirm-password"
                    type="password"
                    value={pwForm.confirmPassword}
                    onChange={(e) =>
                      setPwForm((current) => ({
                        ...current,
                        confirmPassword: e.target.value,
                      }))
                    }
                    className="w-full rounded-xl border border-gray-200 px-4 py-2.5 outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <button
                  type="submit"
                  disabled={
                    changePassword.isPending || !pwForm.currentPassword || !pwForm.newPassword
                  }
                  className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-white shadow-lg shadow-indigo-500/25 transition-all hover:bg-indigo-700 disabled:opacity-50"
                >
                  {changePassword.isPending ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Key className="h-4 w-4" />
                  )}
                  {t("settings.change_password") || "Change Password"}
                </button>
              </form>
            </div>

            <div className="rounded-2xl border border-gray-100 p-6">
              <div className="mb-4">
                <h3 className="flex items-center gap-2 font-bold text-gray-900">
                  <Shield className="h-4 w-4 text-indigo-500" />
                  Enforced Password Policy
                </h3>
                <p className="mt-1 text-sm text-gray-500">
                  Only supported rules are shown here so the page matches real backend enforcement.
                </p>
              </div>

              <div className="max-w-md space-y-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="security-min-password-length"
                    className="text-sm font-medium text-gray-700"
                  >
                    Minimum Password Length
                  </label>
                  <input
                    id="security-min-password-length"
                    type="number"
                    min={8}
                    max={32}
                    value={formData.min_password_length}
                    onChange={(e) =>
                      setFormData((current) => ({
                        ...current,
                        min_password_length: parseInt(e.target.value, 10) || 8,
                      }))
                    }
                    className="w-full rounded-xl border px-4 py-2 outline-none focus:ring-2 focus:ring-[#1e3a5f]"
                  />
                </div>

                <div className="flex items-center justify-between rounded-xl bg-gray-50 p-3">
                  <span className="text-sm font-medium text-gray-700">
                    Require Uppercase Letter
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((current) => ({
                        ...current,
                        require_uppercase: !current.require_uppercase,
                      }))
                    }
                    className={`relative h-6 w-11 rounded-full transition-colors ${formData.require_uppercase ? "bg-emerald-500" : "bg-gray-300"}`}
                  >
                    <div
                      className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all"
                      style={{
                        left: formData.require_uppercase ? "22px" : "2px",
                      }}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-xl bg-gray-50 p-3">
                  <span className="text-sm font-medium text-gray-700">Require Numbers</span>
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((current) => ({
                        ...current,
                        require_numbers: !current.require_numbers,
                      }))
                    }
                    className={`relative h-6 w-11 rounded-full transition-colors ${formData.require_numbers ? "bg-emerald-500" : "bg-gray-300"}`}
                  >
                    <div
                      className="absolute top-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-all"
                      style={{
                        left: formData.require_numbers ? "22px" : "2px",
                      }}
                    />
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => handleSubmit()}
                disabled={isUpdating}
                className="flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2 text-white shadow-lg shadow-indigo-500/25 transition-all hover:bg-indigo-700 disabled:opacity-50"
              >
                {isUpdating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Save className="h-4 w-4" />
                )}
                {t("common.save")}
              </button>
            </div>
          </>
        );

      case "sessions":
        return (
          <>
            <h1 className="mb-2 shrink-0 text-2xl font-black text-gray-900">Active Sessions</h1>
            <p className="mb-6 shrink-0 text-sm text-gray-500">
              Review every school-scoped session and revoke anything that no longer belongs.
            </p>

            {sessionsLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-[#1e3a5f]" />
              </div>
            ) : !sessions?.length ? (
              <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                <Monitor className="mb-2 h-10 w-10" />
                <p className="text-sm">No active sessions found</p>
              </div>
            ) : (
              <div className="space-y-3">
                {sessions.map((session) => {
                  const lastActivity = session.last_seen_at ?? session.created_at;
                  const displayName = session.user_name ?? session.user_email ?? "Unknown user";

                  return (
                    <div
                      key={session.id}
                      className="rounded-2xl border border-gray-100 bg-gray-50/70 p-4"
                    >
                      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-[0.14em] ${
                                session.is_current_session || session.status === "active"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : session.status === "expired"
                                    ? "bg-amber-50 text-amber-700"
                                    : "bg-slate-100 text-slate-600"
                              }`}
                            >
                              {session.is_current_session ? "Current" : session.status}
                            </span>
                            <span className="text-xs font-semibold uppercase tracking-[0.14em] text-slate-400">
                              {formatDateTime(lastActivity)}
                            </span>
                          </div>

                          <p className="mt-3 text-sm font-bold text-slate-900">{displayName}</p>
                          <div className="mt-2 space-y-1 text-sm text-slate-600">
                            <p>{session.user_role}</p>
                            <p>IP: {session.ip_address || "Unknown"}</p>
                            <p>Device: {session.user_agent || "Unknown device"}</p>
                            <p>Created: {formatDateTime(session.created_at)}</p>
                            <p>Last active: {formatDateTime(lastActivity)}</p>
                          </div>
                        </div>

                        {session.is_current_session ? (
                          <span className="text-xs font-black uppercase tracking-[0.16em] text-emerald-600">
                            This device
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => revokeSession.mutate(session.id)}
                            disabled={
                              revokeSession.isPending && revokeSession.variables === session.id
                            }
                            className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-bold text-rose-600 transition hover:bg-rose-100 disabled:opacity-50"
                          >
                            {revokeSession.isPending && revokeSession.variables === session.id
                              ? "Revoking..."
                              : "Revoke"}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </>
        );

      case "history":
        return (
          <>
            <h1 className="mb-2 shrink-0 text-2xl font-black text-gray-900">
              {t("settings.login_history") || "Login History"}
            </h1>
            <p className="mb-6 shrink-0 text-sm text-gray-500">
              {t("settings.login_history_desc") || "Recent authentication events for your school."}
            </p>

            {historyLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-[#1e3a5f]" />
              </div>
            ) : !loginHistory?.length ? (
              <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                <History className="mb-2 h-10 w-10" />
                <p className="text-sm">
                  {t("settings.no_login_history") || "No login history found"}
                </p>
              </div>
            ) : (
              <div className="overflow-auto rounded-2xl border border-gray-100">
                <table className="w-full text-start">
                  <thead className="sticky top-0 bg-gray-50/50">
                    <tr>
                      <th className="border-b border-gray-100 px-5 py-3 text-xs font-semibold uppercase text-gray-500">
                        {t("common.action") || "Action"}
                      </th>
                      <th className="border-b border-gray-100 px-5 py-3 text-xs font-semibold uppercase text-gray-500">
                        {t("common.details") || "Details"}
                      </th>
                      <th className="border-b border-gray-100 px-5 py-3 text-xs font-semibold uppercase text-gray-500">
                        IP
                      </th>
                      <th className="border-b border-gray-100 px-5 py-3 text-xs font-semibold uppercase text-gray-500">
                        {t("common.date") || "Date"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {loginHistory.map((entry) => (
                      <tr key={entry.id} className="transition-colors hover:bg-gray-50/50">
                        <td className="px-5 py-3">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-medium ${
                              entry.action === "LOGIN"
                                ? "text-emerald-600"
                                : entry.action === "LOGIN_FAILED"
                                  ? "text-red-500"
                                  : "text-gray-500"
                            }`}
                          >
                            {entry.action === "LOGIN" ? (
                              <CheckCircle className="h-3.5 w-3.5" />
                            ) : entry.action === "LOGIN_FAILED" ? (
                              <XCircle className="h-3.5 w-3.5" />
                            ) : null}
                            {entry.action}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-sm text-gray-600">{entry.details || "-"}</td>
                        <td className="px-5 py-3 font-mono text-sm text-gray-500">
                          {entry.ip_address || "-"}
                        </td>
                        <td className="px-5 py-3 text-sm text-gray-500">
                          {new Date(entry.created_at).toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </>
        );

      default:
        return (
          <>
            <h1 className="mb-2 shrink-0 text-2xl md:text-3xl font-black text-gray-900">
              {t("settings.security_title") || "Security"}
            </h1>
            <p className="mb-6 shrink-0 text-sm text-gray-500 md:text-base xl:text-lg">
              Configure the school-wide rules that are currently enforced by the auth and session
              system.
            </p>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <label
                  htmlFor="security-session-timeout"
                  className="text-sm font-medium text-gray-700"
                >
                  {t("settings.session_timeout") || "Session Timeout (Minutes)"}
                </label>
                <input
                  id="security-session-timeout"
                  type="number"
                  min={5}
                  max={1440}
                  value={formData.session_timeout_minutes}
                  onChange={(e) =>
                    setFormData((current) => ({
                      ...current,
                      session_timeout_minutes: parseInt(e.target.value, 10) || 30,
                    }))
                  }
                  className="w-full rounded-xl border px-4 py-2 outline-none focus:ring-2 focus:ring-[#1e3a5f]"
                />
                <p className="text-xs text-gray-400">
                  Automatically expire a session after this much inactivity while keeping the
                  environment-level token lifetime as the absolute maximum.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-xl bg-indigo-50 p-4 text-center">
                  <p className="text-2xl font-bold text-indigo-700">
                    {formData.min_password_length}
                  </p>
                  <p className="mt-1 text-xs text-indigo-500">Min length</p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-4 text-center">
                  <p className="text-2xl font-bold text-emerald-700">
                    {formData.require_uppercase ? "On" : "Off"}
                  </p>
                  <p className="mt-1 text-xs text-emerald-500">Uppercase</p>
                </div>
                <div className="rounded-xl bg-amber-50 p-4 text-center">
                  <p className="text-2xl font-bold text-amber-700">
                    {formData.require_numbers ? "On" : "Off"}
                  </p>
                  <p className="mt-1 text-xs text-amber-500">Numbers</p>
                </div>
                <div className="rounded-xl bg-purple-50 p-4 text-center">
                  <p className="text-2xl font-bold text-purple-700">
                    {formData.session_timeout_minutes}m
                  </p>
                  <p className="mt-1 text-xs text-purple-500">Idle timeout</p>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2 text-white shadow-lg shadow-indigo-500/25 transition-all hover:bg-indigo-700 disabled:opacity-50"
                >
                  {isUpdating ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  {t("common.save")}
                </button>
              </div>
            </form>
          </>
        );
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex flex-1 flex-col gap-4 px-1 sm:px-2 md:px-4"
    >
      <div className="flex shrink-0 items-center gap-2 overflow-x-auto">
        {(
          [
            { key: "access", icon: Shield, label: "Access" },
            { key: "passwords", icon: Lock, label: "Passwords" },
            { key: "sessions", icon: Monitor, label: "Sessions" },
            { key: "history", icon: History, label: "History" },
          ] as const
        ).map((tab) => (
          <button
            type="button"
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 whitespace-nowrap rounded-full px-4 py-2 text-sm font-medium transition-all ${
              activeTab === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "border border-gray-200 bg-white text-gray-600 hover:bg-gray-100"
            }`}
          >
            <tab.icon className="h-4 w-4" />
            {tab.label}
          </button>
        ))}
      </div>

      <div className="flex flex-1 flex-col overflow-y-auto rounded-2xl border border-gray-100 bg-white p-6 shadow-sm md:p-8">
        {renderContent()}
      </div>
    </motion.div>
  );
}
