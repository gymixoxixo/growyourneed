import { Loader2, Send, X } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import toast from "react-hot-toast";
import { useSendMessage } from "../../../../hooks/admin-school/useMessages";
import { useUsers } from "../../../../hooks/admin-school/useUsers";
import type { User } from "../../../../types";

interface ComposeMessageModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const initialForm = {
  receiver_id: "",
  subject: "",
  content: "",
};

export default function ComposeMessageModal({
  isOpen,
  onClose,
}: ComposeMessageModalProps) {
  const [form, setForm] = useState(initialForm);
  const sendMessage = useSendMessage();
  const { data: users } = useUsers();
  const overlayRef = useRef<HTMLDivElement>(null);
  const receiverRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (isOpen) {
      setForm(initialForm);
      setTimeout(() => receiverRef.current?.focus(), 100);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.receiver_id) {
      toast.error("Please select a recipient");
      return;
    }
    if (!form.content.trim()) {
      toast.error("Message content is required");
      return;
    }
    try {
      await sendMessage.mutateAsync({
        receiver_id: form.receiver_id,
        subject: form.subject.trim() || undefined,
        content: form.content.trim(),
      });
      toast.success("Message sent successfully");
      onClose();
    } catch {
      toast.error("Failed to send message");
    }
  };

  return (
    <div
      ref={overlayRef}
      onClick={(e) => e.target === overlayRef.current && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4"
    >
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200"
      >
        {/* Header */}
        <div className="flex items-start justify-between p-6 border-b border-gray-100 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <Send className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">New Message</h2>
              <p className="text-sm text-gray-500">
                Compose and send a message
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Recipient */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              To <span className="text-rose-500">*</span>
            </label>
            <select
              ref={receiverRef}
              value={form.receiver_id}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, receiver_id: e.target.value }))
              }
              className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
            >
              <option value="">Select recipient...</option>
              {users?.data?.map((user: User) => (
                <option key={user.id} value={user.id}>
                  {user.name || user.email} ({user.role})
                </option>
              ))}
            </select>
          </div>

          {/* Subject */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Subject
            </label>
            <input
              type="text"
              value={form.subject}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, subject: e.target.value }))
              }
              placeholder="Message subject..."
              className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
            />
          </div>

          {/* Content */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1.5">
              Message <span className="text-rose-500">*</span>
            </label>
            <textarea
              value={form.content}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, content: e.target.value }))
              }
              placeholder="Write your message..."
              rows={6}
              className="w-full px-3.5 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-6 border-t border-gray-100 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={sendMessage.isPending}
            className="px-5 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            {sendMessage.isPending && (
              <Loader2 className="w-4 h-4 animate-spin" />
            )}
            <Send className="w-4 h-4" />
            Send Message
          </button>
        </div>
      </form>
    </div>
  );
}
