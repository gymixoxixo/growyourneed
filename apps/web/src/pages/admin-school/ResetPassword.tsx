import { isAxiosError } from "axios";
import { CheckCircle2, Eye, EyeOff, Loader2, Lock } from "lucide-react";
import type { FormEvent } from "react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate, useSearchParams } from "react-router-dom";
import apiClient from "../../lib/api-client";

interface ResetPasswordCopy {
  backToLogin: string;
  confirmPassword: string;
  confirmPasswordPlaceholder: string;
  hideConfirmPassword: string;
  hideNewPassword: string;
  invalidDescription: string;
  invalidTitle: string;
  newPassword: string;
  newPasswordPlaceholder: string;
  passwordMinLength: string;
  passwordsDoNotMatch: string;
  requestFailed: string;
  resetButton: string;
  resetting: string;
  showConfirmPassword: string;
  showNewPassword: string;
  signIn: string;
  successDescription: string;
  successTitle: string;
  title: string;
  subtitle: string;
}

interface PasswordFieldProps {
  id: string;
  label: string;
  placeholder: string;
  showPassword: boolean;
  toggleLabel: string;
  value: string;
  onChange: (value: string) => void;
  onToggle: () => void;
}

interface ResetPasswordController {
  confirmPassword: string;
  copy: ResetPasswordCopy;
  error: string;
  loading: boolean;
  newPassword: string;
  showConfirm: boolean;
  showNew: boolean;
  success: boolean;
  token: string;
  goToLogin: () => void;
  handleSubmit: (event: FormEvent<HTMLFormElement>) => void;
  setConfirmPassword: (value: string) => void;
  setNewPassword: (value: string) => void;
  toggleConfirm: () => void;
  toggleNew: () => void;
}

type Translate = ReturnType<typeof useTranslation>["t"];

const shellClass = "min-h-screen bg-[#F4F5F7] flex items-center justify-center p-4";
const primaryButtonClass =
  "w-full py-2.5 px-4 bg-[#4F46E5] text-white rounded-xl font-medium hover:bg-indigo-700 transition-colors";

function PasswordVisibilityButton({
  showPassword,
  label,
  onToggle,
}: {
  showPassword: boolean;
  label: string;
  onToggle: () => void;
}) {
  const Icon = showPassword ? EyeOff : Eye;

  return (
    <button
      type="button"
      aria-label={label}
      onClick={onToggle}
      className="absolute end-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
    >
      <Icon className="w-4 h-4" aria-hidden="true" />
    </button>
  );
}

function PasswordField({
  id,
  label,
  placeholder,
  showPassword,
  toggleLabel,
  value,
  onChange,
  onToggle,
}: PasswordFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-medium text-gray-700 mb-1.5">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={showPassword ? "text" : "password"}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder}
          required
          autoComplete="new-password"
          className="w-full px-4 py-2.5 pe-10 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
        />
        <PasswordVisibilityButton
          showPassword={showPassword}
          label={toggleLabel}
          onToggle={onToggle}
        />
      </div>
    </div>
  );
}

function StatusCard({
  description,
  icon,
  title,
  buttonLabel,
  onButtonClick,
}: {
  buttonLabel: string;
  description: string;
  icon: "error" | "success";
  title: string;
  onButtonClick: () => void;
}) {
  const Icon = icon === "success" ? CheckCircle2 : Lock;
  const iconClass = icon === "success" ? "bg-green-100 text-green-600" : "bg-red-100 text-red-500";

  return (
    <div className={shellClass}>
      <div className="bg-white rounded-2xl shadow-lg p-8 w-full max-w-md text-center">
        <div
          className={`w-14 h-14 rounded-full flex items-center justify-center mx-auto mb-4 ${iconClass}`}
        >
          <Icon className="w-7 h-7" aria-hidden="true" />
        </div>
        <h1 className="text-xl font-bold text-gray-900 mb-2">{title}</h1>
        <p className="text-gray-500 text-sm mb-6">{description}</p>
        <button type="button" onClick={onButtonClick} className={primaryButtonClass}>
          {buttonLabel}
        </button>
      </div>
    </div>
  );
}

function ResetPasswordForm({
  confirmPassword,
  copy,
  error,
  loading,
  newPassword,
  showConfirm,
  showNew,
  onBackToLogin,
  onConfirmPasswordChange,
  onNewPasswordChange,
  onSubmit,
  onToggleConfirm,
  onToggleNew,
}: {
  confirmPassword: string;
  copy: ResetPasswordCopy;
  error: string;
  loading: boolean;
  newPassword: string;
  showConfirm: boolean;
  showNew: boolean;
  onBackToLogin: () => void;
  onConfirmPasswordChange: (value: string) => void;
  onNewPasswordChange: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onToggleConfirm: () => void;
  onToggleNew: () => void;
}) {
  return (
    <div className={shellClass}>
      <div className="bg-white rounded-2xl shadow-lg p-8 w-full max-w-md">
        <div className="text-center mb-8">
          <div className="w-14 h-14 rounded-full bg-indigo-100 flex items-center justify-center mx-auto mb-4">
            <Lock className="w-7 h-7 text-[#4F46E5]" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">{copy.title}</h1>
          <p className="text-gray-500 text-sm mt-1">{copy.subtitle}</p>
        </div>
        <form onSubmit={onSubmit} className="space-y-5">
          <PasswordField
            id="new-password"
            label={copy.newPassword}
            placeholder={copy.newPasswordPlaceholder}
            showPassword={showNew}
            toggleLabel={showNew ? copy.hideNewPassword : copy.showNewPassword}
            value={newPassword}
            onChange={onNewPasswordChange}
            onToggle={onToggleNew}
          />
          <PasswordField
            id="confirm-password"
            label={copy.confirmPassword}
            placeholder={copy.confirmPasswordPlaceholder}
            showPassword={showConfirm}
            toggleLabel={showConfirm ? copy.hideConfirmPassword : copy.showConfirmPassword}
            value={confirmPassword}
            onChange={onConfirmPasswordChange}
            onToggle={onToggleConfirm}
          />
          {error ? (
            <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-xl px-4 py-2.5">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={loading}
            className={`${primaryButtonClass} flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                {copy.resetting}
              </>
            ) : (
              copy.resetButton
            )}
          </button>
          <button
            type="button"
            onClick={onBackToLogin}
            className="w-full text-center text-sm text-gray-500 hover:text-gray-700 transition-colors"
          >
            {copy.backToLogin}
          </button>
        </form>
      </div>
    </div>
  );
}

function buildResetPasswordCopy(t: Translate): ResetPasswordCopy {
  return {
    backToLogin: t("auth.resetPassword.backToLogin", "Back to Login"),
    confirmPassword: t("settings.confirm_password", "Confirm Password"),
    confirmPasswordPlaceholder: t(
      "auth.resetPassword.confirmPasswordPlaceholder",
      "Re-enter password",
    ),
    hideConfirmPassword: t("auth.resetPassword.hideConfirmPassword", "Hide confirm password"),
    hideNewPassword: t("auth.resetPassword.hideNewPassword", "Hide new password"),
    invalidDescription: t(
      "auth.resetPassword.invalidDescription",
      "This password reset link is missing a token. Please request a new reset link from the login page.",
    ),
    invalidTitle: t("auth.resetPassword.invalidTitle", "Invalid Link"),
    newPassword: t("settings.new_password", "New Password"),
    newPasswordPlaceholder: t("auth.resetPassword.newPasswordPlaceholder", "At least 6 characters"),
    passwordMinLength: t("settings.password_min_length", "Password must be at least 6 characters."),
    passwordsDoNotMatch: t("settings.passwords_do_not_match", "Passwords do not match."),
    requestFailed: t("auth.resetPassword.requestFailed", "Something went wrong. Please try again."),
    resetButton: t("auth.resetPassword.resetButton", "Reset Password"),
    resetting: t("auth.resetPassword.resetting", "Resetting..."),
    showConfirmPassword: t("auth.resetPassword.showConfirmPassword", "Show confirm password"),
    showNewPassword: t("auth.resetPassword.showNewPassword", "Show new password"),
    signIn: t("auth.resetPassword.signIn", "Sign in"),
    successDescription: t(
      "auth.resetPassword.successDescription",
      "Your password has been reset successfully. You can now sign in with your new password.",
    ),
    successTitle: t("auth.resetPassword.successTitle", "Password Reset"),
    title: t("auth.resetPassword.title", "Set New Password"),
    subtitle: t("auth.resetPassword.subtitle", "Enter a new password for your account."),
  };
}

function getResetPasswordValidationError(
  newPassword: string,
  confirmPassword: string,
  copy: ResetPasswordCopy,
) {
  if (newPassword.length < 6) {
    return copy.passwordMinLength;
  }

  if (newPassword !== confirmPassword) {
    return copy.passwordsDoNotMatch;
  }

  return "";
}

function getResetPasswordRequestError(err: unknown, invalidOrExpired: string, fallback: string) {
  if (!isAxiosError(err)) {
    return fallback;
  }

  return err.response?.data?.message || invalidOrExpired;
}

function useResetPasswordController(): ResetPasswordController {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const copy = buildResetPasswordCopy(t);
  const token = searchParams.get("token") ?? "";
  const invalidOrExpired = t(
    "auth.resetPassword.invalidOrExpired",
    "Invalid or expired reset link.",
  );

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    const validationError = getResetPasswordValidationError(newPassword, confirmPassword, copy);
    if (validationError) {
      setError(validationError);
      return;
    }

    setLoading(true);
    try {
      await apiClient.post("/auth/reset-password", { token, newPassword });
      setSuccess(true);
    } catch (err) {
      setError(getResetPasswordRequestError(err, invalidOrExpired, copy.requestFailed));
    } finally {
      setLoading(false);
    }
  };

  return {
    confirmPassword,
    copy,
    error,
    loading,
    newPassword,
    showConfirm,
    showNew,
    success,
    token,
    goToLogin: () => navigate("/login"),
    handleSubmit,
    setConfirmPassword,
    setNewPassword,
    toggleConfirm: () => setShowConfirm((value) => !value),
    toggleNew: () => setShowNew((value) => !value),
  };
}

export default function ResetPassword() {
  const controller = useResetPasswordController();

  if (!controller.token) {
    return (
      <StatusCard
        icon="error"
        title={controller.copy.invalidTitle}
        description={controller.copy.invalidDescription}
        buttonLabel={controller.copy.backToLogin}
        onButtonClick={controller.goToLogin}
      />
    );
  }

  if (controller.success) {
    return (
      <StatusCard
        icon="success"
        title={controller.copy.successTitle}
        description={controller.copy.successDescription}
        buttonLabel={controller.copy.signIn}
        onButtonClick={controller.goToLogin}
      />
    );
  }

  return (
    <ResetPasswordForm
      confirmPassword={controller.confirmPassword}
      copy={controller.copy}
      error={controller.error}
      loading={controller.loading}
      newPassword={controller.newPassword}
      showConfirm={controller.showConfirm}
      showNew={controller.showNew}
      onBackToLogin={controller.goToLogin}
      onConfirmPasswordChange={controller.setConfirmPassword}
      onNewPasswordChange={controller.setNewPassword}
      onSubmit={controller.handleSubmit}
      onToggleConfirm={controller.toggleConfirm}
      onToggleNew={controller.toggleNew}
    />
  );
}
