import { Send } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useSendTeacherMessage } from "../../../../hooks/teacher/useTeacherMessages";

interface ComposeForm {
  to: string;
  subject: string;
  body: string;
}

const empty: ComposeForm = { to: "", subject: "", body: "" };

export default function Compose() {
  const sendMessage = useSendTeacherMessage();
  const [form, setForm] = useState<ComposeForm>(empty);

  const set = (key: keyof ComposeForm, value: string) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSend = async () => {
    if (!form.to || !form.body) {
      toast.error("Recipient and message are required");
      return;
    }
    try {
      await sendMessage.mutateAsync({
        receiver_id: form.to,
        content: form.body,
        subject: form.subject,
      });
      toast.success("Message sent");
      setForm(empty);
    } catch {
      toast.error("Failed to send message");
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500 flex items-center justify-center shadow-sm">
            <Send className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">
              Compose Message
            </h1>
            <p className="text-xs text-gray-400">Send a new message</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
              To (User ID or email)
            </label>
            <input
              type="text"
              value={form.to}
              onChange={(e) => set("to", e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
              Subject
            </label>
            <input
              type="text"
              value={form.subject}
              onChange={(e) => set("subject", e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-500 mb-1 uppercase tracking-wider">
              Message *
            </label>
            <textarea
              value={form.body}
              onChange={(e) => set("body", e.target.value)}
              rows={8}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
            />
          </div>
          <div className="flex justify-end gap-3">
            <button
              onClick={() => setForm(empty)}
              className="px-4 py-2 border border-gray-200 text-gray-600 rounded-xl text-sm font-medium hover:bg-gray-50 transition-colors cursor-pointer"
            >
              Clear
            </button>
            <button
              onClick={handleSend}
              disabled={sendMessage.isPending}
              className="flex items-center gap-2 px-5 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 disabled:opacity-50 transition-colors cursor-pointer"
            >
              <Send className="w-4 h-4" />
              {sendMessage.isPending ? "Sending…" : "Send"}
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
