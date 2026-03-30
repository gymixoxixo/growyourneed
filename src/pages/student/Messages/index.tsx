import { Mail, MessageSquare, Send, User } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useLocation, useNavigate } from "react-router-dom";
import type { StudentMessage } from "../../../hooks/student/useStudentMessages";
import {
  useMarkStudentMessageRead,
  useSendStudentMessage,
  useStudentMessages,
} from "../../../hooks/student/useStudentMessages";

function Inbox() {
  const { data: messages, isLoading } = useStudentMessages();
  const markRead = useMarkStudentMessageRead();
  const [selected, setSelected] = useState<StudentMessage | null>(null);

  const storedUser = (() => {
    try {
      const parsed = JSON.parse(localStorage.getItem("user") || "{}") as {
        id?: string;
      };
      return { id: parsed?.id ?? null };
    } catch {
      return { id: null };
    }
  })();

  if (isLoading) {
    return (
      <div className="p-6 space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <div
            key={i}
            className="bg-white rounded-2xl p-4 animate-pulse border border-gray-100 shadow-sm"
          >
            <div className="h-4 bg-gray-200 rounded w-2/3 mb-2" />
            <div className="h-3 bg-gray-100 rounded w-1/3" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex h-full overflow-hidden">
      {/* Message list */}
      <div
        className={`flex flex-col border-e border-gray-100 bg-white overflow-y-auto ${selected ? "hidden md:flex w-72 lg:w-80 shrink-0" : "flex-1 md:w-72 lg:w-80 md:flex-none md:shrink-0"}`}
      >
        <div className="px-4 py-3 border-b border-gray-50">
          <h2 className="font-bold text-gray-900 text-sm">Inbox</h2>
          <p className="text-xs text-gray-500">
            {messages?.length ?? 0} messages
          </p>
        </div>
        {!messages || messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center flex-1 text-gray-400 py-12">
            <Mail className="w-10 h-10 opacity-40 mb-3" />
            <p className="text-sm">No messages</p>
          </div>
        ) : (
          <div className="divide-y divide-gray-50">
            {messages.map((msg: StudentMessage) => {
              const isMe = msg.sender_id === storedUser?.id;
              const unread = !msg.is_read && !isMe;
              return (
                <button
                  key={msg.id}
                  onClick={() => {
                    setSelected(msg);
                    if (unread) markRead.mutate(msg.id);
                  }}
                  className={`w-full text-left px-4 py-3.5 hover:bg-gray-50 transition-colors cursor-pointer ${selected?.id === msg.id ? "bg-blue-50" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      {unread && (
                        <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0" />
                      )}
                      <div className="min-w-0">
                        <p
                          className={`text-sm truncate ${unread ? "font-bold text-gray-900" : "font-medium text-gray-700"}`}
                        >
                          {isMe
                            ? `To: ${msg.receiver_name || "User"}`
                            : msg.sender_name || "System"}
                        </p>
                        <p className="text-xs text-gray-500 truncate">
                          {msg.subject || msg.content}
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] text-gray-400 shrink-0">
                      {new Date(msg.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Message detail */}
      <div
        className={`flex-1 bg-white flex flex-col ${selected ? "flex" : "hidden md:flex"}`}
      >
        {selected ? (
          <>
            <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
              <div>
                <h3 className="font-bold text-gray-900">
                  {selected.subject || "No subject"}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  From{" "}
                  <span className="font-medium">
                    {selected.sender_name || "â€”"}
                  </span>{" "}
                  · {new Date(selected.created_at).toLocaleString()}
                </p>
              </div>
              <button
                onClick={() => setSelected(null)}
                className="md:hidden text-gray-400 hover:text-gray-600 cursor-pointer text-xs"
              >
                â† Back
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-5">
              <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">
                {selected.content}
              </p>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center flex-1 text-gray-400">
            <MessageSquare className="w-12 h-12 opacity-30 mb-3" />
            <p className="text-sm">Select a message to read</p>
          </div>
        )}
      </div>
    </div>
  );
}

function Compose() {
  const sendMessage = useSendStudentMessage();
  const [form, setForm] = useState({
    receiver_id: "",
    subject: "",
    content: "",
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.receiver_id.trim() || !form.content.trim()) {
      toast.error("Recipient and message are required");
      return;
    }
    sendMessage.mutate(
      { ...form },
      {
        onSuccess: () => {
          toast.success("Message sent!");
          setForm({ receiver_id: "", subject: "", content: "" });
        },
        onError: () => toast.error("Failed to send message"),
      },
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-2xl mx-auto">
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 rounded-xl bg-blue-500 flex items-center justify-center shadow-sm">
              <Send className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">New Message</h1>
              <p className="text-sm text-gray-500">Send a message</p>
            </div>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Recipient User ID
              </label>
              <div className="relative">
                <User className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                  type="text"
                  value={form.receiver_id}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, receiver_id: e.target.value }))
                  }
                  placeholder="Enter recipient ID…"
                  className="w-full border border-gray-200 rounded-xl ps-9 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Subject (optional)
              </label>
              <input
                type="text"
                value={form.subject}
                onChange={(e) =>
                  setForm((f) => ({ ...f, subject: e.target.value }))
                }
                placeholder="Subject…"
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Message
              </label>
              <textarea
                rows={6}
                value={form.content}
                onChange={(e) =>
                  setForm((f) => ({ ...f, content: e.target.value }))
                }
                placeholder="Write your message…"
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 resize-none"
              />
            </div>
            <button
              type="submit"
              disabled={sendMessage.isPending}
              className="w-full py-2.5 bg-blue-500 text-white text-sm rounded-xl font-semibold hover:bg-blue-600 transition-colors flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {sendMessage.isPending ? "Sending…" : "Send Message"}
            </button>
          </form>
        </div>
      </div>
    </motion.div>
  );
}

const componentMap: Record<string, React.ComponentType> = {
  inbox: Inbox,
  compose: Compose,
};

export default function StudentMessages() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/s/messages/inbox", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
