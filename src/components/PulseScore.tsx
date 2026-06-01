import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { motion } from "motion/react";
import type { PulseData } from "../hooks/usePulseScore";

interface PulseScoreProps {
  data: PulseData;
  compact?: boolean;
}

const GRADE_COLORS: Record<string, { ring: string; bg: string; text: string }> =
  {
    "A+": { ring: "#10B981", bg: "bg-emerald-50", text: "text-emerald-700" },
    A: { ring: "#10B981", bg: "bg-emerald-50", text: "text-emerald-700" },
    "B+": { ring: "#3B82F6", bg: "bg-blue-50", text: "text-blue-700" },
    B: { ring: "#3B82F6", bg: "bg-blue-50", text: "text-blue-700" },
    C: { ring: "#F59E0B", bg: "bg-amber-50", text: "text-amber-700" },
    D: { ring: "#F97316", bg: "bg-orange-50", text: "text-orange-700" },
    F: { ring: "#EF4444", bg: "bg-red-50", text: "text-red-700" },
  };

const METRIC_COLORS: Record<string, string> = {
  attendance: "#10B981",
  fees: "#3B82F6",
  grades: "#8B5CF6",
  enrollment: "#06B6D4",
  assignments: "#F59E0B",
  staffing: "#EC4899",
};

function CircularGauge({
  score,
  grade,
  size = 140,
}: {
  score: number;
  grade: string;
  size?: number;
}) {
  const colors = GRADE_COLORS[grade] || GRADE_COLORS.C;
  const r = (size - 16) / 2;
  const circumference = 2 * Math.PI * r;
  const strokeDashoffset = circumference - (score / 100) * circumference;

  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="#F3F4F6"
          strokeWidth={10}
        />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={colors.ring}
          strokeWidth={10}
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset }}
          transition={{ duration: 1.2, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <motion.span
          className="text-3xl font-black text-gray-900"
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.4, duration: 0.4 }}
        >
          {score}
        </motion.span>
        <span
          className={`text-xs font-bold px-2 py-0.5 rounded-full ${colors.bg} ${colors.text}`}
        >
          {grade}
        </span>
      </div>
    </div>
  );
}

export default function PulseScore({ data, compact }: PulseScoreProps) {
  const TrendIcon =
    data.trend === "up" ? ArrowUp : data.trend === "down" ? ArrowDown : Minus;
  const trendColor =
    data.trend === "up"
      ? "text-emerald-600"
      : data.trend === "down"
        ? "text-red-500"
        : "text-gray-400";
  const trendLabel =
    data.trend === "up"
      ? "Improving"
      : data.trend === "down"
        ? "Declining"
        : "Stable";

  if (compact) {
    return (
      <div className="flex items-center gap-2.5">
        <CircularGauge score={data.score} grade={data.grade} size={58} />
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-gray-500">
            School Pulse
          </p>
          <div className="mt-0.5 flex items-center gap-1">
            <TrendIcon className={`h-3.5 w-3.5 ${trendColor}`} />
            <span className={`truncate text-[11px] font-semibold ${trendColor}`}>
              {trendLabel}
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="glass-panel rounded-2xl border border-white/30 shadow-md p-5"
    >
      <div className="flex items-center justify-between mb-4">
        <div>
          <h3 className="text-xs font-bold text-slate-500 uppercase tracking-wider">
            School Pulse Score
          </h3>
          <div className="flex items-center gap-1.5 mt-1">
            <TrendIcon className={`w-4 h-4 ${trendColor}`} />
            <span className={`text-sm font-semibold ${trendColor}`}>
              {trendLabel}
            </span>
          </div>
        </div>
        <CircularGauge score={data.score} grade={data.grade} />
      </div>

      <div className="space-y-2.5">
        {data.metrics.map((metric) => (
          <div key={metric.key} className="flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs font-medium text-slate-600 truncate">
                  {metric.label}
                </span>
                <span className="text-xs font-bold text-slate-900">
                  {metric.score}%
                </span>
              </div>
              <div className="h-1.5 bg-white/40 border border-white/30 rounded-full overflow-hidden backdrop-blur-sm">
                <motion.div
                  className="h-full rounded-full"
                  style={{
                    backgroundColor: METRIC_COLORS[metric.key] || "#6B7280",
                    boxShadow: `0 0 6px ${METRIC_COLORS[metric.key] || "#6B7280"}60`,
                  }}
                  initial={{ width: 0 }}
                  animate={{ width: `${metric.score}%` }}
                  transition={{ duration: 0.8, delay: 0.2, ease: "easeOut" }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}
