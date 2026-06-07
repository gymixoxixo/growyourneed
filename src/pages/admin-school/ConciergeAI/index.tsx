import { useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Bot,
  Brain,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  Database,
  Eye,
  File,
  FileCode,
  FileSpreadsheet,
  FileText,
  Globe,
  GraduationCap,
  Hash,
  History,
  Image,
  Layers,
  Link,
  Loader2,
  MapPin,
  MessageCircleQuestion,
  MessageSquarePlus,
  Paperclip,
  Plus,
  Radio,
  RefreshCw,
  RotateCcw,
  Search,
  Send,
  Settings2,
  Shield,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  User,
  Video,
  X,
  Zap,
} from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ReactMarkdown from "react-markdown";
import { useLocation } from "react-router-dom";
import ConfirmModal from "../../../components/ConfirmModal";
import type { Conversation } from "../../../hooks/admin-school/useConversations";
import {
  useConversationMessages,
  useConversations,
  useDeleteConversation,
  useSubmitConciergeFeedback,
} from "../../../hooks/admin-school/useConversations";
import {
  useConciergeDocuments,
  useDeleteConciergeDocument,
  useIngestDocument,
  useIngestFile,
} from "../../../hooks/admin-school/useDocuments";
import type {
  Citation,
  Confidence,
  StreamAttachment,
} from "../../../hooks/useConciergeStream";
import { useConciergeStream } from "../../../hooks/useConciergeStream";
import type {
  TrainingJob,
  TrainingSource,
} from "../../../hooks/admin-school/useTraining";
import {
  useCreateTrainingSource,
  useDeleteTrainingSource,
  useKnowledgeStats,
  useStartTrainingJob,
  useTrainingJobs,
  useTrainingJobStatus,
  useTrainingSources,
} from "../../../hooks/admin-school/useTraining";

/* ═══ TYPES ═══ */
type Attachment = StreamAttachment;
type IngestStatus = "idle" | "ingesting" | "succeeded" | "failed";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: Date;
  messageId?: string;
  confidence?: Confidence;
  citations?: Citation[];
  searchMethod?: string;
  feedback?: "up" | "down" | null;
  attachment?: Attachment;
}

/* ═══ TILT HOOK ═══ */
function useTilt(ref: React.RefObject<HTMLDivElement | null>, intensity = 3) {
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [active, setActive] = useState(false);
  const onMove = useCallback(
    (e: React.MouseEvent) => {
      if (!ref.current) return;
      const r = ref.current.getBoundingClientRect();
      setPos({
        x: (e.clientX - r.left) / r.width - 0.5,
        y: (e.clientY - r.top) / r.height - 0.5,
      });
      setActive(true);
    },
    [ref],
  );
  const onLeave = useCallback(() => {
    setPos({ x: 0, y: 0 });
    setActive(false);
  }, []);
  const style: React.CSSProperties = {
    transform: `perspective(1200px) rotateY(${pos.x * intensity}deg) rotateX(${-pos.y * intensity}deg)`,
    transition: active
      ? "transform .05s ease-out"
      : "transform .6s cubic-bezier(.3,0,.2,1)",
    transformStyle: "preserve-3d" as const,
  };
  return { style, onMove, onLeave };
}

/* ═══ TOAST STYLE ═══ */
const toastOk = {
  style: {
    background: "#fff",
    color: "#059669",
    borderRadius: "1rem",
    border: "1px solid #a7f3d0",
    boxShadow: "0 20px 60px rgba(0,0,0,.08)",
    fontWeight: 600,
    fontSize: ".82rem",
  } as React.CSSProperties,
  iconTheme: { primary: "#10b981", secondary: "#fff" },
};
const toastErr = {
  style: {
    background: "#fff",
    color: "#ef4444",
    borderRadius: "1rem",
    border: "1px solid #fecaca",
    boxShadow: "0 20px 60px rgba(0,0,0,.08)",
    fontWeight: 600,
    fontSize: ".82rem",
  } as React.CSSProperties,
};

/* ═══════════════════════════════════════════════════════════════
   MAIN COMPONENT
   ═══════════════════════════════════════════════════════════════ */
export default function ConciergeAI() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const location = useLocation();

  // ── Chat state ──
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "1",
      role: "assistant",
      content:
        "Hello! I am your AI Concierge. How can I assist you with school operations today?",
      timestamp: new Date(),
    },
  ]);
  const [input, setInput] = useState("");
  const [activeTab, setActiveTab] = useState<"chat" | "documents" | "training">(
    () => {
      const p = location.pathname.split("/").pop();
      if (p === "documents") return "documents";
      if (p === "training") return "training";
      return "chat";
    },
  );

  useEffect(() => {
    const p = location.pathname.split("/").pop();
    if (p === "documents") setActiveTab("documents");
    else if (p === "training") setActiveTab("training");
    else if (p === "chat") setActiveTab("chat");
  }, [location.pathname]);

  const [conversationId, setConversationId] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const messagesContainerRef = useRef<HTMLDivElement>(null);
  const skipNextLoadRef = useRef(false);
  const userScrolledUpRef = useRef(false);
  const [lastFailedInput, setLastFailedInput] = useState<string | null>(null);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const attachMenuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { abort, isStreaming, stream, streamWithFile } = useConciergeStream();
  const ingestFileMutation = useIngestFile();
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingFileType, setPendingFileType] = useState<string>("");
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [linkDraft, setLinkDraft] = useState("");
  const [linkError, setLinkError] = useState<string | null>(null);

  // Conversations
  const { data: conversations } = useConversations();
  const { data: loadedMessages } = useConversationMessages(conversationId);
  const deleteConversation = useDeleteConversation();
  const feedbackMutation = useSubmitConciergeFeedback();
  const [confirmDeleteConvId, setConfirmDeleteConvId] = useState<string | null>(
    null,
  );

  // Documents
  const { data: documents, isLoading: isLoadingDocs } = useConciergeDocuments();
  const ingestMutation = useIngestDocument();
  const deleteDocument = useDeleteConciergeDocument();
  const [isAddDocModalOpen, setIsAddDocModalOpen] = useState(false);
  const [newDoc, setNewDoc] = useState({
    title: "",
    content: "",
    type: "policy",
  });
  const [docMode, setDocMode] = useState<"text" | "file">("text");
  const [docFile, setDocFile] = useState<File | null>(null);
  const docFileInputRef = useRef<HTMLInputElement>(null);
  const [ingestStatus, setIngestStatus] = useState<IngestStatus>("idle");
  const isDocumentIngesting =
    ingestStatus === "ingesting" ||
    ingestMutation.isPending ||
    ingestFileMutation.isPending;
  const [confirmDeleteDocId, setConfirmDeleteDocId] = useState<string | null>(
    null,
  );

  // Training
  const { data: trainingSources } = useTrainingSources();
  const { data: trainingJobs } = useTrainingJobs();
  const { data: knowledgeStats } = useKnowledgeStats();
  const createSource = useCreateTrainingSource();
  const deleteSource = useDeleteTrainingSource();
  const startJob = useStartTrainingJob();
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const { data: activeJobStatus } = useTrainingJobStatus(activeJobId);
  const [showAddSource, setShowAddSource] = useState(false);
  const [sourceType, setSourceType] = useState<"text" | "qa_pair">("text");
  const [newSource, setNewSource] = useState({
    title: "",
    content: "",
    question: "",
    answer: "",
  });
  const [confirmDeleteSourceId, setConfirmDeleteSourceId] = useState<
    string | null
  >(null);

  // Refs for tilt
  const mainRef = useRef<HTMLDivElement>(null);
  const mainTilt = useTilt(mainRef, 1.5);

  // Close attach menu
  useEffect(() => {
    const h = (e: MouseEvent) => {
      if (
        attachMenuRef.current &&
        !attachMenuRef.current.contains(e.target as Node)
      )
        setShowAttachMenu(false);
    };
    if (showAttachMenu) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [showAttachMenu]);

  const handleAttachOption = (type: string) => {
    setShowAttachMenu(false);
    if (type === "Paste Link") {
      setLinkDraft("");
      setLinkError(null);
      setIsLinkModalOpen(true);
      return;
    }
    const acceptMap: Record<string, string> = {
      File: ".pdf,.docx,.doc,.txt,.csv,.md",
      Image: "image/jpeg,image/png,image/gif,image/webp",
      Document: ".pdf,.docx,.doc,.txt,.md",
      Spreadsheet: ".csv,.xlsx,.xls",
      Video: "video/mp4,video/webm,video/quicktime",
    };
    if (fileInputRef.current) {
      fileInputRef.current.accept = acceptMap[type] || "*/*";
      fileInputRef.current.click();
    }
  };

  const closeLinkModal = () => {
    setIsLinkModalOpen(false);
    setLinkDraft("");
    setLinkError(null);
  };

  const handleSubmitLinkReference = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = linkDraft.trim();
    if (!trimmed) {
      setLinkError(t("ai.link_required", "Paste a URL to reference."));
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(trimmed);
    } catch {
      setLinkError(
        t("ai.link_invalid", "Enter a valid URL that starts with http or https."),
      );
      return;
    }

    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      setLinkError(
        t("ai.link_invalid", "Enter a valid URL that starts with http or https."),
      );
      return;
    }

    setInput((prev) =>
      prev ? `${prev}\n${parsedUrl.toString()}` : parsedUrl.toString(),
    );
    closeLinkModal();
    toast.success(t("ai.link_added", "Link added to the message"), toastOk);
  };

  const handleFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = "";

    // Validate size (10 MB)
    if (file.size > 10 * 1024 * 1024) {
      toast.error("File too large. Maximum 10 MB.", toastErr);
      return;
    }

    // Determine display type
    let fileType = "file";
    if (file.type.startsWith("image/")) fileType = "image";
    else if (file.type.startsWith("video/")) fileType = "video";
    else if (
      file.type.includes("spreadsheet") ||
      file.name.match(/\.(csv|xlsx?)$/i)
    )
      fileType = "spreadsheet";
    else if (
      file.type.includes("pdf") ||
      file.type.includes("word") ||
      file.name.match(/\.(pdf|docx?|txt|md)$/i)
    )
      fileType = "document";

    setPendingFile(file);
    setPendingFileType(fileType);
    toast.success(
      `"${file.name}" attached — send a message to analyze it`,
      toastOk,
    );
  };

  const scrollToBottom = () => {
    if (!userScrolledUpRef.current)
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    const c = messagesContainerRef.current;
    if (!c) return;
    const h = () => {
      const { scrollTop, scrollHeight, clientHeight } = c;
      userScrolledUpRef.current = scrollHeight - scrollTop - clientHeight > 100;
    };
    c.addEventListener("scroll", h, { passive: true });
    return () => c.removeEventListener("scroll", h);
  }, []);

  useEffect(() => {
    return () => {
      abort();
    };
  }, [abort]);

  useEffect(() => {
    if (isStreaming) return;
    if (skipNextLoadRef.current) {
      skipNextLoadRef.current = false;
      return;
    }
    if (loadedMessages && conversationId) {
      const mapped: Message[] = loadedMessages.map((m) => {
        let confidence: Confidence | undefined;
        let citations: Citation[] | undefined;
        let searchMethod: string | undefined;
        let attachment: Attachment | undefined;
        if (m.confidence_json) {
          try {
            confidence = JSON.parse(m.confidence_json);
          } catch {
            /* malformed JSON — ignore */
          }
        }
        if (m.citations_json) {
          try {
            citations = JSON.parse(m.citations_json);
          } catch {
            /* malformed JSON — ignore */
          }
        }
        if (m.attachment_json) {
          try {
            attachment = JSON.parse(m.attachment_json);
          } catch {
            /* malformed JSON — ignore */
          }
        }
        if (m.search_method) searchMethod = m.search_method;
        return {
          id: m.id,
          role: m.role,
          content: m.content,
          timestamp: new Date(m.created_at),
          messageId: m.role === "assistant" ? m.id : undefined,
          confidence,
          citations,
          searchMethod,
          attachment,
        };
      });
      setMessages(
        mapped.length > 0
          ? mapped
          : [
              {
                id: "1",
                role: "assistant",
                content:
                  "Hello! I am your AI Concierge. How can I assist you with school operations today?",
                timestamp: new Date(),
              },
            ],
      );
    }
  }, [loadedMessages, conversationId, isStreaming]);

  const handleNewChat = () => {
    abort();
    setConversationId(null);
    setMessages([
      {
        id: "1",
        role: "assistant",
        content:
          "Hello! I am your AI Concierge. How can I assist you with school operations today?",
        timestamp: new Date(),
      },
    ]);
    setShowHistory(false);
  };

  const handleLoadConversation = (conv: Conversation) => {
    setConversationId(conv.id);
    setShowHistory(false);
  };

  const closeDeleteConversationModal = () => {
    if (deleteConversation.isPending) return;
    setConfirmDeleteConvId(null);
  };

  const closeDeleteDocumentModal = () => {
    if (deleteDocument.isPending) return;
    setConfirmDeleteDocId(null);
  };

  const closeDeleteSourceModal = () => {
    if (deleteSource.isPending) return;
    setConfirmDeleteSourceId(null);
  };

  const handleDeleteConversation = async () => {
    const targetId = confirmDeleteConvId;
    if (!targetId) return;
    try {
      await deleteConversation.mutateAsync(targetId);
      if (conversationId === targetId) handleNewChat();
      toast.success(
        t("ai.conversation_deleted", "Conversation deleted"),
        toastOk,
      );
      setConfirmDeleteConvId(null);
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("ai.conversation_delete_failed", "Failed to delete conversation"),
        toastErr,
      );
    }
  };

  const handleDeleteDocument = () => {
    const targetId = confirmDeleteDocId;
    if (!targetId) return;
    deleteDocument.mutate(targetId, {
      onSuccess: () => setConfirmDeleteDocId(null),
    });
  };

  const handleDeleteTrainingSource = () => {
    const targetId = confirmDeleteSourceId;
    if (!targetId) return;
    deleteSource.mutate(targetId, {
      onSuccess: () => setConfirmDeleteSourceId(null),
    });
  };

  const handleSend = async (retryMessage?: string) => {
    if (isStreaming) return;

    const messageText = retryMessage ?? input.trim();
    const fileToSend = pendingFile;
    const fileType = pendingFileType;

    if (!messageText && !fileToSend) return;

    const userAttachment: Attachment | undefined = fileToSend
      ? {
          name: fileToSend.name,
          type: fileToSend.type,
          size: fileToSend.size,
          url: "",
        }
      : undefined;

    const userMessage: Message = {
      id: Date.now().toString(),
      role: "user",
      content: messageText || `[Attached: ${fileToSend?.name}]`,
      timestamp: new Date(),
      attachment: userAttachment,
    };
    setMessages((prev) => [...prev, userMessage]);
    if (!retryMessage) setInput("");
    setPendingFile(null);
    setPendingFileType("");
    setLastFailedInput(null);
    userScrolledUpRef.current = false;
    const assistantMsgId = (Date.now() + 1).toString();
    setMessages((prev) => [
      ...prev,
      {
        id: assistantMsgId,
        role: "assistant",
        content: "",
        timestamp: new Date(),
      },
    ]);

    try {
      let accumulatedText = "";
      let msgConfidence: Confidence | undefined;
      let msgCitations: Citation[] | undefined;
      let msgSearchMethod: string | undefined;
      let serverMsgId: string | undefined;
      let streamErrored = false;

      if (fileToSend) {
        // File attached — use multipart endpoint
        await streamWithFile(
          {
            file: fileToSend,
            message: messageText || `Analyze this ${fileType}`,
            conversationId: conversationId ?? undefined,
          },
          {
            onDelta: (text) => {
              accumulatedText += text;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, content: accumulatedText }
                    : m,
                ),
              );
            },
            onMeta: (meta) => {
              if (meta.conversationId && !conversationId) {
                skipNextLoadRef.current = true;
                setConversationId(meta.conversationId);
                queryClient.invalidateQueries({ queryKey: ["conversations"] });
              }
              if (meta.confidence) msgConfidence = meta.confidence;
              if (meta.citations) msgCitations = meta.citations;
              if (meta.searchMethod) msgSearchMethod = meta.searchMethod;
              if (meta.messageId) serverMsgId = meta.messageId;
              if (meta.attachment) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === userMessage.id
                      ? { ...m, attachment: meta.attachment }
                      : m,
                  ),
                );
              }
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        messageId: serverMsgId,
                        confidence: msgConfidence,
                        citations: msgCitations,
                        searchMethod: msgSearchMethod,
                      }
                    : m,
                ),
              );
            },
            onDone: () => undefined,
            onError: (message) => {
              streamErrored = true;
              toast.error(message || "Failed to get AI response", toastErr);
              setLastFailedInput(messageText || null);
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        content:
                          "I encountered an error while processing your request. Please try again later.",
                      }
                    : m,
                ),
              );
            },
          },
        );
      } else {
        // Text-only — use JSON endpoint
        await stream(
          {
            message: messageText,
            conversationId: conversationId ?? undefined,
          },
          {
            onDelta: (text) => {
              accumulatedText += text;
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? { ...m, content: accumulatedText }
                    : m,
                ),
              );
            },
            onMeta: (meta) => {
              if (meta.conversationId && !conversationId) {
                skipNextLoadRef.current = true;
                setConversationId(meta.conversationId);
                queryClient.invalidateQueries({ queryKey: ["conversations"] });
              }
              if (meta.confidence) msgConfidence = meta.confidence;
              if (meta.citations) msgCitations = meta.citations;
              if (meta.searchMethod) msgSearchMethod = meta.searchMethod;
              if (meta.messageId) serverMsgId = meta.messageId;
              if (meta.attachment) {
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === userMessage.id
                      ? { ...m, attachment: meta.attachment }
                      : m,
                  ),
                );
              }
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        messageId: serverMsgId,
                        confidence: msgConfidence,
                        citations: msgCitations,
                        searchMethod: msgSearchMethod,
                      }
                    : m,
                ),
              );
            },
            onDone: () => undefined,
            onError: (message) => {
              streamErrored = true;
              toast.error(message || "Failed to get AI response", toastErr);
              setLastFailedInput(messageText || null);
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === assistantMsgId
                    ? {
                        ...m,
                        content:
                          "I encountered an error while processing your request. Please try again later.",
                      }
                    : m,
                ),
              );
            },
          },
        );
      }

      if (!accumulatedText && !streamErrored) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  content: "I apologize, but I could not generate a response.",
                }
              : m,
          ),
        );
      }

    } catch {
      toast.error("Failed to get AI response", toastErr);
      setLastFailedInput(messageText || null);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                content:
                  "I encountered an error while processing your request. Please try again later.",
              }
            : m,
        ),
      );
    }
  };

  const handleFeedback = (
    msgId: string,
    messageId: string | undefined,
    rating: "up" | "down",
  ) => {
    if (!messageId) return;
    feedbackMutation.mutate(
      {
        messageId,
        conversationId,
        rating,
      },
      {
        onSuccess: () => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === msgId ? { ...m, feedback: rating } : m,
            ),
          );
          toast.success(
            rating === "up"
              ? "Thanks for the feedback!"
              : "Sorry, we'll improve",
            toastOk,
          );
        },
        onError: () => toast.error("Failed to submit feedback", toastErr),
      },
    );
  };

  const handleCopyMessage = useCallback((content: string) => {
    navigator.clipboard.writeText(content).then(
      () => toast.success("Copied!", toastOk),
      () => toast.error("Failed to copy", toastErr),
    );
  }, []);

  const handleRetry = () => {
    if (lastFailedInput) {
      setMessages((prev) => prev.slice(0, -1));
      handleSend(lastFailedInput);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey && !isStreaming) {
      e.preventDefault();
      handleSend();
    }
  };

  const resetDocumentForm = () => {
    setNewDoc({ title: "", content: "", type: "policy" });
    setDocFile(null);
    setDocMode("text");
    setIngestStatus("idle");
    if (docFileInputRef.current) docFileInputRef.current.value = "";
  };

  const closeDocumentModal = () => {
    if (isDocumentIngesting) return;
    setIsAddDocModalOpen(false);
    resetDocumentForm();
  };

  const handleSubmitDocument = async () => {
    if (
      isDocumentIngesting ||
      !newDoc.title ||
      (docMode === "text" ? !newDoc.content : !docFile)
    ) {
      return;
    }

    setIngestStatus("ingesting");
    try {
      if (docMode === "file" && docFile) {
        const formData = new FormData();
        formData.append("file", docFile);
        formData.append("type", newDoc.type);
        await ingestFileMutation.mutateAsync(formData);
      } else {
        await ingestMutation.mutateAsync(newDoc);
      }
      setIngestStatus("succeeded");
      setIsAddDocModalOpen(false);
      resetDocumentForm();
    } catch {
      setIngestStatus("failed");
    }
  };

  /* ═══ RENDER ═══ */
  return (
    <>
      <style>{styles}</style>

      <div
        ref={mainRef}
        onMouseMove={mainTilt.onMove}
        onMouseLeave={mainTilt.onLeave}
        style={{ ...mainTilt.style, animation: "aiSlide .7s ease-out" }}
        className="flex-1 flex flex-col min-h-0 m-2 sm:m-3 relative"
      >
        <div className="ai-main-card flex flex-col min-h-0">
          {/* Specular highlight */}
          <div
            className="absolute top-0 inset-x-[6%] h-px z-20"
            style={{
              background:
                "linear-gradient(90deg,transparent,rgba(255,255,255,.95),transparent)",
            }}
          />
          {/* Noise */}
          <div
            className="absolute inset-0 rounded-[inherit] pointer-events-none opacity-[0.012] z-1"
            style={{
              backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E")`,
            }}
          />

          {/* ═══ TAB BAR ═══ */}
          <div className="ai-tab-bar relative z-10 shrink-0">
            <div
              className="absolute inset-0 rounded-t-[inherit] pointer-events-none opacity-[0.016]"
              style={{
                backgroundImage:
                  "repeating-linear-gradient(90deg,transparent,transparent 2px,rgba(0,0,0,.1) 2px,rgba(0,0,0,.1) 3px)",
              }}
            />
            <div className="relative z-10 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="ai-logo-badge">
                  <div className="ai-logo-inner">
                    <Bot className="w-5 h-5 sm:w-[1.35rem] sm:h-[1.35rem] text-white" />
                  </div>
                  <div
                    className="absolute inset-0 rounded-[inherit] pointer-events-none"
                    style={{
                      background:
                        "linear-gradient(145deg,rgba(255,255,255,.28) 0%,transparent 50%,rgba(0,0,0,.06) 100%)",
                    }}
                  />
                </div>
                <div className="hidden sm:block">
                  <h2 className="text-sm sm:text-base font-black text-slate-800 tracking-tight">
                    AI Concierge
                  </h2>
                  <p className="text-[0.55rem] sm:text-[0.6rem] text-slate-400">
                    School Operations Assistant
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* ═══════════════════════════════════════
              CHAT TAB
              ═══════════════════════════════════════ */}
          {activeTab === "chat" && (
            <>
              {/* Messages */}
              <div
                ref={messagesContainerRef}
                className="flex-1 overflow-y-auto ai-scroll relative z-10"
                role="log"
                aria-live="polite"
                aria-label="Chat messages"
                style={{
                  background:
                    "linear-gradient(180deg,#fafafc 0%,#f5f3ff08 50%,#fafafc 100%)",
                }}
              >
                <div className="p-3 sm:p-4 lg:p-5 space-y-3 sm:space-y-4">
                  {messages.map((msg) => (
                    <div
                      key={msg.id}
                      className={`flex gap-2.5 sm:gap-3 max-w-[90%] sm:max-w-[85%] ${msg.role === "user" ? "ms-auto flex-row-reverse" : ""}`}
                      style={{ animation: "aiSlide .35s ease-out" }}
                    >
                      {/* Avatar */}
                      <div
                        className={`w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                          msg.role === "user" ? "" : ""
                        }`}
                        style={{
                          background:
                            msg.role === "user"
                              ? "linear-gradient(135deg,#e0e7ff,#c7d2fe)"
                              : "linear-gradient(135deg,#6366f1,#4f46e5)",
                          boxShadow:
                            msg.role === "user"
                              ? "0 2px 6px rgba(99,102,241,.08),inset 0 1px 0 rgba(255,255,255,.5)"
                              : "0 3px 10px rgba(79,70,229,.2),inset 0 1px 0 rgba(255,255,255,.15)",
                          border:
                            msg.role === "user" ? "1px solid #c7d2fe" : "none",
                        }}
                      >
                        {msg.role === "user" ? (
                          <User className="w-3.5 h-3.5 text-indigo-600" />
                        ) : (
                          <Bot className="w-3.5 h-3.5 text-white" />
                        )}
                      </div>

                      <div
                        className={`flex flex-col gap-1 ${msg.role === "user" ? "items-end" : "items-start"}`}
                      >
                        {/* Bubble */}
                        <div
                          className={
                            msg.role === "user"
                              ? "ai-bubble-user"
                              : "ai-bubble-bot"
                          }
                        >
                          {msg.role === "user" ? (
                            <div>
                              {msg.attachment && (
                                <div className="flex items-center gap-2 mb-1.5 px-2.5 py-1.5 bg-indigo-100/60 rounded-lg border border-indigo-200/50">
                                  {msg.attachment.type.startsWith("image/") ? (
                                    <Image className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                                  ) : msg.attachment.type.includes(
                                      "spreadsheet",
                                    ) ||
                                    msg.attachment.name.match(
                                      /\.(csv|xlsx?)$/i,
                                    ) ? (
                                    <FileSpreadsheet className="w-3.5 h-3.5 text-green-600 shrink-0" />
                                  ) : msg.attachment.type.startsWith(
                                      "video/",
                                    ) ? (
                                    <Video className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                                  ) : (
                                    <FileText className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                                  )}
                                  <span className="text-[0.7rem] font-medium text-indigo-700 truncate max-w-[200px]">
                                    {msg.attachment.name}
                                  </span>
                                  <span className="text-[0.55rem] text-indigo-400">
                                    {(msg.attachment.size / 1024).toFixed(0)} KB
                                  </span>
                                </div>
                              )}
                              <p className="text-[0.78rem] sm:text-sm whitespace-pre-wrap">
                                {msg.content}
                              </p>
                            </div>
                          ) : (
                            <div className="text-[0.78rem] sm:text-sm prose prose-sm max-w-none prose-p:leading-relaxed prose-pre:bg-slate-50 prose-pre:text-slate-800 prose-pre:border prose-pre:border-slate-200 prose-pre:rounded-xl">
                              <ReactMarkdown>{msg.content}</ReactMarkdown>
                            </div>
                          )}
                        </div>

                        {/* Meta bar — assistant only */}
                        {msg.role === "assistant" && msg.content && (
                          <div className="flex flex-wrap items-center gap-1.5 px-0.5 mt-0.5">
                            {msg.confidence && (
                              <span
                                className={`ai-meta-badge ${
                                  msg.confidence.level === "high"
                                    ? "ai-meta-green"
                                    : msg.confidence.level === "medium"
                                      ? "ai-meta-amber"
                                      : msg.confidence.level === "low"
                                        ? "ai-meta-red"
                                        : "ai-meta-slate"
                                }`}
                                title={msg.confidence.reason}
                              >
                                <Shield className="w-2.5 h-2.5" />
                                {msg.confidence.level} (
                                {Math.round(msg.confidence.score * 100)}%)
                              </span>
                            )}
                            {msg.searchMethod &&
                              msg.searchMethod !== "none" && (
                                <span className="ai-meta-badge ai-meta-indigo">
                                  <Search className="w-2.5 h-2.5" />
                                  {msg.searchMethod}
                                </span>
                              )}
                            {msg.citations && msg.citations.length > 0 && (
                              <span className="ai-meta-badge ai-meta-violet">
                                <FileText className="w-2.5 h-2.5" />
                                {msg.citations.length} source
                                {msg.citations.length > 1 ? "s" : ""}
                              </span>
                            )}
                            {msg.messageId && (
                              <div className="flex items-center gap-0.5 ms-auto">
                                <button
                                  onClick={() => handleCopyMessage(msg.content)}
                                  className="ai-action-btn"
                                  title="Copy"
                                >
                                  <Copy className="w-3 h-3" />
                                </button>
                                <button
                                  onClick={() =>
                                    handleFeedback(msg.id, msg.messageId, "up")
                                  }
                                  disabled={!!msg.feedback}
                                  className={`ai-action-btn ${msg.feedback === "up" ? "ai-action-active-green" : ""}`}
                                >
                                  <ThumbsUp className="w-3 h-3" />
                                </button>
                                <button
                                  onClick={() =>
                                    handleFeedback(
                                      msg.id,
                                      msg.messageId,
                                      "down",
                                    )
                                  }
                                  disabled={!!msg.feedback}
                                  className={`ai-action-btn ${msg.feedback === "down" ? "ai-action-active-red" : ""}`}
                                >
                                  <ThumbsDown className="w-3 h-3" />
                                </button>
                              </div>
                            )}
                            {!msg.messageId && msg.content && (
                              <button
                                onClick={() => handleCopyMessage(msg.content)}
                                className="ai-action-btn ms-auto"
                                title="Copy"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        )}

                        {/* Citations */}
                        {msg.role === "assistant" &&
                          msg.citations &&
                          msg.citations.length > 0 &&
                          msg.content && (
                            <details className="w-full px-0.5 mt-0.5">
                              <summary className="text-[0.6rem] text-indigo-500 cursor-pointer hover:text-indigo-700 font-semibold">
                                View {msg.citations.length} source
                                {msg.citations.length > 1 ? "s" : ""}
                              </summary>
                              <div className="mt-1.5 space-y-1.5">
                                {msg.citations.map((c) => (
                                  <div
                                    key={c.index}
                                    className="ai-citation-card"
                                  >
                                    <span className="ai-citation-num">
                                      {c.index}
                                    </span>
                                    <div className="min-w-0 flex-1">
                                      <p className="font-semibold text-slate-700 truncate text-[0.62rem]">
                                        {c.title}
                                      </p>
                                      <p className="text-slate-400 line-clamp-2 text-[0.58rem]">
                                        {c.snippet}
                                      </p>
                                      <span className="text-indigo-500 text-[0.55rem] font-semibold">
                                        {c.relevance}% relevance
                                      </span>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </details>
                          )}

                        <span className="text-[0.55rem] text-slate-300 px-0.5 font-mono">
                          {msg.timestamp.toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      </div>
                    </div>
                  ))}

                  {isStreaming && (
                    <div
                      className="flex gap-2.5 max-w-[85%]"
                      style={{ animation: "aiSlide .3s ease-out" }}
                    >
                      <div
                        className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                        style={{
                          background: "linear-gradient(135deg,#6366f1,#4f46e5)",
                          boxShadow: "0 3px 10px rgba(79,70,229,.2)",
                        }}
                      >
                        <Bot className="w-3.5 h-3.5 text-white" />
                      </div>
                      <div className="ai-bubble-bot flex items-center gap-2">
                        <Loader2 className="w-4 h-4 text-indigo-500 animate-spin" />
                        <span className="text-[0.78rem] text-slate-400">
                          {t("ai.thinking")}
                        </span>
                      </div>
                    </div>
                  )}
                  {!isStreaming && lastFailedInput && (
                    <div
                      className="flex justify-center"
                      style={{ animation: "aiSlide .3s ease-out" }}
                    >
                      <button onClick={handleRetry} className="ai-retry-btn">
                        <RotateCcw className="w-4 h-4" />
                        Retry last message
                      </button>
                    </div>
                  )}
                  <div ref={messagesEndRef} />

                  {/* Quick suggestion chips */}
                  {messages.length <= 1 && !isStreaming && (
                    <div
                      className="flex flex-wrap gap-2 px-1 pb-2"
                      style={{ animation: "aiSlide .5s ease-out .2s both" }}
                    >
                      {[
                        {
                          icon: GraduationCap,
                          label: "Student Records",
                          prompt: "Show me student enrollment statistics",
                          color: "#6366f1",
                          bg: "#eef2ff",
                        },
                        {
                          icon: Award,
                          label: "Certificates",
                          prompt: "How do I issue certificates?",
                          color: "#f59e0b",
                          bg: "#fffbeb",
                        },
                        {
                          icon: Settings2,
                          label: "Configuration",
                          prompt: "What system settings are available?",
                          color: "#64748b",
                          bg: "#f8fafc",
                        },
                        {
                          icon: Eye,
                          label: "Overview",
                          prompt: "Give me an overview of the school dashboard",
                          color: "#8b5cf6",
                          bg: "#f5f3ff",
                        },
                        {
                          icon: Globe,
                          label: "Localization",
                          prompt: "How can I configure language settings?",
                          color: "#0ea5e9",
                          bg: "#f0f9ff",
                        },
                        {
                          icon: MapPin,
                          label: "Facilities",
                          prompt: "List all school buildings and rooms",
                          color: "#10b981",
                          bg: "#ecfdf5",
                        },
                        {
                          icon: Radio,
                          label: "Announcements",
                          prompt: "How do I send announcements?",
                          color: "#e11d48",
                          bg: "#fff1f2",
                        },
                      ].map(({ icon: Ic, label, prompt, color, bg }) => (
                        <button
                          key={label}
                          onClick={() => {
                            setInput(prompt);
                          }}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[0.68rem] font-semibold border transition-all hover:scale-[1.03] hover:shadow-sm cursor-pointer"
                          style={{
                            background: bg,
                            borderColor: `${color}30`,
                            color,
                          }}
                        >
                          <Ic className="w-3.5 h-3.5" />
                          {label}
                          <ArrowRight className="w-3 h-3 opacity-50" />
                        </button>
                      ))}
                    </div>
                  )}

                  {/* History drawer */}
                  {showHistory && (
                    <>
                      <div
                        className="fixed inset-0 z-30 bg-black/10 backdrop-blur-[2px]"
                        onClick={() => setShowHistory(false)}
                      />
                      <div
                        className="absolute inset-y-0 inset-s-0 w-68 sm:w-72 z-40 flex flex-col ai-history-drawer"
                        style={{ animation: "aiSlideRight .3s ease-out" }}
                      >
                        <div
                          className="flex items-center justify-between p-3 sm:p-4"
                          style={{ borderBottom: "1px solid #f1f5f9" }}
                        >
                          <h3 className="text-xs sm:text-sm font-black text-slate-800 flex items-center gap-2">
                            <History className="w-4 h-4 text-indigo-400" />
                            Chat History
                          </h3>
                          <button
                            onClick={() => setShowHistory(false)}
                            className="ai-close-btn-sm"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <div className="flex-1 overflow-y-auto ai-scroll p-2 space-y-1">
                          {!conversations?.length ? (
                            <p className="text-[0.65rem] text-slate-300 text-center py-10">
                              No previous chats
                            </p>
                          ) : (
                            conversations.map((conv: Conversation) => (
                              <div
                                key={conv.id}
                                className={`ai-history-item group ${conversationId === conv.id ? "ai-history-active" : ""}`}
                              >
                                <button
                                  onClick={() => handleLoadConversation(conv)}
                                  className="flex-1 text-start min-w-0"
                                >
                                  <p className="text-[0.68rem] font-semibold truncate text-slate-700">
                                    {conv.title}
                                  </p>
                                  <p className="text-[0.55rem] text-slate-300 font-mono">
                                    {new Date(
                                      conv.updated_at,
                                    ).toLocaleDateString()}
                                  </p>
                                </button>
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmDeleteConvId(conv.id);
                                  }}
                                  className="p-1 text-slate-300 hover:text-red-500 rounded opacity-0 group-hover:opacity-100 transition-all"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              {/* Input bar */}
              <div className="ai-input-bar relative z-10 shrink-0">
                <div
                  className="absolute top-0 inset-x-0 h-px"
                  style={{
                    background:
                      "linear-gradient(90deg,transparent 5%,#e2e8f0 30%,#e2e8f0 70%,transparent 95%)",
                  }}
                />
                <div
                  className="absolute top-px inset-x-0 h-px"
                  style={{
                    background:
                      "linear-gradient(90deg,transparent 10%,rgba(255,255,255,.6) 30%,rgba(255,255,255,.6) 70%,transparent 90%)",
                  }}
                />
                <div className="relative z-10">
                  <div className="ai-input-wrap">
                    <div className="flex gap-0.5 sm:gap-1 pb-0.5 ps-0.5">
                      <button
                        onClick={() => setShowHistory(!showHistory)}
                        className="ai-input-action"
                        title="Chat history"
                      >
                        <History className="w-4 h-4 sm:w-[1.15rem] sm:h-[1.15rem]" />
                      </button>
                      <button
                        onClick={handleNewChat}
                        className="ai-input-action"
                        title="New chat"
                      >
                        <MessageSquarePlus className="w-4 h-4 sm:w-[1.15rem] sm:h-[1.15rem]" />
                      </button>
                      <div className="relative" ref={attachMenuRef}>
                        <button
                          onClick={() => setShowAttachMenu((p) => !p)}
                          className={`ai-input-action ${showAttachMenu ? "ai-input-action-active" : ""}`}
                          title="Attach"
                        >
                          <Paperclip
                            className={`w-4 h-4 sm:w-[1.15rem] sm:h-[1.15rem] transition-transform ${showAttachMenu ? "rotate-45" : ""}`}
                          />
                        </button>
                        {showAttachMenu && (
                          <div
                            className="absolute bottom-full inset-s-0 mb-2 w-48 sm:w-52 z-50"
                            style={{ animation: "aiSlide .2s ease-out" }}
                          >
                            <div className="ai-attach-menu">
                              <div
                                className="px-3 py-2"
                                style={{ borderBottom: "1px solid #f1f5f9" }}
                              >
                                <span className="text-[0.55rem] font-bold uppercase tracking-[0.15em] text-slate-300">
                                  Attach
                                </span>
                              </div>
                              <div className="py-1">
                                {[
                                  {
                                    icon: File,
                                    label: "File",
                                    type: "file",
                                    color: "#3b82f6",
                                    bg: "#dbeafe",
                                  },
                                  {
                                    icon: Image,
                                    label: "Image",
                                    type: "image",
                                    color: "#10b981",
                                    bg: "#d1fae5",
                                  },
                                  {
                                    icon: FileText,
                                    label: "Document",
                                    type: "document",
                                    color: "#8b5cf6",
                                    bg: "#ede9fe",
                                  },
                                  {
                                    icon: FileSpreadsheet,
                                    label: "Spreadsheet",
                                    type: "spreadsheet",
                                    color: "#059669",
                                    bg: "#d1fae5",
                                  },
                                  {
                                    icon: Video,
                                    label: "Video",
                                    type: "video",
                                    color: "#f43f5e",
                                    bg: "#ffe4e6",
                                  },
                                  {
                                    icon: Link,
                                    label: "Paste Link",
                                    type: "link",
                                    color: "#f59e0b",
                                    bg: "#fef3c7",
                                  },
                                ].map(
                                  ({ icon: Icon, label, type, color, bg }) => (
                                    <button
                                      key={type}
                                      onClick={() => handleAttachOption(label)}
                                      className="ai-attach-item group/ai"
                                    >
                                      <span
                                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center transition-transform group-hover/ai:scale-110"
                                        style={{ background: bg, color }}
                                      >
                                        <Icon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                                      </span>
                                      <span className="text-[0.72rem] font-semibold text-slate-600">
                                        {label}
                                      </span>
                                    </button>
                                  ),
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                      <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileSelected}
                        className="hidden"
                      />
                    </div>

                    {/* Pending file preview chip */}
                    {pendingFile && (
                      <div className="flex items-center gap-2 px-3 py-1.5 bg-indigo-50 border border-indigo-200 rounded-xl mx-1">
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          {pendingFileType === "image" ? (
                            <Image className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          ) : pendingFileType === "spreadsheet" ? (
                            <FileSpreadsheet className="w-3.5 h-3.5 text-green-600 shrink-0" />
                          ) : pendingFileType === "video" ? (
                            <Video className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                          ) : (
                            <FileText className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                          )}
                          <span className="text-xs font-medium text-indigo-700 truncate">
                            {pendingFile.name}
                          </span>
                          <span className="text-[0.6rem] text-indigo-400 shrink-0">
                            {(pendingFile.size / 1024).toFixed(0)} KB
                          </span>
                        </div>
                        <button
                          onClick={() => {
                            setPendingFile(null);
                            setPendingFileType("");
                          }}
                          className="p-0.5 rounded-full hover:bg-indigo-100 text-indigo-400 hover:text-indigo-600 transition-colors"
                          title="Remove attachment"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    <textarea
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={handleKeyDown}
                      placeholder={
                        pendingFile
                          ? `Ask about "${pendingFile.name}"...`
                          : t("ai.input_placeholder")
                      }
                      aria-label={t("ai.input_placeholder")}
                      className="ai-textarea"
                      rows={1}
                    />
                    <div className="flex gap-0.5 sm:gap-1 pb-0.5 pe-0.5">
                      <button
                        onClick={() => handleSend()}
                        disabled={
                          (!input.trim() && !pendingFile) || isStreaming
                        }
                        className="ai-send-btn group/send"
                      >
                        <div
                          className="absolute inset-x-0 top-0 h-[45%] rounded-t-[inherit] pointer-events-none"
                          style={{
                            background:
                              "linear-gradient(to bottom,rgba(255,255,255,.18),transparent)",
                          }}
                        />
                        <Send className="w-4 h-4 sm:w-[1.15rem] sm:h-[1.15rem] relative z-10 transition-transform group-hover/send:translate-x-0.5 group-hover/send:-translate-y-0.5" />
                      </button>
                    </div>
                  </div>
                  <div className="text-center mt-1.5">
                    <span className="text-[0.52rem] sm:text-[0.55rem] text-slate-300 flex items-center gap-1 justify-center">
                      <Sparkles className="w-2.5 h-2.5" />
                      {t("ai.mistakes_disclaimer")}
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ═══════════════════════════════════════
              DOCUMENTS TAB
              ═══════════════════════════════════════ */}
          {activeTab === "documents" && (
            <div
              className="flex-1 overflow-y-auto ai-scroll relative z-10 p-4 sm:p-5 lg:p-6"
              style={{ animation: "aiSlide .4s ease-out" }}
            >
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-5 sm:mb-6">
                <div className="flex items-center gap-3">
                  <div
                    className="ai-section-icon"
                    style={{
                      background: "linear-gradient(135deg,#e0f2fe,#bae6fd)",
                      border: "1px solid #7dd3fc",
                    }}
                  >
                    <FileText className="w-4 h-4 text-sky-500" />
                  </div>
                  <div>
                    <h3 className="text-sm sm:text-base font-black text-slate-800">
                      {t("ai.training_docs")}
                    </h3>
                    <p className="text-[0.6rem] text-slate-400">
                      Knowledge base documents
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setIsAddDocModalOpen(true)}
                  className="ai-btn-primary-sm"
                >
                  <Plus className="w-4 h-4" />
                  {t("ai.add_doc")}
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
                {isLoadingDocs ? (
                  <div className="col-span-full py-16 flex justify-center">
                    <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
                  </div>
                ) : !documents?.length ? (
                  <div className="col-span-full py-16 text-center ai-empty-state">
                    <FileText className="w-12 h-12 mx-auto text-slate-200 mb-3" />
                    <p className="text-sm font-semibold text-slate-400">
                      {t("ai.no_docs")}
                    </p>
                  </div>
                ) : (
                  documents.map((doc) => (
                    <div
                      key={doc.id}
                      className="ai-doc-card group"
                      style={{ animation: "aiSlide .35s ease-out" }}
                    >
                      <div className="absolute inset-0 rounded-[inherit] pointer-events-none ai-shine" />
                      <div className="relative z-10 flex items-start justify-between">
                        <div className="flex items-center gap-3">
                          <div
                            className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center"
                            style={{
                              background:
                                "linear-gradient(135deg,#eef2ff,#e0e7ff)",
                              border: "1px solid #c7d2fe",
                              boxShadow: "inset 0 1px 0 rgba(255,255,255,.6)",
                            }}
                          >
                            <FileText className="w-5 h-5 text-indigo-400" />
                          </div>
                          <div>
                            <h4 className="text-[0.78rem] sm:text-sm font-bold text-slate-800">
                              {doc.title}
                            </h4>
                            <span className="text-[0.55rem] text-slate-400 uppercase tracking-wider font-semibold">
                              {doc.type} •{" "}
                              {new Date(doc.created_at).toLocaleDateString()}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => setConfirmDeleteDocId(doc.id)}
                            className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-indigo-400 transition-colors" />
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ═══════════════════════════════════════
              TRAINING TAB
              ═══════════════════════════════════════ */}
          {activeTab === "training" && (
            <div
              className="flex-1 overflow-y-auto ai-scroll relative z-10 p-4 sm:p-5 lg:p-6 space-y-4 sm:space-y-5"
              style={{ animation: "aiSlide .4s ease-out" }}
            >
              {/* Stats grid */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                {[
                  {
                    icon: Database,
                    label: "Vector Chunks",
                    value: knowledgeStats?.totalChunks ?? 0,
                    sub: `${knowledgeStats?.embeddedChunks ?? 0} embedded`,
                    bg: "linear-gradient(145deg,#eef2ff,#e0e7ff,#eef2ff)",
                    border: "#c7d2fe",
                    color: "#4f46e5",
                    iconBg: "linear-gradient(135deg,#6366f1,#4f46e5)",
                  },
                  {
                    icon: BarChart3,
                    label: "Coverage",
                    value: `${knowledgeStats?.embeddingCoverage ?? 0}%`,
                    sub: "of knowledge embedded",
                    bg: "linear-gradient(145deg,#d1fae5,#ecfdf5,#d1fae5)",
                    border: "#a7f3d0",
                    color: "#059669",
                    iconBg: "linear-gradient(135deg,#10b981,#059669)",
                  },
                  {
                    icon: BookOpen,
                    label: "Documents",
                    value: knowledgeStats?.totalDocs ?? 0,
                    sub: `${knowledgeStats?.trainingSources ?? 0} training sources`,
                    bg: "linear-gradient(145deg,#fef3c7,#fffbeb,#fef3c7)",
                    border: "#fde68a",
                    color: "#d97706",
                    iconBg: "linear-gradient(135deg,#f59e0b,#d97706)",
                  },
                  {
                    icon: Zap,
                    label: "Model",
                    value: knowledgeStats?.model ?? "N/A",
                    sub: "embedding engine",
                    bg: "linear-gradient(145deg,#f3e8ff,#ede9fe,#f3e8ff)",
                    border: "#d8b4fe",
                    color: "#7c3aed",
                    iconBg: "linear-gradient(135deg,#8b5cf6,#7c3aed)",
                  },
                ].map((s, i) => (
                  <div
                    key={i}
                    className="ai-stat-card"
                    style={{
                      background: s.bg,
                      borderColor: s.border,
                      animation: `aiSlide .4s ease-out ${i * 0.05}s both`,
                    }}
                  >
                    <div className="absolute inset-0 rounded-[inherit] pointer-events-none ai-shine" />
                    <div className="relative z-10">
                      <div
                        className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center mb-2"
                        style={{
                          background: s.iconBg,
                          boxShadow: `0 3px 10px ${s.color}20,inset 0 1px 0 rgba(255,255,255,.2)`,
                        }}
                      >
                        <s.icon className="w-4 h-4 text-white" />
                      </div>
                      <p
                        className={`${typeof s.value === "number" ? "text-xl sm:text-2xl" : "text-[0.72rem] sm:text-sm"} font-black`}
                        style={{ color: s.color }}
                      >
                        {s.value}
                      </p>
                      <p className="text-[0.5rem] sm:text-[0.55rem] text-slate-400 mt-0.5">
                        {s.sub}
                      </p>
                      <p
                        className="text-[0.5rem] font-bold uppercase tracking-widest mt-1"
                        style={{ color: `${s.color}70` }}
                      >
                        {s.label}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Secondary stats */}
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                {[
                  {
                    icon: Brain,
                    label: "Entities",
                    value: knowledgeStats?.totalEntities ?? 0,
                    sub: "knowledge nodes",
                    bg: "linear-gradient(145deg,#e0f2fe,#bae6fd,#e0f2fe)",
                    border: "#7dd3fc",
                    color: "#0284c7",
                    iconBg: "linear-gradient(135deg,#0ea5e9,#0284c7)",
                  },
                  {
                    icon: Activity,
                    label: "Searches",
                    value: knowledgeStats?.totalSearches ?? 0,
                    sub: `${knowledgeStats?.avgSearchTimeMs ?? 0}ms avg`,
                    bg: "linear-gradient(145deg,#ffe4e6,#fff1f2,#ffe4e6)",
                    border: "#fecdd3",
                    color: "#e11d48",
                    iconBg: "linear-gradient(135deg,#f43f5e,#e11d48)",
                  },
                  {
                    icon: FileText,
                    label: "Summaries",
                    value: knowledgeStats?.totalSummaries ?? 0,
                    sub: "auto-generated",
                    bg: "linear-gradient(145deg,#d1fae5,#ecfdf5,#d1fae5)",
                    border: "#a7f3d0",
                    color: "#059669",
                    iconBg: "linear-gradient(135deg,#10b981,#059669)",
                  },
                ].map((s, i) => (
                  <div
                    key={i}
                    className="ai-stat-card-sm"
                    style={{
                      background: s.bg,
                      borderColor: s.border,
                      animation: `aiSlide .4s ease-out ${0.2 + i * 0.05}s both`,
                    }}
                  >
                    <div className="absolute inset-0 rounded-[inherit] pointer-events-none ai-shine" />
                    <div className="relative z-10">
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center mb-1.5"
                        style={{
                          background: s.iconBg,
                          boxShadow: `0 2px 8px ${s.color}20,inset 0 1px 0 rgba(255,255,255,.2)`,
                        }}
                      >
                        <s.icon className="w-3.5 h-3.5 text-white" />
                      </div>
                      <p
                        className="text-lg sm:text-xl font-black"
                        style={{ color: s.color }}
                      >
                        {s.value}
                      </p>
                      <p className="text-[0.48rem] sm:text-[0.52rem] text-slate-400">
                        {s.sub}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Training Pipeline CTA */}
              <div
                className="ai-train-cta"
                style={{ animation: "aiSlide .4s ease-out .35s both" }}
              >
                <div
                  className="absolute inset-0 rounded-[inherit] pointer-events-none"
                  style={{
                    background:
                      "linear-gradient(145deg,rgba(255,255,255,.12) 0%,transparent 50%,rgba(0,0,0,.05) 100%)",
                  }}
                />
                <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="font-black text-base sm:text-lg text-white flex items-center gap-2">
                      <Brain className="w-5 h-5" />
                      Vector Training Pipeline
                    </h3>
                    <p className="text-indigo-200 text-[0.68rem] sm:text-[0.75rem] mt-1">
                      Re-embed all documents and training sources into the
                      vector knowledge base
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      startJob.mutate(undefined, {
                        onSuccess: (data) => setActiveJobId(data.jobId),
                      });
                    }}
                    disabled={
                      startJob.isPending ||
                      activeJobStatus?.status === "processing"
                    }
                    className="ai-train-btn group/train"
                  >
                    <div
                      className="absolute inset-x-0 top-0 h-[45%] rounded-t-[inherit] pointer-events-none"
                      style={{
                        background:
                          "linear-gradient(to bottom,rgba(255,255,255,.15),transparent)",
                      }}
                    />
                    <div className="relative z-10 flex items-center gap-2">
                      {startJob.isPending ||
                      activeJobStatus?.status === "processing" ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" />
                          Training…
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-4 h-4 transition-transform group-hover/train:rotate-90" />
                          Start Training
                        </>
                      )}
                    </div>
                  </button>
                </div>
              </div>

              {/* Job progress */}
              {activeJobStatus &&
                (activeJobStatus.status === "processing" ||
                  activeJobStatus.status === "pending") && (
                  <div
                    className="ai-progress-card"
                    style={{ animation: "aiSlide .3s ease-out" }}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[0.72rem] font-bold text-indigo-800">
                        Training in progress…
                      </span>
                      <span className="text-[0.6rem] font-mono text-indigo-500">
                        {activeJobStatus.processed_docs}/
                        {activeJobStatus.total_docs} docs
                      </span>
                    </div>
                    <div
                      className="w-full h-2 rounded-full overflow-hidden"
                      style={{ background: "#c7d2fe" }}
                    >
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${activeJobStatus.total_docs > 0 ? (activeJobStatus.processed_docs / activeJobStatus.total_docs) * 100 : 0}%`,
                          background: "linear-gradient(90deg,#6366f1,#4f46e5)",
                          boxShadow: "0 0 8px rgba(99,102,241,.3)",
                        }}
                      />
                    </div>
                    <p className="text-[0.55rem] text-indigo-500 mt-1.5 font-semibold">
                      {activeJobStatus.embedded_chunks} chunks embedded •{" "}
                      {activeJobStatus.total_chunks} total chunks
                    </p>
                  </div>
                )}

              {/* Training Sources */}
              <div>
                <div className="flex items-center justify-between mb-3 sm:mb-4">
                  <div className="flex items-center gap-2">
                    <div
                      className="ai-section-icon"
                      style={{
                        background: "linear-gradient(135deg,#f3e8ff,#ede9fe)",
                        border: "1px solid #d8b4fe",
                      }}
                    >
                      <FileCode className="w-3.5 h-3.5 text-violet-500" />
                    </div>
                    <h4 className="text-xs sm:text-sm font-black text-slate-800">
                      Training Sources
                    </h4>
                  </div>
                  <button
                    onClick={() => setShowAddSource(true)}
                    className="ai-btn-primary-sm"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Source
                  </button>
                </div>

                <div className="space-y-2 sm:space-y-2.5">
                  {!trainingSources?.length ? (
                    <div className="ai-empty-state py-12">
                      <Brain className="w-10 h-10 mx-auto text-slate-200 mb-3" />
                      <p className="text-[0.78rem] font-semibold text-slate-400">
                        No training sources yet
                      </p>
                      <p className="text-[0.62rem] text-slate-300 mt-1">
                        Add documents, Q&A pairs, or text to train the AI
                      </p>
                    </div>
                  ) : (
                    trainingSources.map((src: TrainingSource) => (
                      <div
                        key={src.id}
                        className="ai-source-card group"
                        style={{ animation: "aiSlide .35s ease-out" }}
                      >
                        <div className="absolute inset-0 rounded-[inherit] pointer-events-none ai-shine" />
                        <div className="relative z-10 flex items-center justify-between">
                          <div className="flex items-center gap-3 min-w-0">
                            <div
                              className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0"
                              style={{
                                background:
                                  src.source_type === "qa_pair"
                                    ? "linear-gradient(135deg,#fef3c7,#fffbeb)"
                                    : "linear-gradient(135deg,#dbeafe,#eff6ff)",
                                border:
                                  src.source_type === "qa_pair"
                                    ? "1px solid #fde68a"
                                    : "1px solid #bfdbfe",
                              }}
                            >
                              {src.source_type === "qa_pair" ? (
                                <MessageCircleQuestion className="w-4 h-4 text-amber-500" />
                              ) : (
                                <FileText className="w-4 h-4 text-blue-500" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <h5 className="text-[0.72rem] sm:text-[0.78rem] font-bold text-slate-800 truncate">
                                {src.title}
                              </h5>
                              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                <span className="ai-meta-badge ai-meta-slate">
                                  {src.source_type.replace("_", " ")}
                                </span>
                                <span className="ai-meta-badge ai-meta-slate">
                                  {src.chunk_count} chunks
                                </span>
                                {src.embedded ? (
                                  <span className="ai-meta-badge ai-meta-green">
                                    <CheckCircle2 className="w-2.5 h-2.5" />
                                    embedded
                                  </span>
                                ) : (
                                  <span className="ai-meta-badge ai-meta-amber">
                                    <AlertCircle className="w-2.5 h-2.5" />
                                    not embedded
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <button
                            onClick={() => setConfirmDeleteSourceId(src.id)}
                            className="p-2 text-slate-300 hover:text-red-500 hover:bg-red-50 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Training History */}
              {trainingJobs && trainingJobs.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <div
                      className="ai-section-icon"
                      style={{
                        background: "linear-gradient(135deg,#f1f5f9,#e2e8f0)",
                        border: "1px solid #cbd5e1",
                      }}
                    >
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                    <h4 className="text-xs sm:text-sm font-black text-slate-800">
                      Training History
                    </h4>
                  </div>
                  <div className="space-y-1.5 sm:space-y-2">
                    {trainingJobs.map((job: TrainingJob) => (
                      <div
                        key={job.id}
                        className="ai-job-card"
                        style={{ animation: "aiSlide .3s ease-out" }}
                      >
                        <div className="absolute inset-0 rounded-[inherit] pointer-events-none ai-shine" />
                        <div className="relative z-10 flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`w-2.5 h-2.5 rounded-full ${
                                job.status === "completed"
                                  ? "bg-emerald-400"
                                  : job.status === "failed"
                                    ? "bg-red-400"
                                    : job.status === "processing"
                                      ? "bg-amber-400 animate-pulse"
                                      : "bg-slate-300"
                              }`}
                              style={{
                                boxShadow:
                                  job.status === "completed"
                                    ? "0 0 6px rgba(52,211,153,.4)"
                                    : "none",
                              }}
                            />
                            <span className="text-[0.68rem] sm:text-[0.72rem] font-bold text-slate-700 capitalize">
                              {job.status}
                            </span>
                          </div>
                          <div className="flex items-center gap-3 sm:gap-4 text-[0.55rem] sm:text-[0.6rem] text-slate-400 font-mono">
                            <span>{job.total_docs} docs</span>
                            <span>
                              {job.embedded_chunks}/{job.total_chunks} chunks
                            </span>
                            <span className="hidden sm:inline">
                              {new Date(job.created_at).toLocaleString()}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* ═══ MODALS ═══ */}

      {/* Add Document Modal */}
      {isAddDocModalOpen && (
        <div
          className="fixed inset-0 z-100 flex items-center justify-center p-3 sm:p-4"
          style={{
            background:
              "radial-gradient(ellipse,rgba(0,0,0,.22),rgba(0,0,0,.42))",
            backdropFilter: "blur(8px)",
            animation: "aiFade .3s ease-out",
          }}
        >
          <div
            className="ai-modal"
            style={{ animation: "aiModalIn .4s cubic-bezier(.16,1,.3,1)" }}
          >
            <div
              className="absolute top-0 inset-x-[8%] h-px z-20"
              style={{
                background:
                  "linear-gradient(90deg,transparent,rgba(255,255,255,.95),transparent)",
              }}
            />
            <div className="relative z-10 p-5 sm:p-7">
              <div className="flex items-center gap-3 mb-5 sm:mb-6">
                <div
                  className="w-10 h-10 rounded-xl overflow-hidden"
                  style={{
                    background: "linear-gradient(135deg,#0ea5e9,#0284c7)",
                    boxShadow:
                      "0 4px 14px rgba(14,165,233,.2),inset 0 1px 0 rgba(255,255,255,.15)",
                  }}
                >
                  <div className="w-full h-full flex items-center justify-center">
                    <FileText className="w-5 h-5 text-white" />
                  </div>
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-black text-slate-800">
                    {t("ai.add_doc")}
                  </h2>
                  <p className="text-[0.6rem] text-slate-400">
                    Add to AI knowledge base
                  </p>
                </div>
                <button
                  onClick={() => {
                    setIsAddDocModalOpen(false);
                    setNewDoc({ title: "", content: "", type: "policy" });
                    setDocFile(null);
                    setDocMode("text");
                  }}
                  className="ai-close-btn ms-auto"
                >
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              </div>

              {/* Mode toggle */}
              <div className="flex gap-2 mb-4">
                <button
                  onClick={() => setDocMode("text")}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                    docMode === "text"
                      ? "bg-sky-100 text-sky-700 border border-sky-300 shadow-sm"
                      : "bg-slate-50 text-slate-400 border border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <FileText className="w-3.5 h-3.5 inline-block me-1.5 -mt-0.5" />
                  Paste Text
                </button>
                <button
                  onClick={() => setDocMode("file")}
                  className={`flex-1 py-2 px-3 rounded-xl text-xs font-bold transition-all ${
                    docMode === "file"
                      ? "bg-violet-100 text-violet-700 border border-violet-300 shadow-sm"
                      : "bg-slate-50 text-slate-400 border border-slate-200 hover:bg-slate-100"
                  }`}
                >
                  <File className="w-3.5 h-3.5 inline-block me-1.5 -mt-0.5" />
                  Upload File
                </button>
              </div>

              <div className="space-y-4">
                <div className="ai-field-card-sky">
                  <div className="absolute inset-0 rounded-[inherit] pointer-events-none ai-shine" />
                  <div className="relative z-10">
                    <label className="ai-label">
                      <Hash className="w-3 h-3 text-sky-400" />
                      Title
                    </label>
                    <input
                      type="text"
                      value={newDoc.title}
                      onChange={(e) =>
                        setNewDoc({ ...newDoc, title: e.target.value })
                      }
                      placeholder="e.g. Student Conduct Policy 2024"
                      className="ai-input"
                    />
                  </div>
                </div>
                <div className="ai-field-card-violet">
                  <div className="absolute inset-0 rounded-[inherit] pointer-events-none ai-shine" />
                  <div className="relative z-10">
                    <label className="ai-label">
                      <Layers className="w-3 h-3 text-violet-400" />
                      Type
                    </label>
                    <select
                      value={newDoc.type}
                      onChange={(e) =>
                        setNewDoc({ ...newDoc, type: e.target.value })
                      }
                      className="ai-input ai-select"
                    >
                      <option value="policy">Policy</option>
                      <option value="curriculum">Curriculum</option>
                      <option value="handbook">Handbook</option>
                      <option value="general">General</option>
                    </select>
                  </div>
                </div>

                {/* Text mode — paste content */}
                {docMode === "text" && (
                  <div className="ai-field-card-emerald">
                    <div className="absolute inset-0 rounded-[inherit] pointer-events-none ai-shine" />
                    <div className="relative z-10">
                      <label className="ai-label">
                        <FileText className="w-3 h-3 text-emerald-400" />
                        Content
                      </label>
                      <textarea
                        rows={5}
                        value={newDoc.content}
                        onChange={(e) =>
                          setNewDoc({ ...newDoc, content: e.target.value })
                        }
                        placeholder="Paste the document text content here..."
                        className="ai-input ai-textarea-field"
                      />
                    </div>
                  </div>
                )}

                {/* File mode — upload file */}
                {docMode === "file" && (
                  <div className="ai-field-card-emerald">
                    <div className="absolute inset-0 rounded-[inherit] pointer-events-none ai-shine" />
                    <div className="relative z-10">
                      <label className="ai-label">
                        <File className="w-3 h-3 text-emerald-400" />
                        File
                      </label>
                      <input
                        type="file"
                        ref={docFileInputRef}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) {
                            setDocFile(f);
                            if (!newDoc.title)
                              setNewDoc((d) => ({
                                ...d,
                                title: f.name.replace(/\.[^.]+$/, ""),
                              }));
                          }
                        }}
                        accept=".pdf,.docx,.doc,.txt,.csv,.md,.xlsx,.xls"
                        className="hidden"
                      />
                      {!docFile ? (
                        <button
                          type="button"
                          onClick={() => docFileInputRef.current?.click()}
                          className="w-full py-6 border-2 border-dashed border-emerald-300/60 rounded-xl bg-emerald-50/30 hover:bg-emerald-50/60 transition-colors flex flex-col items-center gap-2 cursor-pointer"
                        >
                          <Plus className="w-6 h-6 text-emerald-400" />
                          <span className="text-xs font-semibold text-emerald-600">
                            Click to select a file
                          </span>
                          <span className="text-[0.6rem] text-emerald-400">
                            PDF, DOCX, TXT, CSV, MD, XLS (max 10 MB)
                          </span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-3 py-3 px-4 bg-emerald-50/40 rounded-xl border border-emerald-200/50">
                          <FileText className="w-5 h-5 text-emerald-600 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-slate-700 truncate">
                              {docFile.name}
                            </p>
                            <p className="text-[0.6rem] text-slate-400">
                              {(docFile.size / 1024).toFixed(0)} KB
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              setDocFile(null);
                              if (docFileInputRef.current)
                                docFileInputRef.current.value = "";
                            }}
                            className="p-1 rounded-full hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={closeDocumentModal}
                  disabled={isDocumentIngesting}
                  className="ai-btn-cancel flex-1"
                >
                  {t("common.cancel")}
                </button>
                <button
                  onClick={handleSubmitDocument}
                  disabled={
                    isDocumentIngesting ||
                    !newDoc.title ||
                    (docMode === "text" ? !newDoc.content : !docFile)
                  }
                  className="ai-btn-primary flex-1 relative overflow-hidden"
                >
                  {isDocumentIngesting && (
                    <div
                      className="absolute inset-0 animate-pulse"
                      style={{
                        background: "rgba(255,255,255,.15)",
                      }}
                    />
                  )}
                  <span className="relative z-10">
                    {isDocumentIngesting
                      ? "Ingesting…"
                      : ingestStatus === "failed"
                        ? "Try again"
                        : t("ai.ingest_doc")}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Training Source Modal */}
      {showAddSource && (
        <div
          className="fixed inset-0 z-100 flex items-center justify-center p-3 sm:p-4"
          style={{
            background:
              "radial-gradient(ellipse,rgba(0,0,0,.22),rgba(0,0,0,.42))",
            backdropFilter: "blur(8px)",
            animation: "aiFade .3s ease-out",
          }}
        >
          <div
            className="ai-modal"
            style={{ animation: "aiModalIn .4s cubic-bezier(.16,1,.3,1)" }}
          >
            <div
              className="absolute top-0 inset-x-[8%] h-px z-20"
              style={{
                background:
                  "linear-gradient(90deg,transparent,rgba(255,255,255,.95),transparent)",
              }}
            />
            <div className="relative z-10 p-5 sm:p-7">
              <div className="flex items-center gap-3 mb-2">
                <div
                  className="w-10 h-10 rounded-xl overflow-hidden"
                  style={{
                    background: "linear-gradient(135deg,#8b5cf6,#7c3aed)",
                    boxShadow:
                      "0 4px 14px rgba(124,58,237,.2),inset 0 1px 0 rgba(255,255,255,.15)",
                  }}
                >
                  <div className="w-full h-full flex items-center justify-center">
                    <Brain className="w-5 h-5 text-white" />
                  </div>
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-black text-slate-800">
                    Add Training Source
                  </h2>
                  <p className="text-[0.6rem] text-slate-400">
                    Teach the AI new knowledge
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowAddSource(false);
                    setNewSource({
                      title: "",
                      content: "",
                      question: "",
                      answer: "",
                    });
                  }}
                  className="ai-close-btn ms-auto"
                >
                  <X className="w-4 h-4 text-slate-400" />
                </button>
              </div>
              <p className="text-[0.62rem] text-slate-400 mb-5">
                Content will be chunked and embedded into the vector store.
              </p>

              {/* Type toggle */}
              <div
                className="flex p-1 rounded-xl mb-5"
                style={{
                  background: "linear-gradient(145deg,#f1f5f9,#e2e8f0)",
                  boxShadow: "inset 0 2px 4px rgba(0,0,0,.03)",
                }}
              >
                {[
                  {
                    type: "text" as const,
                    icon: FileText,
                    label: "Document / Text",
                  },
                  {
                    type: "qa_pair" as const,
                    icon: MessageCircleQuestion,
                    label: "Q&A Pair",
                  },
                ].map((opt) => (
                  <button
                    key={opt.type}
                    onClick={() => setSourceType(opt.type)}
                    className="flex-1 py-2 rounded-lg text-[0.68rem] sm:text-[0.72rem] font-bold flex items-center justify-center gap-1.5 transition-all"
                    style={{
                      background:
                        sourceType === opt.type
                          ? "linear-gradient(145deg,#fff,#fefefe)"
                          : "transparent",
                      color: sourceType === opt.type ? "#4f46e5" : "#94a3b8",
                      boxShadow:
                        sourceType === opt.type
                          ? "0 2px 8px rgba(0,0,0,.05),inset 0 1px 0 #fff"
                          : "none",
                    }}
                  >
                    <opt.icon className="w-3.5 h-3.5" />
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="space-y-4">
                <div className="ai-field-card-violet">
                  <div className="absolute inset-0 rounded-[inherit] pointer-events-none ai-shine" />
                  <div className="relative z-10">
                    <label className="ai-label">
                      <Hash className="w-3 h-3 text-violet-400" />
                      Title
                    </label>
                    <input
                      type="text"
                      value={newSource.title}
                      onChange={(e) =>
                        setNewSource({ ...newSource, title: e.target.value })
                      }
                      placeholder={
                        sourceType === "qa_pair"
                          ? "e.g. School Hours Policy"
                          : "e.g. Student Handbook 2026"
                      }
                      className="ai-input"
                    />
                  </div>
                </div>
                {sourceType === "text" ? (
                  <div className="ai-field-card-sky">
                    <div className="absolute inset-0 rounded-[inherit] pointer-events-none ai-shine" />
                    <div className="relative z-10">
                      <label className="ai-label">
                        <FileText className="w-3 h-3 text-sky-400" />
                        Content
                      </label>
                      <textarea
                        rows={6}
                        value={newSource.content}
                        onChange={(e) =>
                          setNewSource({
                            ...newSource,
                            content: e.target.value,
                          })
                        }
                        placeholder="Paste full document text here…"
                        className="ai-input ai-textarea-field"
                      />
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="ai-field-card-amber">
                      <div className="absolute inset-0 rounded-[inherit] pointer-events-none ai-shine" />
                      <div className="relative z-10">
                        <label className="ai-label">
                          <MessageCircleQuestion className="w-3 h-3 text-amber-400" />
                          Question
                        </label>
                        <input
                          type="text"
                          value={newSource.question}
                          onChange={(e) =>
                            setNewSource({
                              ...newSource,
                              question: e.target.value,
                            })
                          }
                          placeholder="e.g. What are the school operating hours?"
                          className="ai-input"
                        />
                      </div>
                    </div>
                    <div className="ai-field-card-emerald">
                      <div className="absolute inset-0 rounded-[inherit] pointer-events-none ai-shine" />
                      <div className="relative z-10">
                        <label className="ai-label">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                          Answer
                        </label>
                        <textarea
                          rows={4}
                          value={newSource.answer}
                          onChange={(e) =>
                            setNewSource({
                              ...newSource,
                              answer: e.target.value,
                            })
                          }
                          placeholder="e.g. The school operates Monday through Friday…"
                          className="ai-input ai-textarea-field"
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="flex gap-3 mt-6">
                <button
                  onClick={() => {
                    setShowAddSource(false);
                    setNewSource({
                      title: "",
                      content: "",
                      question: "",
                      answer: "",
                    });
                  }}
                  className="ai-btn-cancel flex-1"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    createSource.mutate(
                      {
                        source_type: sourceType,
                        title: newSource.title,
                        ...(sourceType === "text"
                          ? { content: newSource.content }
                          : {
                              question: newSource.question,
                              answer: newSource.answer,
                            }),
                      },
                      {
                        onSuccess: () => {
                          setShowAddSource(false);
                          setNewSource({
                            title: "",
                            content: "",
                            question: "",
                            answer: "",
                          });
                        },
                      },
                    );
                  }}
                  disabled={
                    createSource.isPending ||
                    !newSource.title ||
                    (sourceType === "text"
                      ? !newSource.content
                      : !newSource.question || !newSource.answer)
                  }
                  className="ai-btn-primary flex-1 flex items-center justify-center gap-2"
                >
                  {createSource.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Brain className="w-4 h-4" />
                  )}
                  {createSource.isPending ? "Embedding…" : "Add & Embed"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {isLinkModalOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-md z-50 flex items-center justify-center p-4"
          onClick={closeLinkModal}
        >
          <form
            onSubmit={handleSubmitLinkReference}
            className="ai-modal max-w-md p-5 sm:p-6"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h3 className="font-bold text-slate-900">
                  {t("ai.link_modal_title", "Add link reference")}
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  {t(
                    "ai.link_modal_description",
                    "Paste a web URL and it will be added to your next message.",
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={closeLinkModal}
                className="ai-close-btn shrink-0"
                aria-label={t("common.close", "Close")}
              >
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>

            <label
              htmlFor="admin-concierge-link-reference"
              className="ai-label"
            >
              <Link className="w-3 h-3 text-amber-400" />
              {t("ai.link_url_label", "URL")}
            </label>
            <input
              id="admin-concierge-link-reference"
              type="text"
              inputMode="url"
              value={linkDraft}
              onChange={(event) => {
                setLinkDraft(event.target.value);
                if (linkError) setLinkError(null);
              }}
              placeholder={t(
                "ai.link_url_placeholder",
                "https://example.com/resource",
              )}
              className="ai-input"
              autoFocus
            />
            {linkError && (
              <p className="mt-2 text-xs font-medium text-red-600">
                {linkError}
              </p>
            )}

            <div className="flex justify-end gap-3 mt-6">
              <button
                type="button"
                onClick={closeLinkModal}
                className="ai-btn-cancel"
              >
                {t("common.cancel", "Cancel")}
              </button>
              <button
                type="submit"
                disabled={!linkDraft.trim()}
                className="ai-btn-primary disabled:opacity-40"
              >
                {t("ai.link_append", "Add link")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm modals */}
      <ConfirmModal
        isOpen={!!confirmDeleteConvId}
        title={t("ai.delete_conversation_title", "Delete conversation")}
        message={t(
          "ai.delete_conversation_message",
          "All messages will be permanently lost.",
        )}
        confirmLabel={t("ai.delete_conversation_confirm", "Delete conversation")}
        loading={deleteConversation.isPending}
        onConfirm={() => {
          void handleDeleteConversation();
        }}
        onCancel={closeDeleteConversationModal}
      />
      <ConfirmModal
        isOpen={!!confirmDeleteDocId}
        title={t("ai.remove_document_title", "Remove document")}
        message={t(
          "ai.remove_document_message",
          "The AI will no longer reference this document.",
        )}
        confirmLabel={t("common.remove", "Remove")}
        loading={deleteDocument.isPending}
        onConfirm={handleDeleteDocument}
        onCancel={closeDeleteDocumentModal}
      />
      <ConfirmModal
        isOpen={!!confirmDeleteSourceId}
        title={t("ai.remove_training_source_title", "Remove training source")}
        message={t(
          "ai.remove_training_source_message",
          "Embeddings will be deleted from the vector store.",
        )}
        confirmLabel={t("common.remove", "Remove")}
        loading={deleteSource.isPending}
        onConfirm={handleDeleteTrainingSource}
        onCancel={closeDeleteSourceModal}
      />
    </>
  );
}

/* ═══════════════ STYLES ═══════════════ */
const styles = `
  @keyframes aiSlide {
    from { opacity:0; transform:translateY(16px) scale(.98); }
    to   { opacity:1; transform:translateY(0) scale(1); }
  }
  @keyframes aiSlideRight {
    from { opacity:0; transform:translateX(-20px); }
    to   { opacity:1; transform:translateX(0); }
  }
  @keyframes aiFade {
    from { opacity:0; }
    to   { opacity:1; }
  }
  @keyframes aiModalIn {
    from { opacity:0; transform:translateY(30px) scale(.92) perspective(1400px) rotateX(4deg); }
    to   { opacity:1; transform:translateY(0) scale(1) perspective(1400px) rotateX(0deg); }
  }

  .ai-scroll::-webkit-scrollbar { width:5px; }
  .ai-scroll::-webkit-scrollbar-track { background:transparent; }
  .ai-scroll::-webkit-scrollbar-thumb { background:#e2e8f0; border-radius:9px; }
  .ai-scroll::-webkit-scrollbar-thumb:hover { background:#cbd5e1; }

  .ai-shine {
    background:linear-gradient(145deg,rgba(255,255,255,.5) 0%,transparent 40%,rgba(0,0,0,.01) 100%);
  }

  .ai-main-card {
    position:relative; flex:1; min-height:0;
    border-radius:1.3rem; overflow:hidden;
    background:linear-gradient(165deg,#fff 0%,#fefefe 25%,#faf8ff 50%,#f8fafc 100%);
    border:1px solid rgba(0,0,0,.05);
    box-shadow:0 30px 80px rgba(99,102,241,.03),0 12px 30px rgba(0,0,0,.04),0 1px 3px rgba(0,0,0,.03),
      inset 0 2px 0 rgba(255,255,255,.9),inset 0 -2px 4px rgba(0,0,0,.01);
  }
  @media(min-width:640px){ .ai-main-card{ border-radius:1.5rem; } }
  @media(min-width:1024px){ .ai-main-card{ border-radius:1.7rem; } }

  .ai-tab-bar {
    padding:.85rem 1rem .75rem;
    border-bottom:1px solid #f1f5f9;
    background:linear-gradient(180deg,#f8fafc,#fff);
    shrink:0;
  }
  @media(min-width:640px){ .ai-tab-bar{ padding:1rem 1.25rem .85rem; } }

  .ai-logo-badge {
    position:relative; width:2.25rem; height:2.25rem;
    border-radius:.8rem; overflow:hidden; shrink:0;
  }
  @media(min-width:640px){ .ai-logo-badge{ width:2.5rem; height:2.5rem; border-radius:.9rem; } }
  .ai-logo-inner {
    width:100%; height:100%;
    display:flex; align-items:center; justify-content:center;
    background:linear-gradient(135deg,#6366f1,#4f46e5,#4338ca);
    box-shadow:0 4px 14px rgba(79,70,229,.2),inset 0 1px 0 rgba(255,255,255,.15),inset 0 -1px 0 rgba(0,0,0,.1);
  }

  .ai-tab-btn {
    display:flex; align-items:center; gap:.35rem;
    padding:.35rem .5rem; border-radius:.6rem; border:1px solid;
    font-size:.6rem; cursor:pointer;
    transition:all .3s ease;
  }
  @media(min-width:640px){ .ai-tab-btn{ padding:.4rem .65rem; border-radius:.7rem; gap:.4rem; } }

  .ai-provider-pill {
    display:flex; align-items:center; gap:.35rem;
    padding:.3rem .6rem; border-radius:.5rem;
    background:linear-gradient(145deg,#f8fafc,#fff);
    border:1px solid #e2e8f0;
    box-shadow:0 1px 2px rgba(0,0,0,.02),inset 0 1px 0 #fff;
  }

  /* ── BUBBLES ── */
  .ai-bubble-user {
    padding:.65rem .85rem; border-radius:1rem; border-top-right-radius:.25rem;
    background:linear-gradient(135deg,#6366f1,#4f46e5);
    color:#fff;
    box-shadow:0 4px 14px rgba(79,70,229,.15),inset 0 1px 0 rgba(255,255,255,.1);
  }
  .ai-bubble-bot {
    padding:.65rem .85rem; border-radius:1rem; border-top-left-radius:.25rem;
    background:linear-gradient(155deg,#fff,#fefefe,#faf8ff);
    color:#334155;
    border:1px solid rgba(0,0,0,.04);
    box-shadow:0 4px 14px rgba(0,0,0,.03),inset 0 1px 0 rgba(255,255,255,.9);
  }
  @media(min-width:640px){
    .ai-bubble-user,.ai-bubble-bot { padding:.75rem 1rem; border-radius:1.15rem; }
    .ai-bubble-user { border-top-right-radius:.3rem; }
    .ai-bubble-bot { border-top-left-radius:.3rem; }
  }

  /* ── META BADGES ── */
  .ai-meta-badge {
    display:inline-flex; align-items:center; gap:.2rem;
    padding:.15rem .4rem; border-radius:.35rem;
    font-size:.5rem; font-weight:700; text-transform:uppercase; letter-spacing:.06em;
  }
  .ai-meta-green { background:#ecfdf5; color:#059669; border:1px solid #a7f3d0; }
  .ai-meta-amber { background:#fffbeb; color:#d97706; border:1px solid #fde68a; }
  .ai-meta-red   { background:#fff1f2; color:#e11d48; border:1px solid #fecdd3; }
  .ai-meta-slate  { background:#f1f5f9; color:#64748b; border:1px solid #e2e8f0; }
  .ai-meta-indigo { background:#eef2ff; color:#4f46e5; border:1px solid #c7d2fe; }
  .ai-meta-violet { background:#f5f3ff; color:#7c3aed; border:1px solid #ddd6fe; }

  /* ── ACTION BTNS ── */
  .ai-action-btn {
    padding:.2rem; border-radius:.3rem; color:#cbd5e1;
    transition:all .2s; cursor:pointer; border:none; background:none;
  }
  .ai-action-btn:hover { color:#6366f1; background:#eef2ff; }
  .ai-action-active-green { color:#059669!important; background:#ecfdf5!important; }
  .ai-action-active-red { color:#e11d48!important; background:#fff1f2!important; }

  /* ── CITATION ── */
  .ai-citation-card {
    display:flex; align-items:flex-start; gap:.5rem;
    padding:.5rem .6rem; border-radius:.6rem;
    background:linear-gradient(145deg,#f8fafc,#f1f5f9);
    border:1px solid #e2e8f0;
  }
  .ai-citation-num {
    width:1.1rem; height:1.1rem; border-radius:.3rem; shrink:0;
    display:flex; align-items:center; justify-content:center;
    background:linear-gradient(135deg,#e0e7ff,#c7d2fe);
    color:#4f46e5; font-size:.45rem; font-weight:800;
    border:1px solid #a5b4fc;
  }

  /* ── INPUT ── */
  .ai-input-bar {
    padding:.6rem .75rem .5rem;
    background:linear-gradient(0deg,#f8fafc,#fff);
    shrink:0; position:relative;
  }
  @media(min-width:640px){ .ai-input-bar{ padding:.75rem 1rem .6rem; } }

  .ai-input-wrap {
    display:flex; align-items:flex-end; gap:.35rem;
    padding:.35rem;
    border-radius:1rem;
    background:linear-gradient(145deg,#f8fafc,#fff,#f8fafc);
    border:1.5px solid #e2e8f0;
    box-shadow:inset 0 2px 4px rgba(0,0,0,.015),0 1px 3px rgba(0,0,0,.02);
    transition:all .3s;
  }
  .ai-input-wrap:focus-within {
    border-color:#a5b4fc;
    box-shadow:0 0 0 3px rgba(99,102,241,.08),0 4px 16px rgba(99,102,241,.04);
  }

  .ai-input-action {
    padding:.4rem; border-radius:.55rem; color:#94a3b8; cursor:pointer;
    border:none; background:transparent; transition:all .2s;
  }
  .ai-input-action:hover { color:#6366f1; background:#eef2ff; }
  .ai-input-action-active { color:#6366f1!important; background:#eef2ff!important; box-shadow:inset 0 1px 2px rgba(99,102,241,.06); }

  .ai-textarea {
    flex:1; max-height:8rem; min-height:2.5rem;
    background:transparent; border:none; resize:none;
    padding:.6rem .5rem; font-size:.8rem; color:#334155;
    outline:none;
  }
  @media(min-width:640px){ .ai-textarea{ font-size:.84rem; } }
  .ai-textarea::placeholder { color:#cbd5e1; }

  .ai-send-btn {
    position:relative; padding:.45rem; border-radius:.65rem; color:#fff;
    background:linear-gradient(145deg,#6366f1,#4f46e5,#4338ca);
    border:none; cursor:pointer; overflow:hidden;
    transition:all .35s cubic-bezier(.4,0,.2,1);
    box-shadow:0 4px 12px rgba(79,70,229,.2),inset 0 1px 0 rgba(255,255,255,.15),inset 0 -1px 0 rgba(0,0,0,.1);
  }
  @media(min-width:640px){ .ai-send-btn{ padding:.5rem; border-radius:.7rem; } }
  .ai-send-btn:hover:not(:disabled) {
    transform:translateY(-1px) scale(1.05);
    box-shadow:0 6px 18px rgba(79,70,229,.25);
  }
  .ai-send-btn:active:not(:disabled) {
    transform:translateY(1px) scale(.96);
    box-shadow:0 2px 6px rgba(79,70,229,.15),inset 0 2px 4px rgba(0,0,0,.1);
  }
  .ai-send-btn:disabled { opacity:.35; cursor:not-allowed; }

  .ai-retry-btn {
    display:flex; align-items:center; gap:.5rem;
    padding:.5rem 1rem; border-radius:.75rem;
    font-size:.72rem; font-weight:700; color:#4f46e5; cursor:pointer;
    background:linear-gradient(145deg,#eef2ff,#e0e7ff);
    border:1px solid #c7d2fe; transition:all .25s;
    box-shadow:0 1px 3px rgba(99,102,241,.04);
  }
  .ai-retry-btn:hover { background:linear-gradient(145deg,#e0e7ff,#c7d2fe); transform:translateY(-1px); }

  .ai-attach-menu {
    border-radius:1rem; overflow:hidden;
    background:linear-gradient(155deg,#fff,#fefefe,#f8fafc);
    border:1px solid rgba(0,0,0,.06);
    box-shadow:0 20px 50px rgba(0,0,0,.1),0 4px 12px rgba(0,0,0,.04),inset 0 1px 0 rgba(255,255,255,.9);
  }
  .ai-attach-item {
    width:100%; display:flex; align-items:center; gap:.6rem;
    padding:.45rem .75rem; cursor:pointer; border:none; background:transparent;
    transition:background .15s;
  }
  .ai-attach-item:hover { background:#f8fafc; }

  /* ── HISTORY DRAWER ── */
  .ai-history-drawer {
    background:linear-gradient(160deg,#fff,#fefefe,#f8fafc);
    border-inline-end:1px solid #e2e8f0;
    box-shadow:10px 0 40px rgba(0,0,0,.06);
  }
  .ai-history-item {
    display:flex; align-items:center; gap:.5rem;
    padding:.5rem .6rem; border-radius:.65rem;
    cursor:pointer; transition:all .2s;
  }
  .ai-history-item:hover { background:#f8fafc; }
  .ai-history-active { background:#eef2ff!important; }

  .ai-close-btn-sm {
    padding:.3rem; border-radius:.4rem; cursor:pointer;
    border:none; background:transparent; color:#94a3b8; transition:all .2s;
  }
  .ai-close-btn-sm:hover { color:#64748b; background:#f1f5f9; }

  /* ── DOC / SOURCE / JOB CARDS ── */
  .ai-doc-card, .ai-source-card, .ai-job-card {
    position:relative; padding:.85rem 1rem; border-radius:1rem; overflow:hidden;
    background:linear-gradient(145deg,#f8fafc,#fff,#f8fafc);
    border:1px solid #e2e8f0;
    box-shadow:0 2px 8px rgba(0,0,0,.02),inset 0 1px 0 rgba(255,255,255,.7);
    transition:all .3s;
  }
  @media(min-width:640px){ .ai-doc-card,.ai-source-card,.ai-job-card { padding:1rem 1.15rem; border-radius:1.1rem; } }
  .ai-doc-card:hover, .ai-source-card:hover {
    border-color:#c7d2fe;
    box-shadow:0 6px 20px rgba(99,102,241,.04),inset 0 1px 0 rgba(255,255,255,.7);
    transform:translateY(-2px);
  }

  /* ── STAT CARDS ── */
  .ai-stat-card {
    position:relative; padding:.85rem; border-radius:1rem; border:1px solid; overflow:hidden;
    box-shadow:0 4px 14px rgba(0,0,0,.02),inset 0 2px 0 rgba(255,255,255,.55),inset 0 -1px 0 rgba(0,0,0,.015);
  }
  @media(min-width:640px){ .ai-stat-card{ padding:1rem; border-radius:1.15rem; } }
  .ai-stat-card-sm {
    position:relative; padding:.7rem; border-radius:.85rem; border:1px solid; overflow:hidden;
    box-shadow:0 3px 10px rgba(0,0,0,.02),inset 0 1px 0 rgba(255,255,255,.5);
  }
  @media(min-width:640px){ .ai-stat-card-sm{ padding:.85rem; border-radius:1rem; } }

  /* ── TRAINING CTA ── */
  .ai-train-cta {
    position:relative; padding:1.15rem; border-radius:1.15rem; overflow:hidden;
    background:linear-gradient(135deg,#6366f1,#4f46e5,#4338ca);
    box-shadow:0 12px 35px rgba(79,70,229,.2),inset 0 1px 0 rgba(255,255,255,.1),inset 0 -2px 0 rgba(0,0,0,.1);
  }
  @media(min-width:640px){ .ai-train-cta{ padding:1.5rem; border-radius:1.3rem; } }

  .ai-train-btn {
    position:relative; padding:.6rem 1.25rem; border-radius:.85rem;
    font-size:.78rem; font-weight:800; color:#4f46e5;
    background:linear-gradient(145deg,#fff,#f8fafc);
    border:none; cursor:pointer; overflow:hidden;
    transition:all .35s;
    box-shadow:0 6px 18px rgba(0,0,0,.1),inset 0 1px 0 #fff,inset 0 -1px 0 rgba(0,0,0,.03);
  }
  @media(min-width:640px){ .ai-train-btn{ padding:.7rem 1.5rem; font-size:.82rem; border-radius:.95rem; } }
  .ai-train-btn:hover:not(:disabled) { transform:translateY(-2px); box-shadow:0 10px 28px rgba(0,0,0,.12); }
  .ai-train-btn:disabled { opacity:.5; cursor:not-allowed; }

  .ai-progress-card {
    padding:1rem; border-radius:1rem;
    background:linear-gradient(145deg,#eef2ff,#e0e7ff,#eef2ff);
    border:1px solid #c7d2fe;
    box-shadow:0 2px 8px rgba(99,102,241,.04),inset 0 1px 0 rgba(255,255,255,.5);
  }

  /* ── SECTION ICON ── */
  .ai-section-icon {
    width:1.6rem; height:1.6rem; border-radius:.45rem; shrink:0;
    display:flex; align-items:center; justify-content:center;
    box-shadow:inset 0 1px 0 rgba(255,255,255,.5);
  }

  .ai-empty-state {
    border:2px dashed #e2e8f0; border-radius:1.3rem;
  }

  /* ── MODAL ── */
  .ai-modal {
    position:relative; width:100%; max-width:32rem;
    border-radius:1.4rem; overflow:hidden;
    background:linear-gradient(165deg,#fff,#fefefe,#faf8ff,#f8fafc);
    border:1px solid rgba(0,0,0,.05);
    box-shadow:0 50px 120px rgba(0,0,0,.12),0 20px 50px rgba(0,0,0,.06),0 4px 12px rgba(0,0,0,.04),
      inset 0 2px 0 rgba(255,255,255,.85);
  }
  @media(min-width:640px){ .ai-modal{ border-radius:1.6rem; } }

  .ai-close-btn {
    padding:.4rem; border-radius:.5rem; cursor:pointer;
    border:1px solid #e2e8f0; background:linear-gradient(145deg,#fff,#f8fafc);
    box-shadow:0 1px 3px rgba(0,0,0,.03),inset 0 1px 0 #fff;
    transition:all .25s;
  }
  .ai-close-btn:hover { border-color:#fecaca; background:linear-gradient(145deg,#fef2f2,#fff5f5); }

  /* ── FIELD CARDS ── */
  .ai-field-card-sky {
    position:relative; padding:.85rem; border-radius:.85rem; overflow:hidden;
    background:linear-gradient(145deg,#eff6ff,#dbeafe,#eff6ff);
    border:1px solid #bfdbfe;
    box-shadow:0 3px 10px rgba(59,130,246,.03),inset 0 1px 0 rgba(255,255,255,.55);
  }
  @media(min-width:640px){ .ai-field-card-sky{ padding:1rem; border-radius:1rem; } }

  .ai-field-card-violet {
    position:relative; padding:.85rem; border-radius:.85rem; overflow:hidden;
    background:linear-gradient(145deg,#f5f3ff,#ede9fe,#f5f3ff);
    border:1px solid #ddd6fe;
    box-shadow:0 3px 10px rgba(139,92,246,.03),inset 0 1px 0 rgba(255,255,255,.55);
  }
  @media(min-width:640px){ .ai-field-card-violet{ padding:1rem; border-radius:1rem; } }

  .ai-field-card-emerald {
    position:relative; padding:.85rem; border-radius:.85rem; overflow:hidden;
    background:linear-gradient(145deg,#ecfdf5,#d1fae5,#ecfdf5);
    border:1px solid #a7f3d0;
    box-shadow:0 3px 10px rgba(16,185,129,.03),inset 0 1px 0 rgba(255,255,255,.5);
  }
  @media(min-width:640px){ .ai-field-card-emerald{ padding:1rem; border-radius:1rem; } }

  .ai-field-card-amber {
    position:relative; padding:.85rem; border-radius:.85rem; overflow:hidden;
    background:linear-gradient(145deg,#fffbeb,#fef3c7,#fffbeb);
    border:1px solid #fde68a;
    box-shadow:0 3px 10px rgba(245,158,11,.03),inset 0 1px 0 rgba(255,255,255,.5);
  }
  @media(min-width:640px){ .ai-field-card-amber{ padding:1rem; border-radius:1rem; } }

  /* ── INPUTS ── */
  .ai-label {
    display:flex; align-items:center; gap:.3rem;
    font-size:.6rem; font-weight:700; color:#64748b;
    margin-bottom:.4rem; text-transform:uppercase; letter-spacing:.12em;
  }
  @media(min-width:640px){ .ai-label{ font-size:.65rem; } }

  .ai-input {
    width:100%; padding:.6rem .8rem; border-radius:.7rem;
    font-size:.78rem; color:#1e293b;
    background:linear-gradient(145deg,rgba(255,255,255,.85),rgba(255,255,255,.95));
    border:1.5px solid rgba(0,0,0,.06); outline:none;
    transition:all .3s;
    box-shadow:inset 0 2px 4px rgba(0,0,0,.02),0 1px 2px rgba(0,0,0,.02);
  }
  @media(min-width:640px){ .ai-input{ padding:.65rem .9rem; font-size:.82rem; border-radius:.8rem; } }
  .ai-input:focus { background:#fff; border-color:rgba(99,102,241,.25); box-shadow:inset 0 1px 2px rgba(0,0,0,.01),0 0 0 3px rgba(99,102,241,.08); }
  .ai-input::placeholder { color:#cbd5e1; }
  .ai-textarea-field { resize:none; line-height:1.65; }
  .ai-select { appearance:none; cursor:pointer; }

  /* ── BUTTONS ── */
  .ai-btn-primary {
    padding:.65rem 1.25rem; border-radius:.85rem;
    font-size:.78rem; font-weight:800; color:#fff;
    background:linear-gradient(145deg,#6366f1,#4f46e5,#4338ca);
    border:none; cursor:pointer; overflow:hidden;
    transition:all .35s cubic-bezier(.4,0,.2,1);
    box-shadow:0 6px 20px rgba(79,70,229,.2),0 2px 4px rgba(0,0,0,.06),
      inset 0 1px 0 rgba(255,255,255,.15),inset 0 -2px 0 rgba(0,0,0,.12);
  }
  @media(min-width:640px){ .ai-btn-primary{ padding:.7rem 1.5rem; font-size:.82rem; border-radius:.95rem; } }
  .ai-btn-primary:hover:not(:disabled) { transform:translateY(-2px) scale(1.02); box-shadow:0 12px 32px rgba(79,70,229,.25); }
  .ai-btn-primary:active:not(:disabled) { transform:translateY(1px) scale(.98); }
  .ai-btn-primary:disabled { opacity:.4; cursor:not-allowed; }

  .ai-btn-primary-sm {
    display:flex; align-items:center; gap:.35rem;
    padding:.45rem .8rem; border-radius:.65rem;
    font-size:.68rem; font-weight:700; color:#fff; cursor:pointer;
    background:linear-gradient(145deg,#6366f1,#4f46e5);
    border:none; transition:all .25s;
    box-shadow:0 3px 10px rgba(79,70,229,.15),inset 0 1px 0 rgba(255,255,255,.12);
  }
  @media(min-width:640px){ .ai-btn-primary-sm{ padding:.5rem 1rem; font-size:.72rem; border-radius:.75rem; } }
  .ai-btn-primary-sm:hover { transform:translateY(-1px); box-shadow:0 6px 18px rgba(79,70,229,.2); }

  .ai-btn-cancel {
    padding:.65rem 1rem; border-radius:.85rem;
    font-size:.78rem; font-weight:600; color:#64748b;
    background:linear-gradient(145deg,#fff,#f8fafc);
    border:1px solid #e2e8f0; cursor:pointer;
    transition:all .25s;
    box-shadow:0 1px 3px rgba(0,0,0,.02),inset 0 1px 0 #fff;
  }
  @media(min-width:640px){ .ai-btn-cancel{ padding:.7rem 1.25rem; font-size:.82rem; border-radius:.95rem; } }
  .ai-btn-cancel:hover { background:linear-gradient(145deg,#f8fafc,#f1f5f9); border-color:#cbd5e1; }
`;
