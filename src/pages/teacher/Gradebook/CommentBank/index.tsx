import {
  Copy,
  Edit3,
  Loader2,
  MessageSquare,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import {
  useSaveUserPreferences,
  useUserPreferences,
} from "../../../../hooks/useUserPreferences";

interface Comment {
  id: string;
  text: string;
  category: string;
}

interface CommentBankData {
  comments: Comment[];
}

const defaultComments: Comment[] = [
  {
    id: "default_1",
    text: "Excellent work! Shows deep understanding of the material.",
    category: "positive",
  },
  {
    id: "default_2",
    text: "Good effort. Keep practicing to improve accuracy.",
    category: "neutral",
  },
  {
    id: "default_3",
    text: "Needs to review the core concepts and resubmit.",
    category: "improvement",
  },
  {
    id: "default_4",
    text: "Outstanding creativity and critical thinking demonstrated.",
    category: "positive",
  },
  {
    id: "default_5",
    text: "Please see me during office hours to discuss this assignment.",
    category: "concern",
  },
];

const categoryConfig: Record<
  string,
  { badge: string; gradient: string; accent: string }
> = {
  positive: {
    badge: "bg-emerald-100 text-emerald-700",
    gradient: "from-emerald-50",
    accent: "bg-emerald-500",
  },
  neutral: {
    badge: "bg-sky-100 text-sky-700",
    gradient: "from-sky-50",
    accent: "bg-sky-500",
  },
  improvement: {
    badge: "bg-amber-100 text-amber-700",
    gradient: "from-amber-50",
    accent: "bg-amber-500",
  },
  concern: {
    badge: "bg-red-100 text-red-700",
    gradient: "from-red-50",
    accent: "bg-red-500",
  },
};

export default function CommentBank() {
  const { data: savedData, isLoading: loadingPrefs } =
    useUserPreferences<CommentBankData>("teacher_comment_bank");
  const saveMutation = useSaveUserPreferences("teacher_comment_bank");

  const [comments, setComments] = useState<Comment[]>(defaultComments);
  const [newText, setNewText] = useState("");
  const [newCategory, setNewCategory] = useState("positive");
  const [filter, setFilter] = useState("all");
  const [editId, setEditId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");
  const [editCategory, setEditCategory] = useState("");

  useEffect(() => {
    if (savedData?.comments) {
      setComments(savedData.comments);
    }
  }, [savedData]);

  const persistComments = (updated: Comment[]) => {
    setComments(updated);
    saveMutation.mutate(
      { comments: updated },
      {
        onError: () => toast.error("Failed to save comments"),
      },
    );
  };

  const filtered =
    filter === "all" ? comments : comments.filter((c) => c.category === filter);

  const addComment = () => {
    if (!newText.trim()) {
      toast.error("Comment text required");
      return;
    }
    const id = Date.now().toString();
    const updated = [
      ...comments,
      { id, text: newText.trim(), category: newCategory },
    ];
    persistComments(updated);
    setNewText("");
    toast.success("Comment added");
  };

  const deleteComment = (id: string) => {
    const updated = comments.filter((c) => c.id !== id);
    persistComments(updated);
    toast.success("Comment deleted");
  };

  const startEdit = (comment: Comment) => {
    setEditId(comment.id);
    setEditText(comment.text);
    setEditCategory(comment.category);
  };

  const saveEdit = () => {
    if (!editText.trim()) {
      toast.error("Comment text required");
      return;
    }
    const updated = comments.map((c) =>
      c.id === editId
        ? { ...c, text: editText.trim(), category: editCategory }
        : c,
    );
    persistComments(updated);
    setEditId(null);
    toast.success("Comment updated");
  };

  const copyComment = (text: string) => {
    navigator.clipboard
      .writeText(text)
      .then(() => toast.success("Copied!"))
      .catch(() => toast.error("Copy failed"));
  };

  if (loadingPrefs) {
    return (
      <div className="flex items-center justify-center h-64">
        <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto"
    >
      <div className="max-w-3xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-purple-500 flex items-center justify-center shadow-sm">
            <MessageSquare className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-lg font-black text-gray-900">Comment Bank</h1>
            <p className="text-xs text-gray-400">
              {comments.length} saved comments
            </p>
          </div>
        </div>

        {/* Add new comment */}
        <div className="bg-linear-to-br from-purple-50/50 to-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
          <h2 className="text-sm font-semibold text-gray-700">
            Add New Comment
          </h2>
          <textarea
            value={newText}
            onChange={(e) => setNewText(e.target.value)}
            placeholder="Enter comment text…"
            rows={3}
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 resize-none"
          />
          <div className="flex gap-3 items-center">
            <select
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="positive">Positive</option>
              <option value="neutral">Neutral</option>
              <option value="improvement">Improvement</option>
              <option value="concern">Concern</option>
            </select>
            <button
              onClick={addComment}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold hover:bg-indigo-700 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </div>
        </div>

        {/* Filter tabs */}
        <div className="flex gap-2 flex-wrap">
          {["all", "positive", "neutral", "improvement", "concern"].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-colors cursor-pointer ${filter === f ? "bg-indigo-600 text-white" : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"}`}
            >
              {f}
            </button>
          ))}
        </div>

        {/* Comment list */}
        <div className="space-y-3">
          {filtered.length === 0 && (
            <div className="flex flex-col items-center py-16 gap-3 bg-linear-to-br from-purple-50 to-white rounded-2xl border border-gray-100">
              <div className="w-14 h-14 rounded-2xl bg-purple-100 flex items-center justify-center">
                <MessageSquare className="w-7 h-7 text-purple-400" />
              </div>
              <p className="text-sm font-medium text-gray-500">
                No comments in this category
              </p>
            </div>
          )}
          {filtered.map((comment) => {
            const cfg = categoryConfig[comment.category] ?? {
              badge: "bg-gray-100 text-gray-600",
              gradient: "from-gray-50",
              accent: "bg-gray-400",
            };
            const isEditing = editId === comment.id;
            return (
              <div
                key={comment.id}
                className={`bg-linear-to-br ${cfg.gradient} to-white rounded-2xl border border-gray-100 overflow-hidden hover:shadow-md transition-all duration-200`}
              >
                <div className={`h-1 ${cfg.accent}`} />
                <div className="p-4 flex items-start justify-between gap-3">
                  <div className="flex-1">
                    <span
                      className={`inline-block px-2.5 py-0.5 rounded-lg text-xs font-bold mb-2 capitalize ${cfg.badge}`}
                    >
                      {comment.category}
                    </span>
                    {isEditing ? (
                      <div className="space-y-2 mt-1">
                        <textarea
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          rows={2}
                          className="w-full border border-indigo-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-300 resize-none"
                        />
                        <div className="flex items-center gap-2">
                          <select
                            value={editCategory}
                            onChange={(e) => setEditCategory(e.target.value)}
                            className="border border-gray-200 rounded-xl px-2 py-1 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-300"
                          >
                            <option value="positive">Positive</option>
                            <option value="neutral">Neutral</option>
                            <option value="improvement">Improvement</option>
                            <option value="concern">Concern</option>
                          </select>
                          <button
                            onClick={saveEdit}
                            className="px-3 py-1 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            onClick={() => setEditId(null)}
                            className="p-1 hover:bg-gray-100 rounded-lg text-gray-400 hover:text-gray-600 cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-gray-700">{comment.text}</p>
                    )}
                  </div>
                  {!isEditing && (
                    <div className="flex gap-1 shrink-0">
                      <button
                        onClick={() => copyComment(comment.text)}
                        className="p-1.5 hover:bg-white rounded-lg text-gray-400 hover:text-indigo-600 transition-colors cursor-pointer"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => startEdit(comment)}
                        className="p-1.5 hover:bg-white rounded-lg text-gray-400 hover:text-amber-600 transition-colors cursor-pointer"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => deleteComment(comment.id)}
                        className="p-1.5 hover:bg-red-50 rounded-lg text-gray-400 hover:text-red-600 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </motion.div>
  );
}
