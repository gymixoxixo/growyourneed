import { BellOff, X } from "lucide-react";
import { useTranslation } from "react-i18next";

interface NotificationUnavailablePanelProps {
  title: string;
  description: string;
  onClose?: () => void;
}

export default function NotificationUnavailablePanel({
  title,
  description,
  onClose,
}: NotificationUnavailablePanelProps) {
  const { t } = useTranslation();

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-white/20 bg-white/40 p-6 text-indigo-950 backdrop-blur-md">
        <div className="flex items-center gap-2">
          <BellOff className="h-6 w-6 text-slate-500 drop-shadow-sm" />
          <h2 className="text-xl font-bold">{title}</h2>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            aria-label={t("notifications.close", "Close notifications")}
            className="btn-magnetic rounded-full bg-white/20 p-2 shadow-sm transition-colors hover:bg-white/60"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        ) : null}
      </div>
      <div className="flex flex-1 items-center justify-center p-6">
        <div className="max-w-xs text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-200 bg-white/80 text-slate-500 shadow-sm">
            <BellOff className="h-6 w-6" aria-hidden="true" />
          </div>
          <p className="mt-4 text-sm font-semibold text-slate-700">{title}</p>
          <p className="mt-2 text-sm leading-6 text-slate-500">
            {description}
          </p>
        </div>
      </div>
    </div>
  );
}
