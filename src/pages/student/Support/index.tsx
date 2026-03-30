import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Clock,
  Headphones,
  Loader2,
  MessageSquare,
  Send,
  Ticket,
  Trash2,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useLocation, useNavigate } from "react-router-dom";
import {
  useCreateSupportTicket,
  useDeleteSupportTicket,
  useSupportTickets,
} from "../../../hooks/useSupportTickets";

const faqs = [
  {
    question: "How do I view my grades?",
    answer:
      "Navigate to the Grades section in the sidebar. You can see all your grades under 'My Grades' and your full transcript under 'Transcript'.",
  },
  {
    question: "How do I submit an assignment?",
    answer:
      "Go to Assignments → Submit. Select the assignment from the dropdown, add any notes, and upload your file. Click 'Submit Assignment' when done.",
  },
  {
    question: "Where can I find my exam schedule?",
    answer:
      "Go to the Exams section and click 'Schedule'. You will see all upcoming exams with their dates, times, and total marks.",
  },
  {
    question: "How do I message my teacher?",
    answer:
      "Go to Messages → Compose. Enter the teacher's user ID, a subject, and your message, then click 'Send Message'.",
  },
  {
    question: "Where do I see my attendance?",
    answer:
      "The Attendance section shows your attendance summary including present, absent, and late records. You can also see the full history.",
  },
  {
    question: "How do I update my profile?",
    answer:
      "Go to Profile → My Profile. You can update your name, email, and phone number there. Click 'Save Changes' to apply.",
  },
];

function HelpCenter() {
  const [open, setOpen] = useState<number | null>(null);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-lime-500 rounded-xl flex items-center justify-center shadow-sm">
            <Headphones className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">Help Center</h1>
            <p className="text-sm text-gray-500">Frequently asked questions</p>
          </div>
        </div>

        <div className="space-y-2">
          {faqs.map((faq, i) => (
            <div
              key={i}
              className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden"
            >
              <button
                onClick={() => setOpen(open === i ? null : i)}
                className="w-full flex items-center justify-between px-5 py-4 text-left hover:bg-gray-50 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <BookOpen className="w-4 h-4 text-lime-500 shrink-0" />
                  <span className="text-sm font-semibold text-gray-800">
                    {faq.question}
                  </span>
                </div>
                {open === i ? (
                  <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
                )}
              </button>
              {open === i && (
                <div className="px-5 pb-4 border-t border-gray-50">
                  <p className="text-sm text-gray-600 leading-relaxed pt-3">
                    {faq.answer}
                  </p>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </motion.div>
  );
}

function SubmitTicket() {
  const [form, setForm] = useState({
    subject: "",
    category: "general",
    message: "",
  });
  const { data: ticketData, isLoading: ticketsLoading } = useSupportTickets();
  const createTicket = useCreateSupportTicket();
  const deleteTicket = useDeleteSupportTicket();

  const tickets = ticketData?.data ?? [];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.subject.trim() || !form.message.trim()) {
      toast.error("Subject and message are required");
      return;
    }
    createTicket.mutate(
      {
        subject: form.subject.trim(),
        category: form.category,
        message: form.message.trim(),
      },
      {
        onSuccess: () => {
          setForm({ subject: "", category: "general", message: "" });
          toast.success("Ticket submitted! We'll get back to you soon.");
        },
        onError: () => toast.error("Failed to submit ticket"),
      },
    );
  };

  const handleDelete = (id: string) => {
    deleteTicket.mutate(id, {
      onSuccess: () => toast.success("Ticket deleted"),
      onError: () => toast.error("Failed to delete ticket"),
    });
  };

  const statusColor: Record<string, string> = {
    open: "bg-blue-50 text-blue-700",
    "in-progress": "bg-amber-50 text-amber-700",
    resolved: "bg-green-50 text-green-700",
    closed: "bg-gray-50 text-gray-600",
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
            <div className="w-10 h-10 rounded-xl bg-lime-500 flex items-center justify-center shadow-sm">
              <MessageSquare className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                Submit a Ticket
              </h1>
              <p className="text-sm text-gray-500">
                We'll respond within 24 hours
              </p>
            </div>
          </div>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Subject
              </label>
              <input
                type="text"
                value={form.subject}
                onChange={(e) =>
                  setForm((f) => ({ ...f, subject: e.target.value }))
                }
                placeholder="Brief description of your issue…"
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-lime-500/20 focus:border-lime-400"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Category
              </label>
              <select
                value={form.category}
                onChange={(e) =>
                  setForm((f) => ({ ...f, category: e.target.value }))
                }
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-lime-500/20 focus:border-lime-400"
              >
                <option value="general">General</option>
                <option value="grades">Grades & Assessment</option>
                <option value="attendance">Attendance</option>
                <option value="technical">Technical Issue</option>
                <option value="assignments">Assignments</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Message
              </label>
              <textarea
                rows={5}
                value={form.message}
                onChange={(e) =>
                  setForm((f) => ({ ...f, message: e.target.value }))
                }
                placeholder="Describe your issue in detail…"
                className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-lime-500/20 focus:border-lime-400 resize-none"
              />
            </div>
            <button
              type="submit"
              disabled={createTicket.isPending}
              className="w-full py-2.5 bg-lime-500 text-white text-sm rounded-xl font-semibold hover:bg-lime-600 transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {createTicket.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              {createTicket.isPending ? "Submitting\u2026" : "Submit Ticket"}
            </button>
          </form>
        </div>

        {/* Ticket History */}
        {ticketsLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-5 h-5 animate-spin text-lime-500" />
          </div>
        ) : tickets.length > 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 mt-5">
            <div className="flex items-center gap-3 mb-4">
              <Ticket className="w-5 h-5 text-lime-500" />
              <h2 className="font-bold text-gray-900">
                Your Tickets ({tickets.length})
              </h2>
            </div>
            <div className="space-y-3">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className="flex items-start justify-between p-3.5 border border-gray-100 rounded-xl hover:bg-gray-50 group"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-gray-800 truncate">
                        {t.subject}
                      </p>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full capitalize ${statusColor[t.status] ?? "bg-gray-50 text-gray-600"}`}
                      >
                        {t.status}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 mt-0.5 line-clamp-1">
                      {t.message}
                    </p>
                    <div className="flex items-center gap-2 mt-1 text-[11px] text-gray-400">
                      <Clock className="w-3 h-3" />
                      {new Date(t.created_at).toLocaleString()}
                      <span className="px-1.5 py-0.5 bg-gray-50 rounded text-gray-500 capitalize">
                        {t.category}
                      </span>
                    </div>
                  </div>
                  <button
                    onClick={() => handleDelete(t.id)}
                    className="p-1.5 opacity-0 group-hover:opacity-100 hover:bg-red-50 rounded-lg text-gray-400 hover:text-red-600 transition-all cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </motion.div>
  );
}

const componentMap: Record<string, React.ComponentType> = {
  "help-center": HelpCenter,
  "submit-ticket": SubmitTicket,
};

export default function StudentSupport() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/s/support/help-center", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
