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

type ConfirmModalVariant = NonNullable<ConfirmModalProps["variant"]>;

interface ConfirmModalColors {
  icon: string;
  button: string;
}

const VARIANT_COLORS: Record<ConfirmModalVariant, ConfirmModalColors> = {
  danger: {
    icon: "text-red-600",
    button: "bg-red-600 hover:bg-red-700",
  },
  warning: {
    icon: "text-yellow-600",
    button: "bg-yellow-600 hover:bg-yellow-700",
  },
  info: {
    icon: "text-blue-600",
    button: "bg-blue-600 hover:bg-blue-700",
  },
};

function useEscapeDismiss(isOpen: boolean, onDismiss?: () => void) {
  useEffect(() => {
    if (!(isOpen && onDismiss)) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") onDismiss();
    };
    document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [isOpen, onDismiss]);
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
  const dismiss = onCancel ?? onClose;
  const uid = useId();
  const titleId = `${uid}-title`;
  const descId = `${uid}-desc`;
  const resolvedConfirmLabel = confirmLabel ?? t("common.delete", "Delete");
  const resolvedCancelLabel = cancelLabel ?? t("common.cancel", "Cancel");
  const resolvedCloseLabel = closeLabel ?? t("common.close", "Close");
  const colors = VARIANT_COLORS[variant];
  useEscapeDismiss(isOpen, dismiss);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <ConfirmModalBackdrop closeLabel={resolvedCloseLabel} onDismiss={dismiss} />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        className="glass-panel relative w-full max-w-sm rounded-2xl border border-white/30 p-6 shadow-2xl"
      >
        <ConfirmModalHeader
          title={title}
          message={message}
          titleId={titleId}
          descId={descId}
          iconClassName={colors.icon}
          closeLabel={resolvedCloseLabel}
          onDismiss={dismiss}
        />
        <ConfirmModalActions
          confirmLabel={resolvedConfirmLabel}
          cancelLabel={resolvedCancelLabel}
          confirmClassName={colors.button}
          loading={loading}
          onConfirm={onConfirm}
          onDismiss={dismiss}
        />
      </div>
    </div>
  );
}

function ConfirmModalBackdrop({
  closeLabel,
  onDismiss,
}: {
  closeLabel: string;
  onDismiss?: () => void;
}) {
  if (!onDismiss) {
    return <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-md" />;
  }

  return (
    <button
      type="button"
      aria-label={closeLabel}
      onClick={onDismiss}
      className="absolute inset-0 h-full w-full cursor-default bg-slate-900/50 backdrop-blur-md"
    />
  );
}

function ConfirmModalHeader({
  title,
  message,
  titleId,
  descId,
  iconClassName,
  closeLabel,
  onDismiss,
}: {
  title: string;
  message: string;
  titleId: string;
  descId: string;
  iconClassName: string;
  closeLabel: string;
  onDismiss?: () => void;
}) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-white/30 bg-white/60 shadow-sm backdrop-blur-sm">
        <AlertTriangle className={`h-5 w-5 ${iconClassName}`} aria-hidden="true" />
      </div>
      <div className="flex-1">
        <h3 id={titleId} className="font-bold text-slate-900">
          {title}
        </h3>
        <p id={descId} className="mt-1 text-sm text-slate-500">
          {message}
        </p>
      </div>
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          aria-label={closeLabel}
          className="btn-magnetic rounded-lg border border-white/30 bg-white/20 p-1.5 shadow-sm hover:bg-white/60"
        >
          <X className="h-4 w-4 text-slate-500" aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}

function ConfirmModalActions({
  confirmLabel,
  cancelLabel,
  confirmClassName,
  loading,
  onConfirm,
  onDismiss,
}: {
  confirmLabel: string;
  cancelLabel: string;
  confirmClassName: string;
  loading?: boolean;
  onConfirm: () => void;
  onDismiss?: () => void;
}) {
  return (
    <div className="flex justify-end gap-2">
      {onDismiss ? (
        <button
          type="button"
          onClick={onDismiss}
          disabled={loading}
          className="btn-magnetic rounded-xl border border-white/40 bg-white/60 px-4 py-2 text-sm font-semibold text-slate-700 transition-all hover:bg-white hover:shadow-md disabled:opacity-50"
        >
          {cancelLabel}
        </button>
      ) : null}
      <button
        type="button"
        onClick={onConfirm}
        disabled={loading}
        className={`btn-magnetic flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white shadow-md transition-all hover:shadow-lg disabled:opacity-50 ${confirmClassName}`}
      >
        {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        {confirmLabel}
      </button>
    </div>
  );
}
