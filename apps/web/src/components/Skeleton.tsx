export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={`relative overflow-hidden rounded-xl bg-white/40 border border-white/30 ${className}`}
    >
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.6) 40%, rgba(255,255,255,0.9) 50%, rgba(255,255,255,0.6) 60%, transparent 100%)",
          backgroundSize: "200% 100%",
          animation: "shimmer-sweep 1.8s ease-in-out infinite",
        }}
      />
    </div>
  );
}

export function OverviewSkeleton() {
  return (
    <div className="flex flex-col gap-6 h-full overflow-hidden animate-fade-in">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 md:gap-6">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="glass-panel rounded-4xl p-6 h-48 flex flex-col justify-between">
            <div className="flex justify-between items-start">
              <Skeleton className="w-12 h-12 rounded-2xl" />
              <Skeleton className="w-16 h-6 rounded-full" />
            </div>
            <div>
              <Skeleton className="w-24 h-3 mb-2" />
              <Skeleton className="w-32 h-10" />
            </div>
          </div>
        ))}
      </div>
      <div className="glass-panel rounded-4xl p-8 flex-1 flex flex-col">
        <div className="flex justify-between mb-8">
          <Skeleton className="w-32 h-4" />
          <Skeleton className="w-16 h-4" />
        </div>
        <div className="space-y-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center justify-between p-4 rounded-2xl bg-white/20">
              <div className="flex items-center gap-4 w-full">
                <Skeleton className="w-10 h-10 rounded-xl" />
                <div className="flex-1">
                  <Skeleton className="w-1/2 h-4 mb-2" />
                  <Skeleton className="w-1/4 h-3" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
