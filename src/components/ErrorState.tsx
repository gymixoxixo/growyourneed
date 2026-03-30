import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorStateProps {
  message?: string;
  onRetry?: () => void;
}

export default function ErrorState({ message, onRetry }: ErrorStateProps) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="w-16 h-16 rounded-2xl bg-red-100/60 backdrop-blur-sm border border-red-200/40 shadow-lg shadow-red-500/10 flex items-center justify-center">
        <AlertTriangle className="w-8 h-8 text-red-500 drop-shadow-sm" />
      </div>
      <div>
        <p className="text-sm font-semibold text-slate-800 mb-1">Something went wrong</p>
        <p className="text-xs text-slate-500">{message || 'Failed to load data. Please try again.'}</p>
      </div>
      {onRetry && (
        <button
          onClick={onRetry}
          className="btn-magnetic flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-indigo-500 rounded-xl shadow-md shadow-indigo-500/30 hover:shadow-lg hover:bg-indigo-600 cursor-pointer transition-all"
        >
          <RefreshCw className="w-4 h-4" /> Try Again
        </button>
      )}
    </div>
  );
}
