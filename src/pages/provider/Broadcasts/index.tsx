import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Megaphone, Send } from "lucide-react";
import { useState } from "react";
import toast from "react-hot-toast";
import { providerGet, providerPost } from "../api";
import {
  EmptyState,
  PageLoader,
  SectionCard,
  StatusBadge,
  formatDateTime,
  formatNumber,
} from "../ui";

interface BroadcastRow {
  id: string;
  title: string;
  message: string;
  type: string;
  audience: string;
  target_count: number;
  delivered_count: number;
  failed_count: number;
  created_at: string;
  created_by_name?: string | null;
}

const initialComposer = {
  title: "",
  message: "",
  audience: "all",
  type: "info",
};

export default function ProviderBroadcasts() {
  const queryClient = useQueryClient();
  const [composer, setComposer] = useState(initialComposer);

  const { data, isLoading } = useQuery({
    queryKey: ["provider", "broadcasts"],
    queryFn: () => providerGet<BroadcastRow[]>("/provider/broadcasts"),
  });

  const createBroadcast = useMutation({
    mutationFn: () => providerPost<BroadcastRow>("/provider/broadcasts", composer),
    onSuccess: async () => {
      toast.success("Broadcast sent");
      setComposer(initialComposer);
      await queryClient.invalidateQueries({ queryKey: ["provider", "broadcasts"] });
    },
    onError: () => toast.error("Unable to send broadcast"),
  });

  if (isLoading) {
    return <PageLoader />;
  }

  const history = data ?? [];

  return (
    <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4 md:px-5 md:py-5">
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-[0.95fr,1.25fr]">
        <SectionCard
          title="Compose Broadcast"
          subtitle="One canonical campaign record with recipient fan-out behind it."
        >
          <div className="space-y-3">
            <input
              value={composer.title}
              onChange={(event) =>
                setComposer((current) => ({ ...current, title: event.target.value }))
              }
              placeholder="Campaign title"
              className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
            />
            <textarea
              rows={8}
              value={composer.message}
              onChange={(event) =>
                setComposer((current) => ({ ...current, message: event.target.value }))
              }
              placeholder="Message"
              className="w-full rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-400/20"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={composer.audience}
                onChange={(event) =>
                  setComposer((current) => ({
                    ...current,
                    audience: event.target.value,
                  }))
                }
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] focus:outline-none"
              >
                <option value="all">All audiences</option>
                <option value="schools">Schools only</option>
                <option value="individuals">Individuals only</option>
              </select>
              <select
                value={composer.type}
                onChange={(event) =>
                  setComposer((current) => ({ ...current, type: event.target.value }))
                }
                className="rounded-2xl border border-white/10 bg-black/20 px-4 py-3 text-sm text-[var(--app-text)] focus:outline-none"
              >
                <option value="info">Info</option>
                <option value="success">Success</option>
                <option value="warning">Warning</option>
                <option value="error">Error</option>
              </select>
            </div>
          </div>
          <div className="mt-4 flex items-center justify-between gap-4 rounded-[1.5rem] border border-white/6 bg-black/10 px-4 py-4">
            <div>
              <div className="text-sm font-medium text-[var(--app-text)]">
                Platform campaign composer
              </div>
              <div className="mt-1 text-sm text-[var(--app-text-muted)]">
                Delivery counts will be tracked against a single campaign row.
              </div>
            </div>
            <button
              type="button"
              onClick={() => createBroadcast.mutate()}
              disabled={createBroadcast.isPending}
              className="inline-flex items-center gap-2 rounded-2xl bg-[var(--app-primary)] px-5 py-3 text-sm font-medium text-slate-950 transition hover:brightness-110 disabled:opacity-60"
            >
              <Send className="h-4 w-4" />
              Send
            </button>
          </div>
        </SectionCard>

        <SectionCard
          title="Campaign History"
          subtitle="Canonical platform broadcasts with delivery counts."
        >
          {history.length === 0 ? (
            <EmptyState
              icon={Megaphone}
              title="No broadcasts yet"
              description="Once the provider sends platform campaigns, the history stream will appear here."
            />
          ) : (
            <div className="space-y-3">
              {history.map((item) => (
                <div
                  key={item.id}
                  className="rounded-[1.5rem] border border-white/6 bg-white/[0.03] p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-sm font-medium text-[var(--app-text)]">
                        {item.title}
                      </div>
                      <div className="mt-1 text-sm text-[var(--app-text-muted)]">
                        {item.message}
                      </div>
                    </div>
                    <StatusBadge status={item.type} />
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-xs text-[var(--app-text-muted)] md:grid-cols-4">
                    <div>{item.audience}</div>
                    <div>{formatNumber(item.target_count)} targets</div>
                    <div>{formatNumber(item.delivered_count)} delivered</div>
                    <div>{formatDateTime(item.created_at)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
