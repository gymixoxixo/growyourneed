import { ChevronDown, ChevronUp, HelpCircle, Search } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";

interface FAQ {
  q: string;
  a: string;
  category: string;
}

const faqs: FAQ[] = [
  {
    category: "Grades",
    q: "How do I enter grades for my students?",
    a: "Navigate to Gradebook → Grade Entry. Select the class and course, then enter scores in the score field for each student. Click Save to confirm.",
  },
  {
    category: "Grades",
    q: "Can I bulk upload grade data?",
    a: "Currently grades must be entered manually per student. Export templates are being developed for a future release.",
  },
  {
    category: "Attendance",
    q: "How do I take attendance?",
    a: "Go to Attendance → Take Attendance. Select the class and date, then mark each student as Present, Absent, or Late.",
  },
  {
    category: "Attendance",
    q: "Can I edit past attendance records?",
    a: "Yes. Go to Attendance → History, find the record and click the edit icon. Changes are logged in the audit trail.",
  },
  {
    category: "Assignments",
    q: "How do I create a new assignment?",
    a: "Go to Assignments → Create New. Fill in the title, description, select a class, set the due date and max score, then click Create.",
  },
  {
    category: "Messages",
    q: "How do I send a message to a parent?",
    a: "Go to Messages → Compose. Enter the recipient's email or select a student name. Write your message and click Send.",
  },
  {
    category: "General",
    q: "How do I update my profile information?",
    a: "Navigate to Profile → My Profile and click 'Edit Profile'. You can update your display name. Contact admin to change email.",
  },
  {
    category: "General",
    q: "How do I use the AI Assistant?",
    a: "Go to Concierge AI → AI Assistant. Type your question or request in the chat box and press Enter. The AI can help with lesson plans, feedback, and more.",
  },
];

const categories = ["All", ...Array.from(new Set(faqs.map((f) => f.category)))];

export default function HelpCenter() {
  const [search, setSearch] = useState("");
  const [activeCategory, setActiveCategory] = useState("All");
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  const filtered = faqs.filter((f) => {
    const matchCat = activeCategory === "All" || f.category === activeCategory;
    const matchSearch =
      !search ||
      f.q.toLowerCase().includes(search.toLowerCase()) ||
      f.a.toLowerCase().includes(search.toLowerCase());
    return matchCat && matchSearch;
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-2xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
            <HelpCircle className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">Help Center</h1>
            <p className="text-xs text-gray-400">Frequently asked questions</p>
          </div>
        </div>

        <div className="relative">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search questions…"
            className="w-full ps-9 pe-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 bg-white"
          />
        </div>

        <div className="flex gap-2 flex-wrap">
          {categories.map((c) => (
            <button
              key={c}
              onClick={() => setActiveCategory(c)}
              className={`px-3 py-1.5 rounded-xl text-xs font-medium cursor-pointer transition-colors ${activeCategory === c ? "bg-indigo-600 text-white" : "bg-gray-100 text-gray-600 hover:bg-gray-200"}`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="space-y-2">
          {filtered.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-100 p-8 text-center text-gray-400 text-sm">
              No results found
            </div>
          ) : (
            filtered.map((faq, i) => (
              <div
                key={i}
                className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden"
              >
                <button
                  onClick={() => setOpenIndex(openIndex === i ? null : i)}
                  className="w-full flex items-center justify-between px-5 py-4 text-left cursor-pointer hover:bg-gray-50 transition-colors"
                >
                  <div>
                    <span className="text-xs text-indigo-500 font-medium mr-2">
                      {faq.category}
                    </span>
                    <span className="text-sm font-semibold text-gray-800">
                      {faq.q}
                    </span>
                  </div>
                  {openIndex === i ? (
                    <ChevronUp className="w-4 h-4 text-gray-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-gray-400 shrink-0" />
                  )}
                </button>
                {openIndex === i && (
                  <div className="px-5 pb-4 text-sm text-gray-700 leading-relaxed border-t border-gray-50">
                    {faq.a}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </motion.div>
  );
}
