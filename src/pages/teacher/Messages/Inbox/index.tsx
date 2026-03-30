import {
  Circle,
  CircleCheck,
  Hash,
  Inbox as InboxIcon,
  MailOpen,
  MessageSquare,
  Plus,
  Reply,
  Search,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  useMarkMessageRead,
  useTeacherMessages,
} from "../../../../hooks/teacher/useTeacherMessages";
import type { Message } from "../../../../types";

// ── helpers ──────────────────────────────────────────────────────────────────

function formatTime(date: string) {
  const d = new Date(date);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffDays === 0)
    return d.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return d.toLocaleDateString("en-US", { weekday: "short" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function avatarColor(name: string) {
  const n = (name ?? "").split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  const COLORS = [
    "bg-indigo-500",
    "bg-violet-500",
    "bg-blue-500",
    "bg-emerald-500",
    "bg-amber-500",
    "bg-rose-500",
    "bg-cyan-500",
    "bg-teal-500",
  ];
  return COLORS[n % COLORS.length];
}

// ── page ─────────────────────────────────────────────────────────────────────

export default function Inbox() {
  const navigate = useNavigate();
  const { data: messages, isLoading } = useTeacherMessages();
  const markRead = useMarkMessageRead();
  const [search, setSearch] = useState("");
  const [filterUnread, setFilterUnread] = useState(false);
  const [selected, setSelected] = useState<Message | null>(null);

  const list = useMemo(() => {
    let items = (messages ?? []) as Message[];
    if (filterUnread) items = items.filter((m) => !m.read);
    if (search) {
      const q = search.toLowerCase();
      items = items.filter(
        (m) =>
          (m.subject ?? "").toLowerCase().includes(q) ||
          m.content.toLowerCase().includes(q) ||
          (m.sender_name ?? "").toLowerCase().includes(q),
      );
    }
    return [...items].sort(
      (a, b) =>
        new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
    );
  }, [messages, search, filterUnread]);

  const stats = useMemo(() => {
    const all = (messages ?? []) as Message[];
    return {
      total: all.length,
      unread: all.filter((m) => !m.read).length,
    };
  }, [messages]);

  const handleSelect = (msg: Message) => {
    setSelected(msg);
    if (!msg.read) markRead.mutate(msg.id);
  };

  const senderInitial = (msg: Message) =>
    (msg.sender_name ?? "U").charAt(0).toUpperCase();

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-6xl mx-auto space-y-5">
        {/* ── Header ── */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-500 rounded-xl flex items-center justify-center shadow-sm">
              <InboxIcon className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">Inbox</h1>
              <p className="text-xs text-gray-400 mt-0.5">
                {isLoading
                  ? "Loading…"
                  : `${stats.total} messages · ${stats.unread} unread`}
              </p>
            </div>
          </div>
          <button
            onClick={() => navigate("/t/messages/compose")}
            className="flex items-center gap-2 px-4 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Compose
          </button>
        </div>

        {/* ── Stats ── */}
        <div className="grid grid-cols-3 gap-3">
          {[
            {
              label: "Total",
              value: stats.total,
              icon: <Hash className="w-4 h-4 text-indigo-400" />,
              color: "text-indigo-600",
            },
            {
              label: "Unread",
              value: stats.unread,
              icon: <Circle className="w-4 h-4 text-blue-400" />,
              color: "text-blue-600",
            },
            {
              label: "Read",
              value: stats.total - stats.unread,
              icon: <CircleCheck className="w-4 h-4 text-emerald-400" />,
              color: "text-emerald-600",
            },
          ].map((s) => (
            <div
              key={s.label}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm p-4"
            >
              <div className="flex items-center gap-2 mb-1">
                {s.icon}
                <p className="text-xs text-gray-400">{s.label}</p>
              </div>
              <p className={`text-2xl font-bold ${s.color}`}>
                {isLoading ? "—" : s.value}
              </p>
            </div>
          ))}
        </div>

        {/* ── Toolbar ── */}
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search messages…"
              className="w-full ps-9 pe-9 py-2.5 border border-gray-200 bg-white rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400 placeholder-gray-400"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute inset-e-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
          <button
            onClick={() => setFilterUnread((v) => !v)}
            className={`flex items-center gap-2 px-3 py-2.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
              filterUnread
                ? "bg-indigo-600 text-white shadow-sm"
                : "bg-white border border-gray-200 text-gray-500 hover:bg-gray-50"
            }`}
          >
            <Circle className="w-3.5 h-3.5" />
            Unread only
          </button>
        </div>

        {/* ── Split panel ── */}
        <div className="grid md:grid-cols-5 gap-4 min-h-96">
          {/* Message list */}
          <div className="md:col-span-2 space-y-1.5">
            {isLoading ? (
              [...Array(5)].map((_, i) => (
                <div
                  key={i}
                  className="h-20 bg-white rounded-2xl border border-gray-100 animate-pulse"
                />
              ))
            ) : list.length === 0 ? (
              <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-10 text-center">
                <InboxIcon className="w-10 h-10 text-gray-200 mx-auto mb-3" />
                <p className="text-sm text-gray-400">
                  {search ? "No results" : "Inbox is empty"}
                </p>
              </div>
            ) : (
              list.map((msg) => {
                const isUnread = !msg.read;
                const isActive = selected?.id === msg.id;
                const color = avatarColor(msg.sender_name ?? "U");

                return (
                  <button
                    key={msg.id}
                    onClick={() => handleSelect(msg)}
                    className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer group ${
                      isActive
                        ? "border-indigo-300 bg-indigo-50 shadow-sm"
                        : "bg-white border-gray-100 hover:border-gray-200 hover:shadow-sm"
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      {/* Avatar */}
                      <div
                        className={`w-9 h-9 ${color} rounded-xl flex items-center justify-center shrink-0`}
                      >
                        <span className="text-white text-sm font-bold">
                          {senderInitial(msg)}
                        </span>
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between mb-0.5">
                          <span
                            className={`text-sm truncate ${isUnread ? "font-bold text-gray-900" : "font-medium text-gray-700"}`}
                          >
                            {msg.sender_name ?? "Unknown"}
                          </span>
                          <span className="text-xs text-gray-400 shrink-0 ms-2">
                            {formatTime(msg.created_at)}
                          </span>
                        </div>
                        <p
                          className={`text-xs truncate ${isUnread ? "font-semibold text-gray-700" : "text-gray-500"}`}
                        >
                          {msg.subject ?? "(no subject)"}
                        </p>
                        <p className="text-xs text-gray-400 truncate mt-0.5">
                          {msg.content.slice(0, 55)}…
                        </p>
                      </div>

                      {/* Unread dot */}
                      {isUnread && (
                        <div className="w-2 h-2 rounded-full bg-indigo-500 shrink-0 mt-1.5" />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* Message detail */}
          <div className="md:col-span-3 bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden flex flex-col">
            {selected ? (
              <>
                {/* Detail header */}
                <div className="p-5 border-b border-gray-100 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-10 h-10 ${avatarColor(selected.sender_name ?? "U")} rounded-xl flex items-center justify-center shrink-0`}
                    >
                      <span className="text-white font-bold">
                        {senderInitial(selected)}
                      </span>
                    </div>
                    <div>
                      <p className="font-semibold text-gray-900">
                        {selected.subject ?? "(no subject)"}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        From: {selected.sender_name ?? "Unknown"} ·{" "}
                        {formatTime(selected.created_at)}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => navigate("/t/messages/compose")}
                      className="flex items-center gap-1.5 px-3 py-2 bg-indigo-600 text-white rounded-xl text-xs font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
                    >
                      <Reply className="w-3.5 h-3.5" />
                      Reply
                    </button>
                  </div>
                </div>

                {/* Body */}
                <div className="flex-1 p-5 overflow-y-auto">
                  <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
                    {selected.content}
                  </p>
                </div>

                {/* Read status */}
                <div className="px-5 py-3 border-t border-gray-50 flex items-center gap-2 text-xs text-gray-400">
                  <MailOpen className="w-3.5 h-3.5" />
                  {selected.read ? "Read" : "Marked as read"}
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-gray-400 p-8">
                <div className="text-center">
                  <MessageSquare className="w-12 h-12 mx-auto mb-3 text-gray-200" />
                  <p className="text-sm font-medium">
                    Select a message to read
                  </p>
                  <p className="text-xs mt-1">Your conversations appear here</p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
