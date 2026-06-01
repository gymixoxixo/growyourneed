import { AlertTriangle, RefreshCw } from "lucide-react";

interface ParentDataErrorStateProps {
  title: string;
  description: string;
  retryLabel: string;
  isFetching: boolean;
  onRetry: () => void;
  tone?: "amber" | "indigo" | "rose" | "sky";
}

const toneStyles: Record<
  NonNullable<ParentDataErrorStateProps["tone"]>,
  {
    border: string;
    iconBg: string;
    iconText: string;
    button: string;
  }
> = {
  amber: {
    border: "border-amber-100",
    iconBg: "bg-amber-50",
    iconText: "text-amber-600",
    button: "bg-amber-500 hover:bg-amber-600 focus:ring-amber-200",
  },
  indigo: {
    border: "border-indigo-100",
    iconBg: "bg-indigo-50",
    iconText: "text-indigo-600",
    button: "bg-indigo-600 hover:bg-indigo-700 focus:ring-indigo-200",
  },
  rose: {
    border: "border-rose-100",
    iconBg: "bg-rose-50",
    iconText: "text-rose-600",
    button: "bg-rose-600 hover:bg-rose-700 focus:ring-rose-200",
  },
  sky: {
    border: "border-sky-100",
    iconBg: "bg-sky-50",
    iconText: "text-sky-600",
    button: "bg-sky-600 hover:bg-sky-700 focus:ring-sky-200",
  },
};

export default function ParentDataErrorState({
  title,
  description,
  retryLabel,
  isFetching,
  onRetry,
  tone = "sky",
}: ParentDataErrorStateProps) {
  const styles = toneStyles[tone];

  return (
    <div className="flex h-full items-center justify-center p-4">
      <div
        className={`w-full max-w-2xl rounded-2xl border ${styles.border} bg-white p-8 text-center shadow-sm`}
      >
        <div
          className={`mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl ${styles.iconBg} ${styles.iconText}`}
        >
          <AlertTriangle className="h-5 w-5" />
        </div>
        <h1 className="text-lg font-black text-gray-950">{title}</h1>
        <p className="mx-auto mt-2 max-w-md text-sm font-semibold text-gray-500">
          {description}
        </p>
        <button
          type="button"
          onClick={onRetry}
          disabled={isFetching}
          className={`mt-5 inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-bold text-white transition focus:outline-none focus:ring-4 disabled:opacity-60 ${styles.button}`}
        >
          <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
          {retryLabel}
        </button>
      </div>
    </div>
  );
}
