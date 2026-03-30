import { Inbox, Mail, MailOpen, PenSquare, Send, User } from "lucide-react";
import { ComponentType, useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useLocation, useNavigate } from "react-router-dom";
import type { ParentMessage } from "../../../hooks/parent/useParentMessages";
import {
  useMarkParentMessageRead,
  useParentMessages,
  useSendParentMessage,
} from "../../../hooks/parent/useParentMessages";

// ── Inbox ─────────────────────────────────────────────────────────────────────

function MessageInbox() {
  const { data: messages = [], isLoading } = useParentMessages();
  const markRead = useMarkParentMessageRead();
  const [selected, setSelected] = useState<ParentMessage | null>(null);

  const sorted = useMemo(
    () =>
      [...messages].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      ),
    [messages],
  );

  function handleSelect(msg: ParentMessage) {
    setSelected(msg);
    if (!msg.read) {
      markRead.mutate(msg.id);
    }
  }

  const unreadCount = messages.filter((m) => !m.read).length;

  if (isLoading) {
    return (
      <div className="p-4 flex gap-4">
        <div className="w-72 space-y-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-20 bg-gray-100 rounded-2xl animate-pulse"
            />
          ))}
        </div>
        <div className="flex-1 h-80 bg-gray-100 rounded-2xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 h-full overflow-hidden">
      <div className="max-w-5xl mx-auto h-full flex flex-col gap-4">
        <div className="flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center shadow-sm">
              <Inbox className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">Inbox</h1>
              <p className="text-xs text-gray-400">
                {unreadCount > 0
                  ? `${unreadCount} unread message${unreadCount !== 1 ? "s" : ""}`
                  : "All caught up"}
              </p>
            </div>
          </div>
        </div>

        {messages.length === 0 ? (
          <div className="flex-1 flex items-center justify-center bg-linear-to-br from-emerald-50 to-white rounded-2xl border border-gray-100">
            <div className="text-center">
              <div className="w-14 h-14 rounded-2xl bg-emerald-100 flex items-center justify-center mx-auto mb-3">
                <MailOpen className="w-7 h-7 text-emerald-400" />
              </div>
              <p className="text-sm font-medium text-gray-500">
                No messages yet
              </p>
              <p className="text-xs text-gray-400 mt-1">
                Messages from your school will appear here
              </p>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex gap-3 min-h-0">
            {/* Message list */}
            <div className="w-full md:w-72 lg:w-80 shrink-0 overflow-y-auto space-y-2 pr-1">
              {sorted.map((msg) => (
                <button
                  key={msg.id}
                  onClick={() => handleSelect(msg)}
                  className={`w-full text-start p-3.5 rounded-2xl border transition-all cursor-pointer ${
                    selected?.id === msg.id
                      ? "border-emerald-300 bg-emerald-50 shadow-sm"
                      : "border-gray-100 bg-white hover:border-gray-200 hover:shadow-sm"
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black shrink-0 ${
                        msg.read
                          ? "bg-gray-100 text-gray-500"
                          : "bg-emerald-500 text-white"
                      }`}
                    >
                      {msg.sender_name ? (
                        msg.sender_name.charAt(0).toUpperCase()
                      ) : (
                        <User className="w-3.5 h-3.5" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p
                          className={`text-xs truncate leading-snug ${msg.read ? "font-medium text-gray-700" : "font-bold text-gray-900"}`}
                        >
                          {msg.sender_name ?? "Unknown"}
                        </p>
                        {!msg.read && (
                          <span className="w-2 h-2 bg-emerald-500 rounded-full shrink-0" />
                        )}
                      </div>
                      <p className="text-xs font-medium text-gray-600 truncate">
                        {msg.subject ?? "(No subject)"}
                      </p>
                      <p className="text-[10px] text-gray-400 mt-0.5">
                        {new Date(msg.created_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                </button>
              ))}
            </div>

            {/* Message detail */}
            <div className="hidden md:flex flex-1 min-w-0">
              {selected ? (
                <div className="flex-1 bg-white border border-gray-100 rounded-2xl overflow-hidden flex flex-col">
                  {/* Header */}
                  <div className="px-5 py-4 border-b border-gray-50">
                    <h2 className="text-base font-bold text-gray-900">
                      {selected.subject ?? "(No subject)"}
                    </h2>
                    <div className="flex items-center gap-2 mt-1">
                      <div className="w-5 h-5 bg-emerald-100 rounded-lg flex items-center justify-center text-[9px] font-black text-emerald-700">
                        {selected.sender_name?.charAt(0).toUpperCase()}
                      </div>
                      <p className="text-xs text-gray-500">
                        From:{" "}
                        <span className="font-semibold text-gray-700">
                          {selected.sender_name ?? "Unknown"}
                        </span>
                      </p>
                      <span className="text-gray-200">·</span>
                      <p className="text-xs text-gray-400">
                        {new Date(selected.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  {/* Body */}
                  <div className="flex-1 overflow-y-auto p-5">
                    <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
                      {selected.content}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex-1 bg-gray-50 border border-gray-100 rounded-2xl flex items-center justify-center">
                  <div className="text-center">
                    <Mail className="w-10 h-10 text-gray-100 mx-auto mb-2" />
                    <p className="text-sm text-gray-300">
                      Select a message to read
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Compose ───────────────────────────────────────────────────────────────────

function ComposeMessage() {
  const sendMessage = useSendParentMessage();
  const navigate = useNavigate();
  const [receiverId, setReceiverId] = useState("");
  const [subject, setSubject] = useState("");
  const [content, setContent] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!receiverId.trim() || !content.trim()) {
      toast.error("Receiver ID and message content are required");
      return;
    }
    sendMessage.mutate(
      {
        receiver_id: receiverId.trim(),
        subject: subject.trim() || undefined,
        content: content.trim(),
      },
      {
        onSuccess: () => {
          toast.success("Message sent!");
          navigate("/p/messages/inbox");
        },
        onError: () => {
          toast.error("Failed to send message. Please try again.");
        },
      },
    );
  }

  return (
    <div className="p-3 md:p-5 xl:p-6 overflow-y-auto h-full">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center gap-2 mb-5">
          <button
            onClick={() => navigate("/p/messages/inbox")}
            className="text-xs text-gray-400 hover:text-emerald-600 font-semibold cursor-pointer transition-colors"
          >
            ← Back to inbox
          </button>
        </div>

        <div className="bg-white border border-gray-100 rounded-2xl overflow-hidden shadow-sm">
          {/* Header */}
          <div className="bg-linear-to-br from-emerald-600 to-emerald-900 px-6 py-5 text-white">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white/20 rounded-xl flex items-center justify-center">
                <PenSquare className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg font-black">New Message</h1>
                <p className="text-emerald-200 text-xs">
                  Send a message to a teacher or staff member
                </p>
              </div>
            </div>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1.5">
                Recipient ID <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={receiverId}
                onChange={(e) => setReceiverId(e.target.value)}
                placeholder="Enter recipient user ID"
                className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-xl outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 transition-all"
                required
              />
              <p className="mt-1 text-[10px] text-gray-400">
                Contact your school to get the correct staff member ID
              </p>
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1.5">
                Subject
              </label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Message subject (optional)"
                className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-xl outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 transition-all"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-gray-600 mb-1.5">
                Message <span className="text-red-400">*</span>
              </label>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write your message here..."
                rows={6}
                className="w-full px-4 py-2.5 text-sm border border-gray-200 rounded-xl outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-100 transition-all resize-none"
                required
              />
              <p className="mt-1 text-[10px] text-gray-400 text-end">
                {content.length} characters
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => navigate("/p/messages/inbox")}
                className="px-5 py-2.5 text-sm font-semibold text-gray-500 border border-gray-200 rounded-xl hover:bg-gray-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={sendMessage.isPending}
                className="px-5 py-2.5 text-sm font-bold bg-emerald-600 text-white rounded-xl hover:bg-emerald-700 transition-colors cursor-pointer disabled:opacity-50 flex items-center gap-2"
              >
                <Send className="w-4 h-4" />
                {sendMessage.isPending ? "Sending…" : "Send Message"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

// ── router ────────────────────────────────────────────────────────────────────

const componentMap: Record<string, ComponentType> = {
  inbox: MessageInbox,
  compose: ComposeMessage,
};

export default function ParentMessages() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/p/messages/inbox", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
