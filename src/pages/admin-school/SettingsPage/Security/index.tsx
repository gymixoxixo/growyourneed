import {
  AlertTriangle,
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
import React, { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../../components/ErrorState";
import {
  useActiveSessions,
  useChangePassword,
  useLoginHistory,
  useSecuritySettings,
} from "../../../../hooks/admin-school/useSettings";

export default function Security() {
  const { t } = useTranslation();
  const {
    data: settings,
    isLoading,
    updateSettings,
    isUpdating,
    isError,
  } = useSecuritySettings();
  const changePassword = useChangePassword();
  const { data: loginHistory, isLoading: historyLoading } = useLoginHistory();
  const { data: sessions } = useActiveSessions();
  const [activeTab, setActiveTab] = useState("access");
  const [formData, setFormData] = useState({
    two_factor_enabled: false,
    password_expiry_days: 90,
    session_timeout_minutes: 30,
    min_password_length: 8,
    require_uppercase: true,
    require_numbers: true,
    max_login_attempts: 5,
    lockout_duration_minutes: 15,
  });
  const [pwForm, setPwForm] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);

  useEffect(() => {
    if (settings) setFormData(settings);
  }, [settings]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      formData.password_expiry_days < 1 ||
      formData.password_expiry_days > 365
    ) {
      toast.error(
        t("settings.password_expiry_range") ||
          "Password expiry must be between 1 and 365 days",
      );
      return;
    }
    if (
      formData.session_timeout_minutes < 5 ||
      formData.session_timeout_minutes > 1440
    ) {
      toast.error(
        t("settings.session_timeout_range") ||
          "Session timeout must be between 5 and 1440 minutes",
      );
      return;
    }
    updateSettings(formData);
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (pwForm.newPassword.length < formData.min_password_length) {
      toast.error(
        `${t("settings.password_min_length") || "Password must be at least"} ${formData.min_password_length} ${t("settings.characters") || "characters"}`,
      );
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

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-[#1e3a5f]" />
      </div>
    );
  if (isError) return <ErrorState />;

  const renderContent = () => {
    switch (activeTab) {
      case "passwords":
        return (
          <>
            <h1 className="text-2xl font-black text-gray-900 mb-2 shrink-0">
              {t("settings.password_settings") || "Password Settings"}
            </h1>
            <p className="text-gray-500 mb-6 text-sm shrink-0">
              {t("settings.password_settings_desc") ||
                "Manage password policies and change your password."}
            </p>

            {/* Change Password */}
            <div className="p-6 border border-gray-100 rounded-2xl mb-6">
              <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                <Key className="w-4 h-4 text-indigo-500" />{" "}
                {t("settings.change_password") || "Change Password"}
              </h3>
              <form
                onSubmit={handleChangePassword}
                className="space-y-4 max-w-md"
              >
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-gray-700">
                    {t("settings.current_password") || "Current Password"}
                  </label>
                  <div className="relative">
                    <input
                      type={showCurrent ? "text" : "password"}
                      value={pwForm.currentPassword}
                      onChange={(e) =>
                        setPwForm((p) => ({
                          ...p,
                          currentPassword: e.target.value,
                        }))
                      }
                      className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none pe-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowCurrent(!showCurrent)}
                      className="absolute inset-e-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {showCurrent ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-gray-700">
                    {t("settings.new_password") || "New Password"}
                  </label>
                  <div className="relative">
                    <input
                      type={showNew ? "text" : "password"}
                      value={pwForm.newPassword}
                      onChange={(e) =>
                        setPwForm((p) => ({
                          ...p,
                          newPassword: e.target.value,
                        }))
                      }
                      className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none pe-10"
                    />
                    <button
                      type="button"
                      onClick={() => setShowNew(!showNew)}
                      className="absolute inset-e-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                    >
                      {showNew ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-gray-700">
                    {t("settings.confirm_password") || "Confirm Password"}
                  </label>
                  <input
                    type="password"
                    value={pwForm.confirmPassword}
                    onChange={(e) =>
                      setPwForm((p) => ({
                        ...p,
                        confirmPassword: e.target.value,
                      }))
                    }
                    className="w-full px-4 py-2.5 border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={
                    changePassword.isPending ||
                    !pwForm.currentPassword ||
                    !pwForm.newPassword
                  }
                  className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-500/25 disabled:opacity-50"
                >
                  {changePassword.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Key className="w-4 h-4" />
                  )}
                  {t("settings.change_password") || "Change Password"}
                </button>
              </form>
            </div>

            {/* Password Policy */}
            <div className="p-6 border border-gray-100 rounded-2xl mb-6">
              <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                <Shield className="w-4 h-4 text-indigo-500" />{" "}
                {t("settings.password_policy") || "Password Policy"}
              </h3>
              <div className="space-y-4 max-w-md">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-gray-700">
                    {t("settings.min_password_length") ||
                      "Minimum Password Length"}
                  </label>
                  <input
                    type="number"
                    min={6}
                    max={32}
                    value={formData.min_password_length}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        min_password_length: parseInt(e.target.value) || 8,
                      }))
                    }
                    className="w-full px-4 py-2 border rounded-xl focus:ring-2 focus:ring-[#1e3a5f] outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-gray-700">
                    {t("settings.password_expiry") || "Password Expiry (Days)"}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={formData.password_expiry_days}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        password_expiry_days: parseInt(e.target.value) || 90,
                      }))
                    }
                    className="w-full px-4 py-2 border rounded-xl focus:ring-2 focus:ring-[#1e3a5f] outline-none"
                  />
                  <p className="text-xs text-gray-400">
                    {t("settings.password_expiry_desc") ||
                      "Users will be required to change their password after this many days."}
                  </p>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                  <span className="text-sm font-medium text-gray-700">
                    {t("settings.require_uppercase") ||
                      "Require Uppercase Letter"}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((p) => ({
                        ...p,
                        require_uppercase: !p.require_uppercase,
                      }))
                    }
                    className={`relative w-11 h-6 rounded-full transition-colors ${formData.require_uppercase ? "bg-emerald-500" : "bg-gray-300"}`}
                  >
                    <div
                      className="absolute top-0.5 w-5 h-5 bg-white rounded-full shadow-sm transition-all"
                      style={{
                        left: formData.require_uppercase ? "22px" : "2px",
                      }}
                    />
                  </button>
                </div>
                <div className="flex items-center justify-between p-3 bg-gray-50 rounded-xl">
                  <span className="text-sm font-medium text-gray-700">
                    {t("settings.require_numbers") || "Require Numbers"}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setFormData((p) => ({
                        ...p,
                        require_numbers: !p.require_numbers,
                      }))
                    }
                    className={`relative w-11 h-6 rounded-full transition-colors ${formData.require_numbers ? "bg-emerald-500" : "bg-gray-300"}`}
                  >
                    <div
                      className="absolute top-0.5 w-5 h-5 bg-white rounded-full shadow-sm transition-all"
                      style={{
                        left: formData.require_numbers ? "22px" : "2px",
                      }}
                    />
                  </button>
                </div>
              </div>
            </div>

            {/* Account Lockout */}
            <div className="p-6 border border-gray-100 rounded-2xl">
              <h3 className="font-bold text-gray-900 mb-4 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" />{" "}
                {t("settings.account_lockout") || "Account Lockout"}
              </h3>
              <div className="space-y-4 max-w-md">
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-gray-700">
                    {t("settings.max_login_attempts") || "Max Login Attempts"}
                  </label>
                  <input
                    type="number"
                    min={3}
                    max={20}
                    value={formData.max_login_attempts}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        max_login_attempts: parseInt(e.target.value) || 5,
                      }))
                    }
                    className="w-full px-4 py-2 border rounded-xl focus:ring-2 focus:ring-[#1e3a5f] outline-none"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium text-gray-700">
                    {t("settings.lockout_duration") ||
                      "Lockout Duration (Minutes)"}
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={formData.lockout_duration_minutes}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        lockout_duration_minutes:
                          parseInt(e.target.value) || 15,
                      }))
                    }
                    className="w-full px-4 py-2 border rounded-xl focus:ring-2 focus:ring-[#1e3a5f] outline-none"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end mt-6">
              <button
                onClick={handleSubmit}
                disabled={isUpdating}
                className="flex items-center gap-2 px-6 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-500/25 disabled:opacity-50"
              >
                {isUpdating ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4" />
                )}
                {t("common.save")}
              </button>
            </div>
          </>
        );
      case "2fa":
        return (
          <>
            <h1 className="text-2xl font-black text-gray-900 mb-2 shrink-0">
              {t("settings.two_factor") || "Two-Factor Authentication"}
            </h1>
            <p className="text-gray-500 mb-6 text-sm shrink-0">
              {t("settings.two_factor_desc") ||
                "Add an extra layer of security to all accounts."}
            </p>

            <div className="flex items-center justify-between p-5 bg-gray-50 rounded-2xl border border-gray-100 mb-6">
              <div className="flex items-center gap-4">
                <div className="p-3 bg-indigo-100 text-indigo-600 rounded-xl">
                  <Shield className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-900">
                    {t("settings.two_factor") || "Two-Factor Authentication"}
                  </h3>
                  <p className="text-sm text-gray-500">
                    {t("settings.two_factor_toggle_desc") ||
                      "Require 2FA for all user accounts."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const v = !formData.two_factor_enabled;
                  setFormData((p) => ({ ...p, two_factor_enabled: v }));
                  updateSettings({ ...formData, two_factor_enabled: v });
                }}
                className={`relative w-12 h-7 rounded-full transition-colors ${formData.two_factor_enabled ? "bg-indigo-600" : "bg-gray-300"}`}
              >
                <div
                  className="absolute top-0.5 w-6 h-6 bg-white rounded-full shadow-sm transition-all"
                  style={{
                    insetInlineStart: formData.two_factor_enabled
                      ? "22px"
                      : "2px",
                  }}
                />
              </button>
            </div>

            {/* Active Sessions */}
            {sessions && sessions.length > 0 && (
              <div className="mt-6">
                <h3 className="font-bold text-gray-900 mb-3 flex items-center gap-2">
                  <Monitor className="w-4 h-4 text-indigo-500" />{" "}
                  {t("settings.active_sessions") || "Active Sessions"}
                </h3>
                <div className="space-y-2">
                  {sessions.map((s, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between p-3 bg-gray-50 rounded-xl text-sm"
                    >
                      <div>
                        <span className="font-medium text-gray-900">
                          {s.name || s.email}
                        </span>
                        <span className="text-gray-400 ms-2">
                          {s.ip_address || ""}
                        </span>
                      </div>
                      <span className="text-xs text-gray-500">
                        {new Date(s.last_login).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        );
      case "history":
        return (
          <>
            <h1 className="text-2xl font-black text-gray-900 mb-2 shrink-0">
              {t("settings.login_history") || "Login History"}
            </h1>
            <p className="text-gray-500 mb-6 text-sm shrink-0">
              {t("settings.login_history_desc") ||
                "Recent authentication events for your school."}
            </p>

            {historyLoading ? (
              <div className="flex items-center justify-center py-12">
                <Loader2 className="w-6 h-6 animate-spin text-[#1e3a5f]" />
              </div>
            ) : !loginHistory?.length ? (
              <div className="flex flex-col items-center justify-center py-12 text-gray-400">
                <History className="w-10 h-10 mb-2" />
                <p className="text-sm">
                  {t("settings.no_login_history") || "No login history found"}
                </p>
              </div>
            ) : (
              <div className="border border-gray-100 rounded-2xl overflow-auto">
                <table className="w-full text-start">
                  <thead className="bg-gray-50/50 sticky top-0">
                    <tr>
                      <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100">
                        {t("common.action") || "Action"}
                      </th>
                      <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100">
                        {t("common.details") || "Details"}
                      </th>
                      <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100">
                        IP
                      </th>
                      <th className="py-3 px-5 text-xs font-semibold text-gray-500 uppercase border-b border-gray-100">
                        {t("common.date") || "Date"}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {loginHistory.map((entry) => (
                      <tr
                        key={entry.id}
                        className="hover:bg-gray-50/50 transition-colors"
                      >
                        <td className="py-3 px-5">
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-medium ${entry.action === "LOGIN" ? "text-emerald-600" : entry.action === "LOGIN_FAILED" ? "text-red-500" : "text-gray-500"}`}
                          >
                            {entry.action === "LOGIN" ? (
                              <CheckCircle className="w-3.5 h-3.5" />
                            ) : entry.action === "LOGIN_FAILED" ? (
                              <XCircle className="w-3.5 h-3.5" />
                            ) : null}
                            {entry.action}
                          </span>
                        </td>
                        <td className="py-3 px-5 text-sm text-gray-600">
                          {entry.details || "—"}
                        </td>
                        <td className="py-3 px-5 text-sm text-gray-500 font-mono">
                          {entry.ip_address || "—"}
                        </td>
                        <td className="py-3 px-5 text-sm text-gray-500">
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
      case "access":
      default:
        return (
          <>
            <h1 className="text-2xl md:text-3xl font-black text-gray-900 mb-2 md:mb-3 shrink-0">
              {t("settings.security_title") || "Security"}
            </h1>
            <p className="text-gray-500 mb-6 md:mb-8 text-sm md:text-base xl:text-lg shrink-0">
              {t("settings.security_desc") ||
                "Configure authentication and access controls."}
            </p>

            <form onSubmit={handleSubmit} className="space-y-6">
              <div className="space-y-2">
                <label className="text-sm font-medium text-gray-700">
                  {t("settings.session_timeout") || "Session Timeout (Minutes)"}
                </label>
                <input
                  type="number"
                  min={5}
                  max={1440}
                  value={formData.session_timeout_minutes}
                  onChange={(e) =>
                    setFormData((p) => ({
                      ...p,
                      session_timeout_minutes: parseInt(e.target.value) || 30,
                    }))
                  }
                  className="w-full px-4 py-2 border rounded-xl focus:ring-2 focus:ring-[#1e3a5f] outline-none"
                />
                <p className="text-xs text-gray-400">
                  {t("settings.session_timeout_desc") ||
                    "Automatically log users out after this period of inactivity."}
                </p>
              </div>

              {/* Quick overview stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-4 bg-indigo-50 rounded-xl text-center">
                  <p className="text-2xl font-bold text-indigo-700">
                    {formData.min_password_length}
                  </p>
                  <p className="text-xs text-indigo-500 mt-1">
                    {t("settings.min_length") || "Min Length"}
                  </p>
                </div>
                <div className="p-4 bg-emerald-50 rounded-xl text-center">
                  <p className="text-2xl font-bold text-emerald-700">
                    {formData.password_expiry_days}d
                  </p>
                  <p className="text-xs text-emerald-500 mt-1">
                    {t("settings.pw_expiry") || "PW Expiry"}
                  </p>
                </div>
                <div className="p-4 bg-amber-50 rounded-xl text-center">
                  <p className="text-2xl font-bold text-amber-700">
                    {formData.max_login_attempts}
                  </p>
                  <p className="text-xs text-amber-500 mt-1">
                    {t("settings.max_attempts") || "Max Attempts"}
                  </p>
                </div>
                <div className="p-4 bg-purple-50 rounded-xl text-center">
                  <p className="text-2xl font-bold text-purple-700">
                    {formData.session_timeout_minutes}m
                  </p>
                  <p className="text-xs text-purple-500 mt-1">
                    {t("settings.timeout") || "Timeout"}
                  </p>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isUpdating}
                  className="flex items-center gap-2 px-6 py-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-500/25 disabled:opacity-50"
                >
                  {isUpdating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Save className="w-4 h-4" />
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
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      {/* Pill Tabs */}
      <div className="flex items-center gap-2 shrink-0 overflow-x-auto">
        {(
          [
            {
              key: "access",
              icon: Shield,
              label: t("settings.access") || "Access",
            },
            {
              key: "passwords",
              icon: Lock,
              label: t("settings.passwords") || "Passwords",
            },
            { key: "2fa", icon: Key, label: "2FA" },
            {
              key: "history",
              icon: History,
              label: t("settings.history") || "History",
            },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Card */}
      <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col overflow-y-auto flex-1">
        {renderContent()}
      </div>
    </motion.div>
  );
}
