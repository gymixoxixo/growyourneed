import {
  Eye,
  Loader2,
  LogIn,
  LogOut,
  Plus,
  Search,
  Trash2,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { motion } from "motion/react";
import { useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  useCollaborationRooms,
  useCreateCollaborationRoom,
  useDeleteCollaborationRoom,
  useJoinCollaborationRoom,
  useLeaveCollaborationRoom,
} from "../../../hooks/admin-school/useCollaboration";
import type { CollaborationRoom } from "../../../types";

export default function Collaboration() {
  const { t } = useTranslation();
  const { data: rooms, isLoading, isError } = useCollaborationRooms();
  const createRoom = useCreateCollaborationRoom();
  const joinRoom = useJoinCollaborationRoom();
  const leaveRoom = useLeaveCollaborationRoom();
  const deleteRoom = useDeleteCollaborationRoom();

  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    max_participants: 20,
  });
  const [detailItem, setDetailItem] = useState<CollaborationRoom | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);

  const filtered = (rooms ?? []).filter(
    (r) =>
      !search ||
      r.name?.toLowerCase().includes(search.toLowerCase()) ||
      r.description?.toLowerCase().includes(search.toLowerCase()),
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createRoom.mutateAsync(form);
      toast.success("Room created");
      setShowCreate(false);
      setForm({ name: "", description: "", max_participants: 20 });
    } catch {
      toast.error("Failed");
    }
  };

  const handleJoin = async (id: string) => {
    try {
      await joinRoom.mutateAsync(id);
      toast.success("Joined room");
    } catch {
      toast.error("Failed to join");
    }
  };
  const handleLeave = async (id: string) => {
    try {
      await leaveRoom.mutateAsync(id);
      toast.success("Left room");
    } catch {
      toast.error("Failed to leave");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteRoom.mutateAsync(deleteTarget);
      toast.success("Deleted");
      setDeleteTarget(null);
    } catch {
      toast.error("Failed");
    }
  };

  const getParticipantCount = (r: CollaborationRoom) => {
    if (!r.participant_ids) return 0;
    try {
      return JSON.parse(r.participant_ids).length;
    } catch {
      return 0;
    }
  };

  if (isLoading)
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  if (isError) return <ErrorState />;

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, type: "spring", bounce: 0.18 }}
      className="flex-1 bg-white rounded-2xl md:rounded-4xl p-4 md:p-6 xl:p-8 shadow-sm flex flex-col min-h-0 overflow-hidden mx-1 sm:mx-2 md:mx-4"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 shrink-0">
        <div>
          <h2 className="text-xl font-bold text-gray-900">
            {t("collaboration.rooms", "Collaboration Rooms")}
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {rooms?.length ?? 0} rooms
          </p>
        </div>
        <button
          onClick={() => setShowCreate(true)}
          className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" /> New Room
        </button>
      </div>

      <div className="relative mb-4 shrink-0">
        <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
        <input
          type="text"
          placeholder="Search rooms..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      <div className="flex-1 min-h-0 overflow-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.length > 0 ? (
            filtered.map((room) => {
              const count = getParticipantCount(room);
              const atCapacity =
                !!room.max_participants && count >= room.max_participants;
              return (
                <div
                  key={room.id}
                  className="border border-gray-100 rounded-2xl p-5 hover:shadow-lg transition-shadow flex flex-col"
                >
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                      <UsersRound className="w-5 h-5" />
                    </div>
                    <div className="flex gap-1">
                      <button
                        onClick={() => setDetailItem(room)}
                        className="p-1.5 hover:bg-gray-100 rounded-lg"
                      >
                        <Eye className="w-4 h-4 text-gray-500" />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(room.id)}
                        className="p-1.5 hover:bg-red-50 rounded-lg"
                      >
                        <Trash2 className="w-4 h-4 text-red-400" />
                      </button>
                    </div>
                  </div>
                  <h3 className="font-semibold text-gray-900 text-sm mb-1">
                    {room.name}
                  </h3>
                  {room.description && (
                    <p className="text-xs text-gray-500 line-clamp-2 mb-3">
                      {room.description}
                    </p>
                  )}
                  <div className="mt-auto pt-3 border-t border-gray-50 flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs text-gray-400">
                      <Users className="w-3.5 h-3.5" /> {count}/
                      {room.max_participants || "∞"}
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleJoin(room.id)}
                        disabled={atCapacity}
                        className="text-xs px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg hover:bg-emerald-100 disabled:opacity-50 flex items-center gap-1"
                      >
                        <LogIn className="w-3 h-3" /> Join
                      </button>
                      <button
                        onClick={() => handleLeave(room.id)}
                        className="text-xs px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200 flex items-center gap-1"
                      >
                        <LogOut className="w-3 h-3" /> Leave
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="col-span-full flex items-center justify-center py-16 text-gray-400 text-sm">
              No rooms found
            </div>
          )}
        </div>
      </div>

      {/* Detail slide-over */}
      {detailItem && (
        <div
          className="fixed inset-0 bg-black/30 z-50 flex justify-end"
          onClick={() => setDetailItem(null)}
        >
          <div
            className="w-full max-w-md bg-white h-full shadow-2xl overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-6 border-b bg-linear-to-r from-indigo-600 to-purple-600 text-white">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-bold">Room Details</h2>
                <button
                  onClick={() => setDetailItem(null)}
                  className="p-2 hover:bg-white/10 rounded-xl"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="text-xl font-bold">{detailItem.name}</div>
            </div>
            <div className="p-6 space-y-5">
              {detailItem.description && (
                <div>
                  <label className="text-gray-400 text-xs uppercase block mb-1">
                    Description
                  </label>
                  <p className="text-sm text-gray-700">
                    {detailItem.description}
                  </p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <label className="text-gray-400 text-xs uppercase block mb-1">
                    Capacity
                  </label>
                  <span className="font-medium">
                    {detailItem.max_participants || "Unlimited"}
                  </span>
                </div>
                <div>
                  <label className="text-gray-400 text-xs uppercase block mb-1">
                    Participants
                  </label>
                  <span className="font-medium">
                    {getParticipantCount(detailItem)}
                  </span>
                </div>
              </div>
              <div className="flex gap-3">
                <button
                  onClick={() => handleJoin(detailItem.id)}
                  className="flex-1 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700 flex items-center justify-center gap-2"
                >
                  <LogIn className="w-4 h-4" /> Join Room
                </button>
                <button
                  onClick={() => handleLeave(detailItem.id)}
                  className="flex-1 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 flex items-center justify-center gap-2"
                >
                  <LogOut className="w-4 h-4" /> Leave Room
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Modal */}
      {showCreate && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreate}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">New Room</h3>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="p-1 hover:bg-gray-100 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Room Name *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, name: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  value={form.description}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, description: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1">
                  Max Participants
                </label>
                <input
                  type="number"
                  min={2}
                  max={200}
                  value={form.max_participants}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      max_participants: parseInt(e.target.value) || 20,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={createRoom.isPending}
                className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2"
              >
                {createRoom.isPending && (
                  <Loader2 className="w-4 h-4 animate-spin" />
                )}{" "}
                Create
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete Room"
        message="This will permanently delete this collaboration room."
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleteRoom.isPending}
      />
    </motion.div>
  );
}
