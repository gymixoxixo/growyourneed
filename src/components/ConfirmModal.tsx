import { AlertTriangle, Loader2, X } from "lucide-react";
import { useEffect, useId } from "react";
import { useTranslation } from "react-i18next";

export interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  closeLabel?: string;
  variant?: "danger" | "warning" | "info";
  loading?: boolean;
  onConfirm: () => void;
  onCancel?: () => void;
  onClose?: () => void;
}

export default function ConfirmModal({
  isOpen,
  title,
  message,
  confirmLabel,
  cancelLabel,
  closeLabel,
  variant = "danger",
  loading,
  onConfirm,
  onCancel,
  onClose,
}: ConfirmModalProps) {
  const { t } = useTranslation();
  const cancel = onCancel ?? onClose ?? (() => {});
  const uid = useId();
  const titleId = `${uid}-title`;
  const descId = `${uid}-desc`;
  const resolvedConfirmLabel = confirmLabel ?? t("common.delete", "Delete");
  const resolvedCancelLabel = cancelLabel ?? t("common.cancel", "Cancel");
  const resolvedCloseLabel = closeLabel ?? t("common.close", "Close");

  const variantColors = {
    danger: {
      bg: "bg-red-50",
      text: "text-red-600",
      btn: "bg-red-600 hover:bg-red-700",
    },
    warning: {
      bg: "bg-yellow-50",
      text: "text-yellow-600",
      btn: "bg-yellow-600 hover:bg-yellow-700",
    },
    info: {
      bg: "bg-blue-50",
      text: "text-blue-600",
      btn: "bg-blue-600 hover:bg-blue-700",
    },
  };
  const colors = variantColors[variant];

  useEffect(() => {
    if (!isOpen) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") cancel();
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, cancel]);

  if (!isOpen) return null;
  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-md z-50 flex items-center justify-center p-4"
      onClick={cancel}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="glass-panel border border-white/30 rounded-2xl shadow-2xl max-w-sm w-full p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 mb-4">
          <div
            className={`w-10 h-10 rounded-full bg-white/60 backdrop-blur-sm border border-white/30 flex items-center justify-center shrink-0 shadow-sm`}
          >
            <AlertTriangle
              className={`w-5 h-5 ${colors.text}`}
              aria-hidden="true"
            />
          </div>
          <div className="flex-1">
            <h3 id={titleId} className="font-bold text-slate-900">
              {title}
            </h3>
            <p id={descId} className="text-sm text-slate-500 mt-1">
              {message}
            </p>
          </div>
          <button
            type="button"
            onClick={cancel}
            aria-label={resolvedCloseLabel}
            className="btn-magnetic p-1.5 hover:bg-white/60 bg-white/20 border border-white/30 rounded-lg shadow-sm"
          >
            <X className="w-4 h-4 text-slate-500" aria-hidden="true" />
          </button>
        </div>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={cancel}
            disabled={loading}
            className="btn-magnetic px-4 py-2 text-sm font-semibold text-slate-700 bg-white/60 border border-white/40 rounded-xl hover:bg-white hover:shadow-md transition-all disabled:opacity-50"
          >
            {resolvedCancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className={`btn-magnetic px-4 py-2 text-sm font-semibold text-white ${colors.btn} rounded-xl shadow-md hover:shadow-lg transition-all disabled:opacity-50 flex items-center gap-2`}
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {resolvedConfirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
