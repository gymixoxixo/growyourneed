import { Bot, MessageSquare, Plus, Send, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import toast from "react-hot-toast";
import { useLocation } from "react-router-dom";
import {
  useConversationMessages,
  useDeleteConversation,
  useSendTutorMessage,
  useStartConversation,
  useStudentConversations,
} from "../../../hooks/student/useStudentAITutor";

// ── Chat View ─────────────────────────────────────────────────────────────────

function ChatView() {
  const { data: conversations = [], isLoading } = useStudentConversations();
  const [activeConvId, setActiveConvId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const { data: messages = [], isFetching } =
    useConversationMessages(activeConvId);
  const startConv = useStartConversation();
  const sendMessage = useSendTutorMessage();
  const deleteConv = useDeleteConversation();

  useEffect(() => {
    if (!activeConvId && conversations.length > 0) {
      setActiveConvId(conversations[0].id);
    }
  }, [conversations, activeConvId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleNewConversation = async () => {
    try {
      const conv = await startConv.mutateAsync({ title: "Study Session" });
      setActiveConvId(conv.id);
    } catch {
      toast.error("Could not start a new session");
    }
  };

  const handleSend = async () => {
    if (!input.trim() || !activeConvId) return;
    const msg = input.trim();
    setInput("");
    try {
      await sendMessage.mutateAsync({
        conversationId: activeConvId,
        message: msg,
      });
    } catch {
      toast.error("Failed to send message");
    }
  };

  const handleDelete = async (convId: string) => {
    try {
      await deleteConv.mutateAsync(convId);
      if (activeConvId === convId) setActiveConvId(null);
    } catch {
      toast.error("Could not delete conversation");
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full py-20">
        <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex h-full gap-3 p-4 min-h-0">
      {/* Sidebar */}
      <aside className="w-56 shrink-0 flex flex-col gap-2">
        <button
          onClick={handleNewConversation}
          disabled={startConv.isPending}
          className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-sky-500 text-white text-sm font-semibold hover:bg-sky-600 transition-colors cursor-pointer disabled:opacity-60"
        >
          <Plus className="w-4 h-4" />
          New Session
        </button>
        <div className="flex-1 overflow-y-auto flex flex-col gap-1 mt-1">
          {conversations.length === 0 && (
            <p className="text-xs text-gray-400 text-center py-6">
              No sessions yet. Start one!
            </p>
          )}
          {conversations.map((c) => (
            <div
              key={c.id}
              className={`group flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer text-sm transition-colors ${
                activeConvId === c.id
                  ? "bg-sky-100 text-sky-800 font-medium"
                  : "hover:bg-gray-100 text-gray-700"
              }`}
              onClick={() => setActiveConvId(c.id)}
            >
              <MessageSquare className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate flex-1">{c.title}</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleDelete(c.id);
                }}
                className="hidden group-hover:flex text-red-400 hover:text-red-600"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      </aside>

      {/* Chat area */}
      <div className="flex-1 flex flex-col bg-white rounded-2xl shadow-sm border border-gray-100 min-w-0">
        {!activeConvId ? (
          <div className="flex-1 flex flex-col items-center justify-center text-gray-400 gap-3">
            <Bot className="w-12 h-12 text-sky-200" />
            <p className="text-sm">
              Start a new study session to chat with your AI tutor
            </p>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3 min-h-0">
              {isFetching && messages.length === 0 && (
                <div className="flex justify-center py-4">
                  <div className="w-5 h-5 border-2 border-sky-400 border-t-transparent rounded-full animate-spin" />
                </div>
              )}
              {messages.length === 0 && !isFetching && (
                <div className="flex flex-col items-center justify-center flex-1 text-gray-400 gap-2 py-6">
                  <Bot className="w-8 h-8 text-sky-300" />
                  <p className="text-sm">
                    Ask me anything! I'm here to help you learn.
                  </p>
                </div>
              )}
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  {m.role === "assistant" && (
                    <div className="w-7 h-7 rounded-full bg-sky-100 flex items-center justify-center shrink-0 mr-2">
                      <Bot className="w-4 h-4 text-sky-600" />
                    </div>
                  )}
                  <div
                    className={`max-w-[70%] px-4 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap ${
                      m.role === "user"
                        ? "bg-sky-500 text-white rounded-br-sm"
                        : "bg-gray-100 text-gray-800 rounded-bl-sm"
                    }`}
                  >
                    {m.content}
                  </div>
                </div>
              ))}
              {sendMessage.isPending && (
                <div className="flex justify-start">
                  <div className="w-7 h-7 rounded-full bg-sky-100 flex items-center justify-center shrink-0 mr-2">
                    <Bot className="w-4 h-4 text-sky-600" />
                  </div>
                  <div className="bg-gray-100 rounded-2xl rounded-bl-sm px-4 py-3 flex gap-1.5">
                    <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce [animation-delay:0ms]" />
                    <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce [animation-delay:150ms]" />
                    <span className="w-2 h-2 bg-gray-400 rounded-full animate-bounce [animation-delay:300ms]" />
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>

            <div className="p-3 border-t border-gray-100">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) =>
                    e.key === "Enter" && !e.shiftKey && handleSend()
                  }
                  placeholder="Ask a question…"
                  className="flex-1 rounded-xl border border-gray-200 px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 bg-gray-50"
                />
                <button
                  onClick={handleSend}
                  disabled={!input.trim() || sendMessage.isPending}
                  className="w-10 h-10 flex items-center justify-center rounded-xl bg-sky-500 text-white hover:bg-sky-600 transition-colors cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── History View ──────────────────────────────────────────────────────────────

function HistoryView() {
  const { data: conversations = [], isLoading } = useStudentConversations();
  const deleteConv = useDeleteConversation();

  const handleDelete = async (id: string) => {
    try {
      await deleteConv.mutateAsync(id);
      toast.success("Session deleted");
    } catch {
      toast.error("Could not delete session");
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4">
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="px-6 py-4 border-b border-gray-100">
          <h2 className="font-semibold text-gray-800">Past Study Sessions</h2>
          <p className="text-xs text-gray-500 mt-0.5">
            {conversations.length} sessions total
          </p>
        </div>
        {conversations.length === 0 && (
          <div className="flex flex-col items-center py-12 text-gray-400 gap-2">
            <Bot className="w-10 h-10 text-sky-200" />
            <p className="text-sm">No sessions yet</p>
          </div>
        )}
        <ul className="divide-y divide-gray-50">
          {conversations.map((c) => (
            <li
              key={c.id}
              className="flex items-center gap-4 px-6 py-4 hover:bg-gray-50 transition-colors"
            >
              <div className="w-9 h-9 rounded-full bg-sky-100 flex items-center justify-center shrink-0">
                <MessageSquare className="w-4 h-4 text-sky-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-gray-800 truncate">
                  {c.title}
                </p>
                <p className="text-xs text-gray-400">
                  {new Date(c.updated_at).toLocaleDateString()}
                </p>
              </div>
              <button
                onClick={() => handleDelete(c.id)}
                className="text-gray-300 hover:text-red-500 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ── Entry point ───────────────────────────────────────────────────────────────

export default function StudentAITutor() {
  const location = useLocation();
  const sub = location.pathname.split("/").pop() ?? "chat";
  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, type: "spring", bounce: 0.18 }} className="h-full">
      {sub === "history" ? <HistoryView /> : <ChatView />}
    </motion.div>
  );
}
