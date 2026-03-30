import {
  Archive,
  Clock,
  Edit,
  FileEdit,
  Inbox,
  Loader2,
  MessageSquare,
  MoreVertical,
  Paperclip,
  Reply,
  Search,
  Send,
  Star,
  Trash2,
} from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../../components/ConfirmModal";
import ErrorState from "../../../../components/ErrorState";
import {
  useDeleteMessage,
  useMessages,
  useSendMessage,
  useUpdateMessage,
} from "../../../../hooks/admin-school/useMessages";
import type { Message } from "../../../../types";
import ComposeMessageModal from "./ComposeMessageModal";

export default function Messages() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState("Inbox");
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(
    null,
  );
  const [isComposeOpen, setIsComposeOpen] = useState(false);
  const { data: messages, isLoading, isError } = useMessages();
  const updateMessage = useUpdateMessage();
  const sendMessage = useSendMessage();
  const deleteMessage = useDeleteMessage();
  const [replyText, setReplyText] = useState("");
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [confirmDeleteMsgId, setConfirmDeleteMsgId] = useState<string | null>(
    null,
  );

  const sentMessages = useMemo(
    () =>
      messages?.filter(
        (m: Message) =>
          m.subject?.startsWith("Re:") || m.subject?.startsWith("[Sent]"),
      ) || [],
    [messages],
  );
  const draftMessages = useMemo(
    () =>
      messages?.filter((m: Message) => m.subject?.startsWith("[Draft]")) || [],
    [messages],
  );

  const renderContent = () => {
    switch (activeTab) {
      case "Sent":
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h2 className="text-xl font-bold text-gray-900">Sent Messages</h2>
              <button
                onClick={() => setIsComposeOpen(true)}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors"
              >
                <Edit className="w-4 h-4" />
                {t("teacher.compose")}
              </button>
            </div>
            {isLoading ? (
              <div className="py-20 flex justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
              </div>
            ) : sentMessages.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
                <Send className="w-14 h-14 mb-4 opacity-20" />
                <p className="font-medium text-gray-500 mb-1">
                  No sent messages
                </p>
                <p className="text-sm">
                  Messages you send or reply to will appear here.
                </p>
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto space-y-2">
                {sentMessages.map((msg: Message) => (
                  <div
                    key={msg.id}
                    className="flex items-center gap-4 p-4 border border-gray-100 rounded-2xl hover:border-indigo-200 transition-colors group"
                  >
                    <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold shrink-0">
                      {msg.recipient_id?.charAt(0)?.toUpperCase() || "U"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-gray-900 truncate">
                          {msg.subject || "(No Subject)"}
                        </h4>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5">
                        To: {msg.recipient_id?.slice(0, 8) || "Unknown"} •{" "}
                        {new Date(msg.created_at).toLocaleString()}
                      </p>
                      <p className="text-xs text-gray-400 mt-1 line-clamp-1">
                        {msg.content}
                      </p>
                    </div>
                    <button
                      onClick={() => {
                        setConfirmDeleteMsgId(msg.id);
                      }}
                      className="p-2 text-gray-300 hover:text-rose-500 rounded-lg opacity-0 group-hover:opacity-100 transition-all"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      case "Drafts":
        return (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h2 className="text-xl font-bold text-gray-900">Drafts</h2>
              <button
                onClick={() => setIsComposeOpen(true)}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors"
              >
                <Edit className="w-4 h-4" />
                New Draft
              </button>
            </div>
            {isLoading ? (
              <div className="py-20 flex justify-center">
                <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
              </div>
            ) : draftMessages.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
                <FileEdit className="w-14 h-14 mb-4 opacity-20" />
                <p className="font-medium text-gray-500 mb-1">No drafts</p>
                <p className="text-sm">
                  Unsent messages will be saved here as drafts.
                </p>
              </div>
            ) : (
              <div className="flex-1 min-h-0 overflow-y-auto space-y-2">
                {draftMessages.map((msg: Message) => (
                  <div
                    key={msg.id}
                    className="flex items-center gap-4 p-4 border border-amber-100 bg-amber-50/30 rounded-2xl hover:border-amber-200 transition-colors group"
                  >
                    <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                      <FileEdit className="w-5 h-5" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h4 className="font-bold text-gray-900 truncate">
                          {msg.subject?.replace("[Draft] ", "") ||
                            "(No Subject)"}
                        </h4>
                        <span className="text-[10px] font-medium bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded">
                          DRAFT
                        </span>
                      </div>
                      <p className="text-xs text-gray-500 mt-0.5 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Last edited:{" "}
                        {new Date(
                          msg.updated_at || msg.created_at,
                        ).toLocaleString()}
                      </p>
                      <p className="text-xs text-gray-400 mt-1 line-clamp-1">
                        {msg.content}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-all">
                      <button
                        onClick={() => setIsComposeOpen(true)}
                        className="px-3 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                      >
                        Resume
                      </button>
                      <button
                        onClick={() => setConfirmDeleteMsgId(msg.id)}
                        className="p-2 text-gray-300 hover:text-rose-500 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      case "Inbox":
      default:
        const selectedMessage = messages?.find(
          (m: Message) => m.id === selectedMessageId,
        );

        return (
          <div className="flex-1 flex flex-col min-h-0">
            <div className="flex items-center justify-between mb-6 shrink-0">
              <h2 className="text-xl font-bold text-gray-900">
                {t("subnav.messages")}
              </h2>
              <div className="flex items-center gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-gray-400 absolute inset-s-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder={t("common.search")}
                    className="ps-9 pe-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 w-64"
                  />
                </div>
                <button
                  onClick={() => setIsComposeOpen(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors"
                >
                  <Edit className="w-4 h-4" />
                  {t("teacher.compose")}
                </button>
              </div>
            </div>

            <div className="flex-1 flex min-h-0 border border-gray-200 rounded-2xl overflow-hidden">
              {/* Message List */}
              <div
                className={`w-full md:w-1/3 border-e border-gray-200 flex flex-col bg-gray-50/50 ${selectedMessageId ? "hidden md:flex" : "flex"}`}
              >
                <div className="overflow-y-auto flex-1">
                  {isLoading ? (
                    <div className="flex justify-center py-10">
                      <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
                    </div>
                  ) : messages?.length === 0 ? (
                    <div className="p-10 text-center text-gray-400">
                      {t("admissions.no_inquiries")}
                    </div>
                  ) : (
                    messages?.map((msg: Message) => (
                      <div
                        key={msg.id}
                        onClick={() => setSelectedMessageId(msg.id)}
                        className={`p-4 border-b border-gray-100 cursor-pointer transition-colors ${
                          selectedMessageId === msg.id
                            ? "bg-indigo-50 border-s-4 border-s-indigo-600"
                            : "bg-transparent border-s-4 border-s-transparent hover:bg-white"
                        }`}
                      >
                        <div className="flex justify-between items-start mb-1">
                          <h4 className="text-sm font-bold text-gray-900 truncate pe-2">
                            {t("teacher.from")}: {msg.sender_id.slice(0, 8)}
                          </h4>
                          <span className="text-xs text-gray-500 whitespace-nowrap">
                            {new Date(msg.created_at).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                        <div className="flex items-center gap-2 mb-1">
                          <h5 className="text-sm text-gray-800 font-semibold truncate">
                            {msg.subject || "(No Subject)"}
                          </h5>
                        </div>
                        <p className="text-xs text-gray-500 line-clamp-2">
                          {msg.content}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Message Detail */}
              <div
                className={`flex-1 flex flex-col bg-white ${!selectedMessageId ? "hidden md:flex" : "flex"}`}
              >
                {selectedMessage ? (
                  <>
                    <div className="p-6 border-b border-gray-100 shrink-0">
                      <div className="flex justify-between items-start mb-4">
                        <h3 className="text-xl font-bold text-gray-900">
                          {selectedMessage.subject || "(No Subject)"}
                        </h3>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() =>
                              updateMessage.mutate({
                                id: selectedMessage.id,
                                subject: `⭐ ${selectedMessage.subject || "(No Subject)"}`,
                              })
                            }
                            className="p-2 text-gray-400 hover:text-amber-500 hover:bg-amber-50 rounded-lg transition-colors"
                          >
                            <Star className="w-5 h-5" />
                          </button>
                          <button
                            onClick={() => {
                              const textarea = document.querySelector(
                                "textarea",
                              ) as HTMLTextAreaElement;
                              if (textarea) textarea.focus();
                            }}
                            className="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                          >
                            <Reply className="w-5 h-5" />
                          </button>
                          <div className="relative">
                            <button
                              onClick={() => setShowMoreMenu(!showMoreMenu)}
                              className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                            >
                              <MoreVertical className="w-5 h-5" />
                            </button>
                            {showMoreMenu && (
                              <>
                                <div
                                  className="fixed inset-0 z-20"
                                  onClick={() => setShowMoreMenu(false)}
                                />
                                <div className="absolute inset-e-0 top-full mt-1 z-30 bg-white border border-gray-200 rounded-xl shadow-lg py-1 w-44">
                                  <button
                                    onClick={() => {
                                      updateMessage.mutate({
                                        id: selectedMessage.id,
                                        subject: `[Archived] ${selectedMessage.subject || ""}`,
                                      });
                                      setShowMoreMenu(false);
                                      toast.success("Message archived");
                                    }}
                                    className="w-full text-start px-4 py-2 text-sm text-gray-700 hover:bg-gray-50 flex items-center gap-2"
                                  >
                                    <Archive className="w-4 h-4" /> Archive
                                  </button>
                                  <button
                                    onClick={() => {
                                      setConfirmDeleteMsgId(selectedMessage.id);
                                      setShowMoreMenu(false);
                                    }}
                                    className="w-full text-start px-4 py-2 text-sm text-rose-700 hover:bg-rose-50 flex items-center gap-2 border-t border-gray-100"
                                  >
                                    <Trash2 className="w-4 h-4" /> Delete
                                  </button>
                                </div>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-indigo-100 text-indigo-700 flex items-center justify-center font-bold">
                          {selectedMessage.sender_id.charAt(0)}
                        </div>
                        <div>
                          <p className="font-medium text-gray-900">
                            User {selectedMessage.sender_id.slice(0, 8)}
                          </p>
                          <p className="text-xs text-gray-500">
                            to me •{" "}
                            {new Date(
                              selectedMessage.created_at,
                            ).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    </div>
                    <div className="p-6 flex-1 overflow-y-auto text-gray-700 text-sm leading-relaxed whitespace-pre-wrap">
                      {selectedMessage.content}
                    </div>
                    <div className="p-4 border-t border-gray-100 shrink-0 bg-gray-50/50">
                      <div className="bg-white border border-gray-200 rounded-xl p-2 flex items-end gap-2 focus-within:ring-2 focus-within:ring-indigo-500 focus-within:border-transparent transition-all">
                        <textarea
                          placeholder={`${t("teacher.reply")}...`}
                          className="flex-1 max-h-32 min-h-10 p-2 resize-none focus:outline-none text-sm"
                          rows={1}
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                        ></textarea>
                        <button
                          disabled
                          className="p-2 text-gray-300 cursor-not-allowed rounded-lg shrink-0"
                          title="File attachments — coming soon"
                        >
                          <Paperclip className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            if (!replyText.trim()) return;
                            sendMessage.mutate({
                              receiver_id: selectedMessage.sender_id,
                              subject: `Re: ${selectedMessage.subject || ""}`,
                              content: replyText,
                            });
                            setReplyText("");
                          }}
                          className="p-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors shrink-0"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
                    <MessageSquare className="w-16 h-16 mb-4 opacity-20" />
                    <p>{t("teacher.select_message")}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
    }
  };

  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 flex flex-col min-h-0 gap-4 md:gap-6 px-1 sm:px-2 md:px-4"
    >
      {/* Pill Tabs */}
      <div className="flex items-center gap-2 shrink-0 overflow-x-auto">
        {(
          [
            { key: "Inbox", icon: Inbox, label: "Inbox" },
            { key: "Sent", icon: Send, label: "Sent" },
            { key: "Drafts", icon: MessageSquare, label: "Drafts" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === tab.key
                ? "bg-indigo-600 text-white shadow-md shadow-indigo-500/25"
                : "bg-white text-gray-600 hover:bg-gray-100 border border-gray-200"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Content Card */}
      <div className="bg-white rounded-2xl p-6 md:p-8 shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden flex-1">
        {renderContent()}
      </div>
      <ComposeMessageModal
        isOpen={isComposeOpen}
        onClose={() => setIsComposeOpen(false)}
      />
      <ConfirmModal
        isOpen={!!confirmDeleteMsgId}
        title="Delete Message"
        message="Are you sure you want to delete this message?"
        onConfirm={() => {
          if (confirmDeleteMsgId) {
            deleteMessage.mutate(confirmDeleteMsgId);
            setSelectedMessageId(null);
          }
          setConfirmDeleteMsgId(null);
        }}
        onCancel={() => setConfirmDeleteMsgId(null)}
      />
    </motion.div>
  );
}
