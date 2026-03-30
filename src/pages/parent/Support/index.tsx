import {
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Loader2,
  MessageSquare,
  Send,
  Ticket,
  Trash2,
} from "lucide-react";
import { motion } from "motion/react";
import React, { ComponentType, useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useLocation, useNavigate } from "react-router-dom";
import {
  useCreateSupportTicket,
  useDeleteSupportTicket,
  useSupportTickets,
} from "../../../hooks/useSupportTickets";

const faqs: { question: string; answer: string }[] = [
  {
    question: "How do I view my child's grades?",
    answer:
      "Navigate to the Grades section from the sidebar. You'll see all grade records grouped by child, along with a Report Card view showing semester averages.",
  },
  {
    question: "How do I pay outstanding fees?",
    answer:
      "Go to the Fees section and click Outstanding. Each invoice shows the amount, due date, and status. Contact the school finance office to process payments.",
  },
  {
    question: "How can I message a teacher?",
    answer:
      "Use the Messages section and click Compose. You'll need the teacher's user ID â€” contact the school office to obtain it.",
  },
  {
    question: "How do I track my child's attendance?",
    answer:
      "The Attendance section shows a full summary and history. You can see daily records for all your children with present, absent, and late statuses.",
  },
  {
    question: "Where can I find exam schedules?",
    answer:
      "The Exams section has a Schedule tab showing upcoming and past exams, and a Results tab with your children's grades for completed exams.",
  },
  {
    question: "How do I update my contact information?",
    answer:
      "Go to Profile → My Profile and update your name, email, or phone number, then click Save Changes.",
  },
];

function HelpCenter() {
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="bg-linear-to-br from-emerald-600 to-teal-800 rounded-2xl p-5 text-white relative overflow-hidden">
          <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-10 pointer-events-none">
            <HelpCircle className="w-36 h-36 absolute -inset-e-4 -top-4" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <HelpCircle className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">Help Center</h1>
              <p className="text-emerald-200 text-xs">
                {faqs.length} frequently asked questions
              </p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm divide-y divide-gray-50">
          {faqs.map((faq, i) => (
            <div key={i}>
              <button
                type="button"
                onClick={() => setOpenIndex(openIndex === i ? null : i)}
                className="w-full flex items-center justify-between gap-4 px-5 py-4 text-start hover:bg-gray-50 transition-colors"
              >
                <span className="text-sm font-semibold text-gray-800">
                  {faq.question}
                </span>
                {openIndex === i ? (
                  <ChevronUp className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-gray-400 flex-shrink-0" />
                )}
              </button>
              {openIndex === i && (
                <div className="px-5 pb-4 text-sm text-gray-600 leading-relaxed">
                  {faq.answer}
                </div>
              )}
            </div>
          ))}
        </div>

        <p className="text-xs text-center text-gray-400">
          Still need help? Use the Submit Ticket form to contact support.
        </p>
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
  const deleteMutation = useDeleteSupportTicket();

  const tickets = ticketData?.data ?? [];

  const categories = [
    { value: "general", label: "General Inquiry" },
    { value: "fees", label: "Fees & Payments" },
    { value: "grades", label: "Grades & Exams" },
    { value: "attendance", label: "Attendance" },
    { value: "technical", label: "Technical Issue" },
  ];

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.subject || !form.message) {
      toast.error("Subject and message are required.");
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
  }

  const handleDelete = (id: string) => {
    deleteMutation.mutate(id, {
      onSuccess: () => toast.success("Ticket deleted"),
      onError: () => toast.error("Failed to delete ticket"),
    });
  };

  const statusColor: Record<string, string> = {
    open: "bg-blue-50 text-blue-700",
    "in-progress": "bg-amber-50 text-amber-700",
    resolved: "bg-green-50 text-green-700",
    closed: "bg-gray-100 text-gray-600",
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-2xl mx-auto space-y-5">
        <div className="bg-linear-to-br from-emerald-600 to-teal-800 rounded-2xl p-5 text-white relative overflow-hidden">
          <div className="absolute inset-e-0 top-0 bottom-0 w-32 opacity-10 pointer-events-none">
            <MessageSquare className="w-36 h-36 absolute -inset-e-4 -top-4" />
          </div>
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center">
              <MessageSquare className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-black">Submit a Ticket</h1>
              <p className="text-emerald-200 text-xs">
                We'll get back to you as soon as possible
              </p>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Category
            </label>
            <select
              value={form.category}
              onChange={(e) =>
                setForm((f) => ({ ...f, category: e.target.value }))
              }
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent bg-white"
            >
              {categories.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Subject
            </label>
            <input
              type="text"
              value={form.subject}
              onChange={(e) =>
                setForm((f) => ({ ...f, subject: e.target.value }))
              }
              placeholder="Brief description of your issue"
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Message
            </label>
            <textarea
              rows={5}
              value={form.message}
              onChange={(e) =>
                setForm((f) => ({ ...f, message: e.target.value }))
              }
              placeholder="Describe your issue in detail…"
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 focus:border-transparent resize-none"
            />
          </div>
          <button
            type="submit"
            disabled={createTicket.isPending}
            className="flex items-center gap-2 bg-emerald-500 hover:bg-emerald-600 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
          >
            {createTicket.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Send className="w-4 h-4" />
            )}
            {createTicket.isPending ? "Submitting…" : "Submit Ticket"}
          </button>
        </form>

        {ticketsLoading ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-emerald-500" />
          </div>
        ) : tickets.length > 0 ? (
          <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
            <h3 className="text-sm font-bold text-gray-800 flex items-center gap-2">
              <Ticket className="w-4 h-4 text-emerald-500" />
              Your Tickets ({tickets.length})
            </h3>
            {tickets.map(
              (t: {
                id: string;
                subject: string;
                category: string;
                created_at: string;
                status: string;
              }) => (
                <div
                  key={t.id}
                  className="flex items-start justify-between gap-3 border border-gray-100 rounded-xl p-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-gray-800 truncate">
                      {t.subject}
                    </p>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {t.category} &middot;{" "}
                      {new Date(t.created_at).toLocaleDateString()}
                    </p>
                    <span
                      className={`inline-block mt-1 text-[11px] font-semibold rounded-full px-2 py-0.5 ${statusColor[t.status] ?? "bg-gray-100 text-gray-600"}`}
                    >
                      {t.status}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDelete(t.id)}
                    className="text-gray-400 hover:text-red-500 transition-colors mt-1 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ),
            )}
          </div>
        ) : null}
      </div>
    </motion.div>
  );
}

const componentMap: Record<string, ComponentType> = {
  "help-center": HelpCenter,
  "submit-ticket": SubmitTicket,
};

export default function ParentSupport() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const ActiveComponent = componentMap[slug];

  useEffect(() => {
    if (!componentMap[slug]) {
      navigate("/p/support/help-center", { replace: true });
    }
  }, [slug, navigate]);

  if (!ActiveComponent) return null;
  return <ActiveComponent />;
}
