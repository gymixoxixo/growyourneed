import { Briefcase, Plus, Trash2, X } from "lucide-react";
import { useState } from "react";
import { motion } from "motion/react";
import toast from "react-hot-toast";
import { useLocation } from "react-router-dom";
import {
  useAddPortfolioItem,
  useDeletePortfolioItem,
  usePortfolioItems,
} from "../../../hooks/student/useStudentPortfolio";

type PortfolioCategory =
  | "essay"
  | "project"
  | "artwork"
  | "certificate"
  | "other";

const categoryColors: Record<PortfolioCategory, string> = {
  essay: "bg-blue-100 text-blue-700",
  project: "bg-green-100 text-green-700",
  artwork: "bg-purple-100 text-purple-700",
  certificate: "bg-amber-100 text-amber-700",
  other: "bg-gray-100 text-gray-700",
};

interface PortfolioItem {
  id: string;
  title: string;
  description?: string;
  category: PortfolioCategory;
  file_url?: string;
  achievement_date?: string;
  created_at: string;
}

// ── Add Item Modal ────────────────────────────────────────────────────────────

function AddItemModal({ onClose }: { onClose: () => void }) {
  const addItem = useAddPortfolioItem();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<PortfolioCategory>("project");
  const [fileUrl, setFileUrl] = useState("");
  const [date, setDate] = useState("");

  const handleSubmit = async () => {
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }
    try {
      await addItem.mutateAsync({
        title: title.trim(),
        description: description.trim() || undefined,
        category,
        file_url: fileUrl.trim() || undefined,
        achievement_date: date || undefined,
      });
      toast.success("Item added to portfolio");
      onClose();
    } catch {
      toast.error("Could not add item");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-semibold text-gray-800">Add Portfolio Item</h3>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex flex-col gap-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title *"
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Description"
            rows={3}
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 resize-none"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as PortfolioCategory)}
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
          >
            <option value="project">Project</option>
            <option value="essay">Essay</option>
            <option value="artwork">Artwork</option>
            <option value="certificate">Certificate</option>
            <option value="other">Other</option>
          </select>
          <input
            value={fileUrl}
            onChange={(e) => setFileUrl(e.target.value)}
            placeholder="File URL (optional)"
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
          />
          <div>
            <label className="text-xs text-gray-500 mb-1 block">
              Achievement Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
            />
          </div>
          <div className="flex gap-2 justify-end pt-1">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm text-gray-500 hover:text-gray-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={addItem.isPending}
              className="px-4 py-2 rounded-xl bg-sky-500 text-white text-sm font-medium hover:bg-sky-600 disabled:opacity-60 cursor-pointer"
            >
              {addItem.isPending ? "Saving…" : "Add Item"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── My Work View ──────────────────────────────────────────────────────────────

function MyWorkView() {
  const { data: items = [], isLoading } = usePortfolioItems();
  const deleteItem = useDeletePortfolioItem();
  const [showModal, setShowModal] = useState(false);

  const handleDelete = async (id: string) => {
    try {
      await deleteItem.mutateAsync(id);
      toast.success("Item removed");
    } catch {
      toast.error("Could not remove item");
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Briefcase className="w-5 h-5 text-sky-500" />
          <h2 className="font-semibold text-gray-800">My Portfolio</h2>
          <span className="text-xs text-gray-400">({items.length} items)</span>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-sky-500 text-white text-sm font-medium hover:bg-sky-600 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add Item
        </button>
      </div>

      {items.length === 0 && (
        <div className="flex flex-col items-center py-16 text-gray-400 gap-2">
          <Briefcase className="w-10 h-10 text-sky-200" />
          <p className="text-sm">
            Your portfolio is empty — add your first item!
          </p>
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {(items as PortfolioItem[]).map((item) => (
          <div
            key={item.id}
            className="bg-white rounded-2xl border border-gray-100 p-4 hover:shadow-sm transition-shadow"
          >
            <div className="flex items-start justify-between">
              <span
                className={`text-[11px] px-2 py-0.5 rounded-full font-medium ${categoryColors[item.category] ?? categoryColors.other}`}
              >
                {item.category}
              </span>
              <button
                onClick={() => handleDelete(item.id)}
                className="text-gray-300 hover:text-red-500 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            <h3 className="font-semibold text-sm text-gray-800 mt-2">
              {item.title}
            </h3>
            {item.description && (
              <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                {item.description}
              </p>
            )}
            {item.achievement_date && (
              <p className="text-xs text-sky-500 mt-2 font-medium">
                {new Date(item.achievement_date).toLocaleDateString()}
              </p>
            )}
            {item.file_url && (
              <a
                href={item.file_url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-sky-600 hover:underline mt-1 block"
              >
                View file →
              </a>
            )}
          </div>
        ))}
      </div>
      {showModal && <AddItemModal onClose={() => setShowModal(false)} />}
    </div>
  );
}

// ── Add View (direct form without modal) ─────────────────────────────────────

function AddView() {
  const addItem = useAddPortfolioItem();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<PortfolioCategory>("project");
  const [fileUrl, setFileUrl] = useState("");
  const [date, setDate] = useState("");
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async () => {
    if (!title.trim()) {
      toast.error("Title is required");
      return;
    }
    try {
      await addItem.mutateAsync({
        title: title.trim(),
        description: description.trim() || undefined,
        category,
        file_url: fileUrl.trim() || undefined,
        achievement_date: date || undefined,
      });
      setSubmitted(true);
      toast.success("Item added to portfolio");
    } catch {
      toast.error("Could not add item");
    }
  };

  if (submitted) {
    return (
      <div className="p-4 flex flex-col items-center gap-4 py-16">
        <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center">
          <Briefcase className="w-7 h-7 text-green-600" />
        </div>
        <p className="font-semibold text-gray-800">Item added!</p>
        <button
          onClick={() => setSubmitted(false)}
          className="px-4 py-2 rounded-xl bg-sky-500 text-white text-sm font-medium hover:bg-sky-600 cursor-pointer"
        >
          Add Another
        </button>
      </div>
    );
  }

  return (
    <div className="p-4">
      <div className="flex items-center gap-2 mb-5">
        <Plus className="w-5 h-5 text-sky-500" />
        <h2 className="font-semibold text-gray-800">Add Portfolio Item</h2>
      </div>
      <div className="bg-white rounded-2xl border border-gray-100 p-6 max-w-lg flex flex-col gap-4">
        <div>
          <label className="text-xs font-medium text-gray-600 mb-1 block">
            Title *
          </label>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Science Fair Project"
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600 mb-1 block">
            Category
          </label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value as PortfolioCategory)}
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
          >
            <option value="project">Project</option>
            <option value="essay">Essay</option>
            <option value="artwork">Artwork</option>
            <option value="certificate">Certificate</option>
            <option value="other">Other</option>
          </select>
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600 mb-1 block">
            Description
          </label>
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="Describe this work…"
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 resize-none"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600 mb-1 block">
            File / Link URL
          </label>
          <input
            value={fileUrl}
            onChange={(e) => setFileUrl(e.target.value)}
            placeholder="https://…"
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
          />
        </div>
        <div>
          <label className="text-xs font-medium text-gray-600 mb-1 block">
            Achievement Date
          </label>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
          />
        </div>
        <button
          onClick={handleSubmit}
          disabled={addItem.isPending}
          className="w-full py-2.5 rounded-xl bg-sky-500 text-white text-sm font-semibold hover:bg-sky-600 disabled:opacity-60 cursor-pointer transition-colors"
        >
          {addItem.isPending ? "Saving…" : "Add to Portfolio"}
        </button>
      </div>
    </div>
  );
}

// ── Entry point ───────────────────────────────────────────────────────────────

export default function StudentPortfolio() {
  const location = useLocation();
  const sub = location.pathname.split("/").pop() ?? "my-work";
  return (
    <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5, type: "spring", bounce: 0.18 }} className="h-full">
      {sub === "add" ? <AddView /> : <MyWorkView />}
    </motion.div>
  );
}
