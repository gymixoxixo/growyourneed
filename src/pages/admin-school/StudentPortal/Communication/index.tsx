import {
  Archive,
  Bell,
  ChevronLeft,
  Clock,
  MessageCircle,
  Paperclip,
  Phone,
  Plus,
  Search,
  Send,
  Smile,
  UserCircle,
  Users,
  Video,
  X,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import React, { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ErrorState from "../../../../components/ErrorState";
import {
  useMessages,
  useSendMessage,
} from "../../../../hooks/admin-school/useMessages";
import type { Message as ThreadMessage } from "../../../../types";

interface Contact {
  id: string;
  name: string;
  role: string;
  lastMessage: string;
  lastTime: string;
  unread: number;
  avatar: string;
}

const inputCls =
  "w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition-all";

const sidebarTabs = [
  { key: "All", icon: MessageCircle, label: "All Chats" },
  { key: "Parents", icon: Users, label: "Parents" },
  { key: "Archived", icon: Archive, label: "Archived" },
  { key: "Compose", icon: Plus, label: "New Message" },
] as const;

type SidebarTab = (typeof sidebarTabs)[number]["key"];

export default function Communication() {
  const { t } = useTranslation();
  const [activeTab, setActiveTab] = useState<SidebarTab>("All");
  const [selectedContactId, setSelectedContactId] = useState<string | null>(
    null,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [messageText, setMessageText] = useState("");
  const [showCompose, setShowCompose] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { data: messages, isLoading, isError } = useMessages();
  const sendMessage = useSendMessage();

  // Compose form
  const [composeRecipient, setComposeRecipient] = useState("");
  const [composeSubject, setComposeSubject] = useState("");
  const [composeContent, setComposeContent] = useState("");

  // Derive contacts from messages
  const contacts: Contact[] = React.useMemo(() => {
    if (!messages || messages.length === 0) return [];
    const contactMap = new Map<string, Contact>();
    for (const msg of messages) {
      const m = msg;
      const contactId = m.sender_id;
      if (!contactMap.has(contactId)) {
        contactMap.set(contactId, {
          id: contactId,
          name: m.sender_name || `User ${contactId.slice(0, 8)}`,
          role: "Parent",
          lastMessage: m.content,
          lastTime: m.created_at,
          unread: m.read === 0 ? 1 : 0,
          avatar: (m.sender_name || contactId).charAt(0).toUpperCase(),
        });
      } else {
        const existing = contactMap.get(contactId)!;
        if (new Date(m.created_at) > new Date(existing.lastTime)) {
          existing.lastMessage = m.content;
          existing.lastTime = m.created_at;
        }
        if (m.read === 0) existing.unread += 1;
      }
    }
    return Array.from(contactMap.values()).sort(
      (a, b) => new Date(b.lastTime).getTime() - new Date(a.lastTime).getTime(),
    );
  }, [messages]);

  const filteredContacts = contacts.filter((c) =>
    c.name.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  // Get thread for selected contact
  const thread: ThreadMessage[] = React.useMemo(() => {
    if (!messages || !selectedContactId) return [];
    return messages
      .filter(
        (m) =>
          m.sender_id === selectedContactId ||
          m.receiver_id === selectedContactId,
      )
      .sort(
        (a, b) =>
          new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
      );
  }, [messages, selectedContactId]);

  const selectedContact = contacts.find((c) => c.id === selectedContactId);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [thread.length]);

  const handleSendReply = () => {
    if (!messageText.trim() || !selectedContactId) return;
    const lastSubject =
      thread.length > 0 ? thread[thread.length - 1].subject : "";
    sendMessage.mutate(
      {
        receiver_id: selectedContactId,
        subject: lastSubject ? `Re: ${lastSubject}` : "Message",
        content: messageText,
      },
      {
        onSuccess: () => {
          setMessageText("");
          toast.success("Message sent");
        },
        onError: () => toast.error("Failed to send message"),
      },
    );
  };

  const handleComposeSend = () => {
    if (!composeRecipient.trim() || !composeContent.trim()) {
      toast.error("Recipient and message are required");
      return;
    }
    sendMessage.mutate(
      {
        receiver_id: composeRecipient,
        subject: composeSubject || "New Message",
        content: composeContent,
      },
      {
        onSuccess: () => {
          setComposeRecipient("");
          setComposeSubject("");
          setComposeContent("");
          setShowCompose(false);
          setActiveTab("All");
          toast.success("Message sent successfully");
        },
        onError: () => toast.error("Failed to send message"),
      },
    );
  };

  const formatTime = (dateStr: string) => {
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffDays = Math.floor(diffMs / 86400000);
    if (diffDays === 0)
      return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    if (diffDays === 1) return "Yesterday";
    if (diffDays < 7) return d.toLocaleDateString([], { weekday: "short" });
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
  };

  const renderComposeView = () => (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex-1 flex flex-col p-6"
    >
      <div className="flex items-center justify-between mb-6">
        <h2 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <Plus className="w-5 h-5 text-indigo-600" />
          {t("communication.new_message", "New Message")}
        </h2>
        <button
          onClick={() => {
            setShowCompose(false);
            setActiveTab("All");
          }}
          className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
        >
          <X className="w-5 h-5 text-gray-500" />
        </button>
      </div>
      <div className="space-y-4 max-w-lg">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1.5">
            Recipient ID
          </label>
          <input
            type="text"
            value={composeRecipient}
            onChange={(e) => setComposeRecipient(e.target.value)}
            placeholder="Enter recipient user ID"
            className={inputCls}
            autoFocus
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1.5">
            Subject
          </label>
          <input
            type="text"
            value={composeSubject}
            onChange={(e) => setComposeSubject(e.target.value)}
            placeholder="Message subject"
            className={inputCls}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1.5">
            Message
          </label>
          <textarea
            value={composeContent}
            onChange={(e) => setComposeContent(e.target.value)}
            placeholder="Type your message..."
            className={`${inputCls} min-h-30 resize-none`}
            rows={5}
          />
        </div>
        <div className="flex gap-3 pt-2">
          <button
            onClick={handleComposeSend}
            disabled={sendMessage.isPending}
            className="flex items-center gap-2 px-5 py-2.5 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors disabled:opacity-50"
          >
            <Send className="w-4 h-4" />
            Send Message
          </button>
          <button
            onClick={() => {
              setShowCompose(false);
              setActiveTab("All");
            }}
            className="px-5 py-2.5 border border-gray-200 rounded-xl text-sm font-medium text-gray-600 hover:bg-gray-50 transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </motion.div>
  );

  const renderContactList = () => (
    <div
      className={`w-full md:w-80 lg:w-96 border-e border-gray-100 flex flex-col bg-gray-50/30 ${selectedContactId ? "hidden md:flex" : "flex"}`}
    >
      <div className="p-3 border-b border-gray-100 shrink-0">
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute inset-s-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search contacts..."
            className="w-full ps-9 pe-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 bg-white"
          />
        </div>
      </div>
      <div className="flex-1 overflow-y-auto">
        {isLoading ? (
          <div className="flex justify-center py-10">
            <div className="w-6 h-6 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filteredContacts.length === 0 ? (
          <div className="p-10 text-center text-gray-400">
            <MessageCircle className="w-10 h-10 mx-auto mb-3 opacity-20" />
            <p className="text-sm">No conversations yet</p>
          </div>
        ) : (
          filteredContacts.map((contact) => (
            <button
              key={contact.id}
              onClick={() => setSelectedContactId(contact.id)}
              className={`w-full p-3 flex items-start gap-3 border-b border-gray-100 transition-colors text-start ${
                selectedContactId === contact.id
                  ? "bg-indigo-50 border-s-4 border-s-indigo-600"
                  : "hover:bg-white border-s-4 border-s-transparent"
              }`}
            >
              <div className="w-10 h-10 rounded-full bg-linear-to-br from-indigo-400 to-purple-500 text-white flex items-center justify-center font-bold text-sm shrink-0">
                {contact.avatar}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex justify-between items-start mb-0.5">
                  <h4 className="text-sm font-semibold text-gray-900 truncate pe-2">
                    {contact.name}
                  </h4>
                  <span className="text-[10px] text-gray-400 whitespace-nowrap">
                    {formatTime(contact.lastTime)}
                  </span>
                </div>
                <div className="flex items-center gap-1 mb-0.5">
                  <span className="text-[10px] font-medium text-indigo-500 bg-indigo-50 px-1.5 py-0.5 rounded">
                    {contact.role}
                  </span>
                </div>
                <p className="text-xs text-gray-500 line-clamp-1">
                  {contact.lastMessage}
                </p>
              </div>
              {contact.unread > 0 && (
                <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0 relative">
                  <Bell className="w-3 h-3" />
                </span>
              )}
            </button>
          ))
        )}
      </div>
    </div>
  );

  const renderThread = () => (
    <div
      className={`flex-1 flex flex-col min-h-0 bg-white ${!selectedContactId ? "hidden md:flex" : "flex"}`}
    >
      {selectedContact ? (
        <>
          <div className="px-4 py-3 border-b border-gray-100 flex items-center gap-3 shrink-0">
            <button
              onClick={() => setSelectedContactId(null)}
              className="md:hidden p-1.5 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ChevronLeft className="w-5 h-5 text-gray-600" />
            </button>
            <div className="w-9 h-9 rounded-full bg-linear-to-br from-indigo-400 to-purple-500 text-white flex items-center justify-center font-bold text-sm shrink-0">
              {selectedContact.avatar}
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-bold text-gray-900 truncate">
                {selectedContact.name}
              </h3>
              <p className="text-[10px] text-gray-500 font-medium">
                {selectedContact.role}
              </p>
            </div>
            <div className="flex items-center gap-1">
              <button
                disabled
                className="p-2 rounded-lg opacity-40 cursor-not-allowed"
                title="Voice calls — coming soon"
              >
                <Phone className="w-4 h-4 text-gray-400" />
              </button>
              <button
                disabled
                className="p-2 rounded-lg opacity-40 cursor-not-allowed"
                title="Video calls — coming soon"
              >
                <Video className="w-4 h-4 text-gray-400" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            <AnimatePresence mode="popLayout">
              {thread.length === 0 ? (
                <div className="flex-1 flex items-center justify-center text-gray-400 py-10">
                  <p className="text-sm">Start the conversation</p>
                </div>
              ) : (
                thread.map((msg, idx) => {
                  const isMine = msg.sender_id !== selectedContactId;
                  const showDate =
                    idx === 0 ||
                    new Date(msg.created_at).toDateString() !==
                      new Date(thread[idx - 1].created_at).toDateString();
                  return (
                    <React.Fragment key={msg.id}>
                      {showDate && (
                        <div className="flex items-center gap-3 my-2">
                          <div className="flex-1 h-px bg-gray-100" />
                          <span className="text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                            {new Date(msg.created_at).toLocaleDateString([], {
                              weekday: "long",
                              month: "short",
                              day: "numeric",
                            })}
                          </span>
                          <div className="flex-1 h-px bg-gray-100" />
                        </div>
                      )}
                      <motion.div
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: idx * 0.02 }}
                        className={`flex ${isMine ? "justify-end" : "justify-start"}`}
                      >
                        <div
                          className={`max-w-[75%] ${isMine ? "order-1" : ""}`}
                        >
                          {msg.subject && idx === 0 && (
                            <p
                              className={`text-[10px] font-semibold mb-1 ${isMine ? "text-end text-indigo-400" : "text-gray-400"}`}
                            >
                              {msg.subject}
                            </p>
                          )}
                          <div
                            className={`p-3 rounded-2xl text-sm leading-relaxed ${
                              isMine
                                ? "bg-indigo-600 text-white rounded-br-md"
                                : "bg-gray-100 text-gray-900 rounded-bl-md"
                            }`}
                          >
                            {msg.content}
                          </div>
                          <div
                            className={`flex items-center gap-1 mt-1 ${isMine ? "justify-end" : ""}`}
                          >
                            <Clock className="w-2.5 h-2.5 text-gray-400" />
                            <span className="text-[9px] text-gray-400">
                              {new Date(msg.created_at).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    </React.Fragment>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </AnimatePresence>
          </div>

          <div className="p-3 border-t border-gray-100 shrink-0 bg-white">
            <div className="flex items-end gap-2 bg-gray-50 border border-gray-200 rounded-2xl p-2 focus-within:ring-2 focus-within:ring-indigo-500 focus-within:border-transparent transition-all">
              <button
                disabled
                className="p-1.5 text-gray-300 cursor-not-allowed shrink-0"
                title="File attachments — coming soon"
              >
                <Paperclip className="w-4 h-4" />
              </button>
              <textarea
                ref={textareaRef}
                value={messageText}
                onChange={(e) => setMessageText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendReply();
                  }
                }}
                placeholder="Type a message..."
                className="flex-1 bg-transparent resize-none min-h-9 max-h-25 py-1.5 text-sm focus:outline-none"
                rows={1}
              />
              <button
                disabled
                className="p-1.5 text-gray-300 cursor-not-allowed shrink-0"
                title="Emoji picker — coming soon"
              >
                <Smile className="w-4 h-4" />
              </button>
              <button
                onClick={handleSendReply}
                disabled={!messageText.trim() || sendMessage.isPending}
                className="p-2 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-colors disabled:opacity-50 shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </>
      ) : (
        <div className="flex-1 flex flex-col items-center justify-center text-gray-400">
          <div className="w-20 h-20 rounded-full bg-gray-50 flex items-center justify-center mb-4">
            <UserCircle className="w-10 h-10 opacity-30" />
          </div>
          <p className="text-base font-medium text-gray-500 mb-1">
            Select a conversation
          </p>
          <p className="text-xs text-gray-400">
            Choose a contact to start messaging
          </p>
        </div>
      )}
    </div>
  );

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
        {sidebarTabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => {
              setActiveTab(tab.key);
              if (tab.key === "Compose") setShowCompose(true);
              else setShowCompose(false);
            }}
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
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 flex flex-col min-h-0 overflow-hidden flex-1">
        {showCompose || activeTab === "Compose" ? (
          renderComposeView()
        ) : (
          <div className="flex-1 flex min-h-0">
            {renderContactList()}
            {renderThread()}
          </div>
        )}
      </div>
    </motion.div>
  );
}
