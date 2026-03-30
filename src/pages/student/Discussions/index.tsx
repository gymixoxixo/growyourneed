import { Edit3, MessageCircle, Plus, Sparkles, X } from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useLocation } from "react-router-dom";
import {
  useCreateDiscussionPost,
  useDeleteDiscussionPost,
  useDiscussionReplies,
  useDiscussions,
  useMyDiscussionPosts,
  useReplyToPost,
} from "../../../hooks/student/useStudentDiscussions";

interface ThreadProps {
  postId: string;
}

function ThreadPanel({ postId }: ThreadProps) {
  const { data: replies = [] } = useDiscussionReplies(postId);
  const replyMut = useReplyToPost();
  const [body, setBody] = useState("");

  const handleReply = async () => {
    if (!body.trim()) return;
    try {
      await replyMut.mutateAsync({ parentId: postId, body: body.trim() });
      setBody("");
      toast.success("Reply posted");
    } catch {
      toast.error("Could not post reply");
    }
  };

  return (
    <div className="mt-3 ps-4 border-s-2 border-indigo-200 bg-linear-to-r from-indigo-50/40 to-transparent rounded-e-xl py-2">
      {replies.map((r) => (
        <div key={r.id} className="py-2 px-2">
          <p className="text-xs font-bold text-indigo-600">{r.author_name}</p>
          <p className="text-sm text-gray-700 mt-0.5">{r.body}</p>
          <p className="text-[11px] text-gray-400 mt-0.5">
            {new Date(r.created_at).toLocaleDateString()}
          </p>
        </div>
      ))}
      <div className="flex gap-2 mt-3">
        <input
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleReply()}
          placeholder="Write a reply…"
          className="flex-1 text-xs rounded-xl border border-gray-200 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-indigo-300"
        />
        <button
          onClick={handleReply}
          disabled={!body.trim() || replyMut.isPending}
          className="px-3 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 cursor-pointer shadow-sm transition-colors"
        >
          Reply
        </button>
      </div>
    </div>
  );
}

// ── Post Card ─────────────────────────────────────────────────────────────────

interface PostCardProps {
  post: {
    id: string;
    title: string;
    body: string;
    author_name: string;
    created_at: string;
    course_id?: string;
  };
  canDelete?: boolean;
  onDelete?: (id: string) => void;
}

function PostCard({ post, canDelete, onDelete }: PostCardProps) {
  const [expanded, setExpanded] = useState(false);
  const initials = post.author_name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
  return (
    <div className="bg-linear-to-br from-white to-gray-50/50 rounded-2xl border border-gray-100 overflow-hidden hover:shadow-md transition-all duration-200">
      <div className="h-0.5 bg-linear-to-r from-indigo-400 via-purple-400 to-pink-400" />
      <div className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex gap-3 flex-1 min-w-0">
            <div className="w-9 h-9 rounded-full bg-linear-to-br from-indigo-400 to-purple-500 flex items-center justify-center shrink-0 shadow-sm">
              <span className="text-[11px] font-bold text-white">
                {initials}
              </span>
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="font-bold text-sm text-gray-900">{post.title}</h3>
              <p className="text-xs text-gray-400 mt-0.5">
                {post.author_name} ·{" "}
                {new Date(post.created_at).toLocaleDateString()}
              </p>
              <p className="text-sm text-gray-600 mt-2 line-clamp-3">
                {post.body}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => setExpanded((v) => !v)}
              className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                expanded
                  ? "bg-indigo-100 text-indigo-700"
                  : "bg-gray-100 text-gray-600 hover:bg-indigo-50 hover:text-indigo-600"
              }`}
            >
              {expanded ? "Hide" : "Replies"}
            </button>
            {canDelete && onDelete && (
              <button
                onClick={() => onDelete(post.id)}
                className="text-red-300 hover:text-red-500"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
        {expanded && <ThreadPanel postId={post.id} />}
      </div>
    </div>
  );
}

// ── New Post Modal ────────────────────────────────────────────────────────────

interface NewPostModalProps {
  onClose: () => void;
}

function NewPostModal({ onClose }: NewPostModalProps) {
  const createPost = useCreateDiscussionPost();
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [courseId, setCourseId] = useState("");

  const handleSubmit = async () => {
    if (!title.trim() || !body.trim()) {
      toast.error("Title and body are required");
      return;
    }
    try {
      await createPost.mutateAsync({
        title: title.trim(),
        body: body.trim(),
        course_id: courseId ?? "",
      });
      toast.success("Post created");
      onClose();
    } catch {
      toast.error("Could not create post");
    }
  };

  return (
    <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold text-gray-800">New Discussion Post</h3>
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
            placeholder="Post title *"
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
          />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Share your thoughts… *"
            rows={4}
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400 resize-none"
          />
          <input
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            placeholder="Course ID (optional)"
            className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-sky-400"
          />
          <div className="flex gap-2 justify-end pt-1">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm text-gray-500 hover:text-gray-700 cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={createPost.isPending}
              className="px-4 py-2 rounded-xl bg-sky-500 text-white text-sm font-medium hover:bg-sky-600 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {createPost.isPending ? "Posting…" : "Post"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── All Discussions View ──────────────────────────────────────────────────────

function AllDiscussionsView() {
  const { data: posts = [], isLoading } = useDiscussions();
  const [showModal, setShowModal] = useState(false);

  if (isLoading) {
    return (
      <div className="flex justify-center py-20">
        <div className="w-8 h-8 border-2 border-sky-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="p-4">
      <div className="flex items-center justify-between mb-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-500 flex items-center justify-center shadow-sm">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="font-bold text-gray-900">All Discussions</h2>
            <p className="text-xs text-gray-400">
              {posts.length} conversations
            </p>
          </div>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold hover:bg-indigo-700 shadow-sm transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Post
        </button>
      </div>
      <div className="flex flex-col gap-3">
        {posts.length === 0 && (
          <div className="flex flex-col items-center py-20 text-gray-400 gap-3 bg-linear-to-br from-indigo-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-indigo-100 flex items-center justify-center">
              <MessageCircle className="w-7 h-7 text-indigo-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              Be the first to start a discussion!
            </p>
            <p className="text-xs text-gray-400">
              Share your thoughts with classmates
            </p>
          </div>
        )}
        {posts.map((p) => (
          <PostCard key={p.id} post={p} />
        ))}
      </div>
      {showModal && <NewPostModal onClose={() => setShowModal(false)} />}
    </div>
  );
}

// ── My Posts View ──────────────────────────────────────────────────────────────

function MyPostsView() {
  const { data: posts = [], isLoading } = useMyDiscussionPosts();
  const deleteMut = useDeleteDiscussionPost();

  const handleDelete = async (id: string) => {
    try {
      await deleteMut.mutateAsync(id);
      toast.success("Post deleted");
    } catch {
      toast.error("Could not delete post");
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
      <div className="flex items-center gap-3 mb-5">
        <div className="w-10 h-10 rounded-xl bg-violet-500 flex items-center justify-center shadow-sm">
          <Edit3 className="w-5 h-5 text-white" />
        </div>
        <div>
          <h2 className="font-bold text-gray-900">My Posts</h2>
          <p className="text-xs text-gray-400">{posts.length} posts</p>
        </div>
      </div>
      <div className="flex flex-col gap-3">
        {posts.length === 0 && (
          <div className="flex flex-col items-center py-20 text-gray-400 gap-3 bg-linear-to-br from-violet-50 to-white rounded-2xl border border-gray-100">
            <div className="w-14 h-14 rounded-2xl bg-violet-100 flex items-center justify-center">
              <Edit3 className="w-7 h-7 text-violet-400" />
            </div>
            <p className="text-sm font-medium text-gray-500">
              You haven't posted yet
            </p>
            <p className="text-xs text-gray-400">
              Start a discussion to engage with peers
            </p>
          </div>
        )}
        {posts.map((p) => (
          <PostCard key={p.id} post={p} canDelete onDelete={handleDelete} />
        ))}
      </div>
    </div>
  );
}

// ── Entry point ───────────────────────────────────────────────────────────────

export default function StudentDiscussions() {
  const location = useLocation();
  const sub = location.pathname.split("/").pop() ?? "all";
  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="h-full"
    >
      {sub === "my-posts" ? <MyPostsView /> : <AllDiscussionsView />}
    </motion.div>
  );
}
