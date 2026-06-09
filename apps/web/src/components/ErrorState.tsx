import { AlertTriangle, RefreshCw } from "lucide-react";
import { useTranslation } from "react-i18next";

interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
}

export default function ErrorState({ message, onRetry }: ErrorStateProps) {
  const { t } = useTranslation();

  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="w-16 h-16 rounded-2xl bg-red-100/60 backdrop-blur-sm border border-red-200/40 shadow-lg shadow-red-500/10 flex items-center justify-center">
        <AlertTriangle className="w-8 h-8 text-red-500 drop-shadow-sm" aria-hidden="true" />
      </div>
      <div>
        <p className="text-sm font-semibold text-slate-800 mb-1">
          {t("common.somethingWentWrong", "Something went wrong")}
        </p>
        <p className="text-xs text-slate-500">
          {message || t("common.failedToLoad", "Failed to load data. Please try again.")}
        </p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="btn-magnetic flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-500 rounded-xl shadow-md shadow-indigo-500/30 hover:shadow-lg hover:bg-indigo-600 cursor-pointer transition-all"
        >
          <RefreshCw className="w-4 h-4" aria-hidden="true" />
          {t("common.tryAgain", "Try Again")}
        </button>
      )}
    </div>
  );
}
