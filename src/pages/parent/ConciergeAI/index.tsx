import { Bot, Copy, RotateCcw, Send, Square } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import ReactMarkdown from "react-markdown";
import { useSearchParams } from "react-router-dom";
import { useParentChildren } from "../../../hooks/parent/useParentChildren";
import { useConciergeStream } from "../../../hooks/useConciergeStream";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  error?: boolean;
}

const WELCOME: ChatMessage = {
  id: "welcome",
  role: "assistant",
  content:
    "Hello! I'm your **Family AI Assistant**. Ask me about your child's progress, school policies, fees, attendance, or anything school-related. How can I help you today?",
};

export default function ParentConciergeAI() {
  const { data: children } = useParentChildren();
  const { isStreaming, stream, abort } = useConciergeStream();
  const [searchParams, setSearchParams] = useSearchParams();

  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME]);
  const [input, setInput] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const userScrolledUp = useRef(false);
  const activeIdRef = useRef<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const handledPrefillRef = useRef(false);

  const childNames =
    children && children.length > 0
      ? children.map((c) => c.name).join(", ")
      : null;

  const suggestedPrompts = childNames
    ? [
        `How is ${children![0].name} performing this term?`,
        `What are the upcoming fee deadlines?`,
        `Explain the school's absence policy`,
        `Help me write a message to a teacher`,
      ]
    : [
        "How do I check my child's grades?",
        "What are the upcoming fee deadlines?",
        "Explain the school's absence policy",
        "Help me write a message to a teacher",
      ];

  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    const onScroll = () => {
      userScrolledUp.current =
        el.scrollTop < el.scrollHeight - el.clientHeight - 60;
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!userScrolledUp.current) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  async function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isStreaming) return;
    setInput("");
    userScrolledUp.current = false;

    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: trimmed,
    };
    const assistantId = crypto.randomUUID();
    activeIdRef.current = assistantId;

    setMessages((prev) => [
      ...prev,
      userMsg,
      { id: assistantId, role: "assistant", content: "" },
    ]);

    let acc = "";
    const contextHint = childNames ? ` (Context: parent of ${childNames})` : "";

    await stream(
      { message: trimmed + contextHint },
      {
        onDelta: (delta) => {
          acc += delta;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, content: acc } : m,
            ),
          );
        },
        onError: () => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: "Something went wrong. Please try again.",
                    error: true,
                  }
                : m,
            ),
          );
          toast.error("AI assistant unavailable.");
        },
      },
    );
  }

  function retry(userContent: string) {
    setMessages((prev) => {
      const idx = prev.findIndex((m) => m.content === userContent);
      if (idx < 0) return prev;
      return prev.slice(0, idx + 1);
    });
    void send(userContent);
  }

  function copyMessage(content: string) {
    navigator.clipboard
      .writeText(content)
      .then(() => toast.success("Copied"))
      .catch(() => toast.error("Copy failed"));
  }

  useEffect(() => {
    const prompt = searchParams.get("prompt")?.trim();
    const autoRun = searchParams.get("autorun") === "1";

    if (!prompt || handledPrefillRef.current) {
      return;
    }

    handledPrefillRef.current = true;
    setInput(prompt);

    if (autoRun) {
      void send(prompt);
    }

    setSearchParams({}, { replace: true });
  }, [isStreaming, searchParams, setSearchParams]);

  const showPrompts = messages.length === 1 && messages[0].id === "welcome";

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex flex-col h-full"
    >
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 bg-white shrink-0">
        <div className="w-9 h-9 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm shrink-0">
          <Bot className="w-4 h-4 text-white" />
        </div>
        <div>
          <h1 className="text-sm font-black text-gray-900">
            Family AI Assistant
          </h1>
          <p className="text-[10px] text-gray-400">
            Ask about your child, fees, policies, or school events
          </p>
        </div>
      </div>

      {/* Message list */}
      <div
        ref={contentRef}
        className="flex-1 overflow-y-auto px-4 py-4 space-y-3"
      >
        <AnimatePresence initial={false}>
          {messages.map((msg) => (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.25 }}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              {msg.role === "user" ? (
                <div className="max-w-[80%] bg-indigo-600 text-white rounded-2xl rounded-br-sm px-3.5 py-2.5 text-sm leading-relaxed">
                  {msg.content}
                </div>
              ) : (
                <div className="max-w-[85%] group">
                  <div
                    className={`bg-white border rounded-2xl rounded-bl-sm px-4 py-3 text-sm leading-relaxed shadow-sm ${
                      msg.error
                        ? "border-red-200 text-red-600"
                        : "border-gray-100 text-gray-800"
                    }`}
                  >
                    {msg.content === "" ? (
                      <span className="inline-flex gap-0.5 items-center">
                        {[0, 1, 2].map((i) => (
                          <span
                            key={i}
                            className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce"
                            style={{ animationDelay: `${i * 0.15}s` }}
                          />
                        ))}
                      </span>
                    ) : (
                      <>
                        <div className="prose prose-sm max-w-none">
                          <ReactMarkdown>{msg.content}</ReactMarkdown>
                        </div>
                        {isStreaming && activeIdRef.current === msg.id && (
                          <span className="inline-flex gap-0.5 ms-1 align-middle">
                            {[0, 1, 2].map((i) => (
                              <span
                                key={i}
                                className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-bounce"
                                style={{ animationDelay: `${i * 0.15}s` }}
                              />
                            ))}
                          </span>
                        )}
                      </>
                    )}
                  </div>
                  {/* Action row - visible on hover */}
                  <div className="flex items-center gap-1.5 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => copyMessage(msg.content)}
                      title="Copy"
                      className="p-1 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                    </button>
                    {msg.error && (
                      <button
                        onClick={() => {
                          const userMsg = messages[messages.indexOf(msg) - 1];
                          if (userMsg) retry(userMsg.content);
                        }}
                        title="Retry"
                        className="p-1 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              )}
            </motion.div>
          ))}
        </AnimatePresence>

        {/* Suggested prompts */}
        {showPrompts && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2"
          >
            {suggestedPrompts.map((p) => (
              <button
                key={p}
                onClick={() => void send(p)}
                className="text-start text-xs text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-100 rounded-xl px-3 py-2.5 transition-colors leading-snug cursor-pointer"
              >
                {p}
              </button>
            ))}
          </motion.div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input bar */}
      <div className="shrink-0 px-4 py-3 border-t border-gray-100 bg-white">
        <div className="flex items-end gap-2">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                void send(input);
              }
            }}
            placeholder="Ask about your child, fees, or school policies..."
            rows={1}
            className="flex-1 resize-none border border-gray-200 rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 leading-snug"
            style={{ maxHeight: 120, overflowY: "auto" }}
          />
          {isStreaming ? (
            <button
              onClick={() => abort()}
              className="w-9 h-9 rounded-xl bg-red-100 text-red-600 flex items-center justify-center hover:bg-red-200 transition-colors cursor-pointer shrink-0"
              title="Stop"
            >
              <Square className="w-4 h-4 fill-current" />
            </button>
          ) : (
            <button
              onClick={() => void send(input)}
              disabled={!input.trim()}
              className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer shrink-0"
              title="Send"
            >
              <Send className="w-4 h-4" />
            </button>
          )}
        </div>
        <p className="text-[10px] text-gray-300 mt-1.5 text-center">
          Enter to send - Shift+Enter for new line
        </p>
      </div>
    </motion.div>
  );
}
