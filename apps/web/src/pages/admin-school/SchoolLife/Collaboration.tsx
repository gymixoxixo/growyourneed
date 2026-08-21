import { isAxiosError } from "axios";
import {
  Edit2,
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
import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
import {
  type AdminCollaborationStatus,
  adminCollaborationStatuses,
  parseAdminCollaborationParticipantIds,
} from "../../../../shared/admin-collaboration";
import { adminUsersMaxLimit } from "../../../../shared/admin-users";
import ConfirmModal from "../../../components/ConfirmModal";
import ErrorState from "../../../components/ErrorState";
import {
  type CollaborationRoom,
  useCollaborationRooms,
  useCreateCollaborationRoom,
  useDeleteCollaborationRoom,
  useJoinCollaborationRoom,
  useLeaveCollaborationRoom,
  useUpdateCollaborationRoom,
} from "../../../hooks/admin-school/useCollaboration";
import { useUsers } from "../../../hooks/admin-school/useUsers";
import type { User } from "../../../types";

type RoomFormState = {
  name: string;
  description: string;
  max_participants: number;
  participant_ids: string[];
};

const emptyRoomForm: RoomFormState = {
  name: "",
  description: "",
  max_participants: 20,
  participant_ids: [],
};

interface ApiErrorResponse {
  message?: string;
}

function getApiErrorMessage(error: unknown, fallback: string): string {
  if (isAxiosError<ApiErrorResponse>(error)) {
    return error.response?.data?.message ?? fallback;
  }
  return error instanceof Error && error.message ? error.message : fallback;
}

function isCollaborationStatus(value: string): value is AdminCollaborationStatus {
  return adminCollaborationStatuses.some((status) => status === value);
}

function buildRoomPayload(form: RoomFormState) {
  return {
    name: form.name.trim(),
    description: form.description.trim(),
    max_participants: form.max_participants,
    participant_ids: form.participant_ids,
  };
}

function userDisplayName(user: User) {
  return user.name?.trim() || user.email;
}

function participantIdsForRoom(room: CollaborationRoom) {
  return parseAdminCollaborationParticipantIds(room.participant_ids) ?? [];
}

export default function Collaboration() {
  const { t } = useTranslation();
  const [statusFilter, setStatusFilter] = useState<AdminCollaborationStatus | "all">("all");
  const {
    data: rooms,
    isLoading,
    isFetching,
    isError,
    refetch,
  } = useCollaborationRooms(statusFilter !== "all" ? { status: statusFilter } : undefined);
  const {
    data: userResponse,
    isLoading: isUsersLoading,
    isError: isUsersError,
    refetch: refetchUsers,
  } = useUsers({
    limit: adminUsersMaxLimit,
    sortBy: "name",
    sortDir: "asc",
  });
  const createRoom = useCreateCollaborationRoom();
  const updateRoom = useUpdateCollaborationRoom();
  const joinRoom = useJoinCollaborationRoom();
  const leaveRoom = useLeaveCollaborationRoom();
  const deleteRoom = useDeleteCollaborationRoom();

  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingRoom, setEditingRoom] = useState<CollaborationRoom | null>(null);
  const [form, setForm] = useState<RoomFormState>(emptyRoomForm);
  const [detailItem, setDetailItem] = useState<CollaborationRoom | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const userOptions = userResponse?.data ?? [];
  const userNameById = new Map(userOptions.map((user) => [user.id, userDisplayName(user)]));

  useEffect(() => {
    if (!showForm) return;
    setForm(
      editingRoom
        ? {
            name: editingRoom.name,
            description: editingRoom.description ?? "",
            max_participants: editingRoom.max_participants,
            participant_ids: participantIdsForRoom(editingRoom),
          }
        : emptyRoomForm,
    );
  }, [editingRoom, showForm]);

  const filtered = (rooms ?? []).filter((room) => {
    const query = search.trim().toLowerCase();
    if (!query) return true;
    return (
      room.name.toLowerCase().includes(query) ||
      (room.description ?? "").toLowerCase().includes(query)
    );
  });

  const statusLabel = (status: AdminCollaborationStatus) => {
    return t(`common.${status}`, {
      defaultValue: status.replace("-", " "),
    });
  };

  const statusClasses: Record<AdminCollaborationStatus, string> = {
    active: "border-emerald-100 bg-emerald-50 text-emerald-700",
    archived: "border-slate-100 bg-slate-50 text-slate-600",
    closed: "border-red-100 bg-red-50 text-red-700",
  };

  const isSaving = createRoom.isPending || updateRoom.isPending;

  const closeForm = () => {
    if (isSaving) return;
    setShowForm(false);
    setEditingRoom(null);
    setForm(emptyRoomForm);
  };

  const openCreateForm = () => {
    setEditingRoom(null);
    setShowForm(true);
  };

  const openEditForm = (room: CollaborationRoom) => {
    setEditingRoom(room);
    setShowForm(true);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const payload = buildRoomPayload(form);

    if (payload.name.length < 2) {
      toast.error(
        t("collaboration.room_name_required", {
          defaultValue: "Room name must be at least 2 characters.",
        }),
      );
      return;
    }

    if (payload.max_participants < 2 || payload.max_participants > 100) {
      toast.error(
        t("collaboration.room_capacity_invalid", {
          defaultValue: "Max participants must be between 2 and 100.",
        }),
      );
      return;
    }

    if (payload.participant_ids.length > payload.max_participants) {
      toast.error(
        t("collaboration.room_participants_exceed_capacity", {
          defaultValue: "Selected participants exceed room capacity.",
        }),
      );
      return;
    }

    try {
      if (editingRoom) {
        await updateRoom.mutateAsync({ id: editingRoom.id, ...payload });
        toast.success(
          t("collaboration.room_updated", {
            defaultValue: "Room updated",
          }),
        );
      } else {
        await createRoom.mutateAsync(payload);
        toast.success(
          t("collaboration.room_created", {
            defaultValue: "Room created",
          }),
        );
      }
      closeForm();
    } catch (err) {
      toast.error(
        getApiErrorMessage(
          err,
          t("collaboration.room_save_failed", {
            defaultValue: "Failed to save room",
          }),
        ),
      );
    }
  };

  const handleJoin = async (id: string) => {
    try {
      await joinRoom.mutateAsync(id);
      toast.success(t("collaboration.room_joined", { defaultValue: "Joined room" }));
    } catch (err) {
      toast.error(
        getApiErrorMessage(
          err,
          t("collaboration.room_join_failed", {
            defaultValue: "Failed to join room",
          }),
        ),
      );
    }
  };

  const handleLeave = async (id: string) => {
    try {
      await leaveRoom.mutateAsync(id);
      toast.success(t("collaboration.room_left", { defaultValue: "Left room" }));
    } catch (err) {
      toast.error(
        getApiErrorMessage(
          err,
          t("collaboration.room_leave_failed", {
            defaultValue: "Failed to leave room",
          }),
        ),
      );
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteRoom.mutateAsync(deleteTarget);
      toast.success(t("collaboration.room_deleted", { defaultValue: "Room deleted" }));
      setDeleteTarget(null);
    } catch (err) {
      toast.error(
        getApiErrorMessage(
          err,
          t("collaboration.room_delete_failed", {
            defaultValue: "Failed to delete room",
          }),
        ),
      );
    }
  };

  const reportUnexpectedActionError = (err: unknown) => {
    toast.error(
      getApiErrorMessage(
        err,
        t("common.unexpected_error", {
          defaultValue: "Unexpected error",
        }),
      ),
    );
  };

  const runAction = (action: Promise<void>) => {
    action.catch(reportUnexpectedActionError);
  };

  const retryLoad = () => {
    Promise.all([refetch(), refetchUsers()]).catch(reportUnexpectedActionError);
  };

  if (isLoading || isUsersLoading) {
    return (
      <div className="flex-1 flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-indigo-500 animate-spin" />
      </div>
    );
  }

  if (isError || isUsersError) {
    return (
      <ErrorState
        message={t("collaboration.rooms_load_failed", {
          defaultValue: "Failed to load collaboration rooms.",
        })}
        onRetry={retryLoad}
      />
    );
  }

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
            {t("collaboration.room_count", {
              count: rooms?.length ?? 0,
              defaultValue: "{{count}} rooms",
            })}
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateForm}
          className="bg-indigo-600 text-white px-4 py-2.5 rounded-xl text-sm font-medium hover:bg-indigo-700 flex items-center gap-2 cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          {t("collaboration.new_room", { defaultValue: "New Room" })}
        </button>
      </div>

      <div className="mb-4 flex flex-col gap-3 shrink-0 sm:flex-row">
        <div className="relative flex-1">
          <Search className="absolute inset-s-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
          <input
            type="text"
            aria-label={t("collaboration.search_rooms", {
              defaultValue: "Search rooms...",
            })}
            placeholder={t("collaboration.search_rooms", {
              defaultValue: "Search rooms...",
            })}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="w-full ps-10 pe-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <select
          aria-label={t("common.status", { defaultValue: "Status" })}
          value={statusFilter}
          onChange={(event) => {
            const value = event.target.value;
            setStatusFilter(isCollaborationStatus(value) ? value : "all");
          }}
          className="px-4 py-2.5 bg-gray-50 border border-gray-200 rounded-xl text-sm cursor-pointer"
        >
          <option value="all">{t("common.all_statuses", { defaultValue: "All Statuses" })}</option>
          {adminCollaborationStatuses.map((status) => (
            <option key={status} value={status}>
              {statusLabel(status)}
            </option>
          ))}
        </select>
        {isFetching && !isLoading && (
          <Loader2 className="w-5 h-5 text-indigo-500 animate-spin shrink-0 sm:mt-2" />
        )}
      </div>

      <div className="flex-1 min-h-0 overflow-auto">
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.length > 0 ? (
            filtered.map((room) => {
              const atCapacity = room.participant_count >= room.max_participants;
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
                        type="button"
                        onClick={() => setDetailItem(room)}
                        className="p-1.5 hover:bg-gray-100 rounded-lg"
                        title={t("common.view", { defaultValue: "View" })}
                      >
                        <Eye className="w-4 h-4 text-gray-500" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditForm(room)}
                        className="p-1.5 hover:bg-gray-100 rounded-lg"
                        title={t("common.edit", { defaultValue: "Edit" })}
                      >
                        <Edit2 className="w-4 h-4 text-gray-500" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(room.id)}
                        className="p-1.5 hover:bg-red-50 rounded-lg"
                        title={t("common.delete", { defaultValue: "Delete" })}
                      >
                        <Trash2 className="w-4 h-4 text-red-400" />
                      </button>
                    </div>
                  </div>
                  <h3 className="font-semibold text-gray-900 text-sm mb-1">{room.name}</h3>
                  <div className="mb-2">
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[11px] font-medium capitalize ${statusClasses[room.status]}`}
                    >
                      {statusLabel(room.status)}
                    </span>
                  </div>
                  {room.description && (
                    <p className="text-xs text-gray-500 line-clamp-2 mb-3">{room.description}</p>
                  )}
                  <div className="mt-auto pt-3 border-t border-gray-50 flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs text-gray-400">
                      <Users className="w-3.5 h-3.5" />
                      {room.participant_count}/{room.max_participants}
                    </div>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          runAction(handleJoin(room.id));
                        }}
                        disabled={atCapacity || joinRoom.isPending || leaveRoom.isPending}
                        className="text-xs px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg hover:bg-emerald-100 disabled:opacity-50 flex items-center gap-1"
                      >
                        <LogIn className="w-3 h-3" />
                        {t("collaboration.join", { defaultValue: "Join" })}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          runAction(handleLeave(room.id));
                        }}
                        disabled={joinRoom.isPending || leaveRoom.isPending}
                        className="text-xs px-3 py-1.5 bg-gray-100 text-gray-600 rounded-lg hover:bg-gray-200 disabled:opacity-50 flex items-center gap-1"
                      >
                        <LogOut className="w-3 h-3" />
                        {t("collaboration.leave", { defaultValue: "Leave" })}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="col-span-full flex items-center justify-center py-16 text-gray-400 text-sm">
              {search
                ? t("collaboration.no_rooms_match", {
                    defaultValue: "No rooms match your search.",
                  })
                : t("collaboration.no_rooms", {
                    defaultValue: "No collaboration rooms found.",
                  })}
            </div>
          )}
        </div>
      </div>

      {detailItem && (
        <div className="fixed inset-0 bg-black/30 z-50 flex justify-end">
          <button
            type="button"
            aria-label={t("common.close", { defaultValue: "Close" })}
            className="absolute inset-0 cursor-default border-0 bg-transparent p-0"
            onClick={() => setDetailItem(null)}
          />
          <div className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl overflow-y-auto">
            <div className="p-6 border-b bg-linear-to-r from-indigo-600 to-purple-600 text-white">
              <div className="flex items-center justify-between mb-2">
                <h2 className="text-lg font-bold">
                  {t("collaboration.room_details", {
                    defaultValue: "Room Details",
                  })}
                </h2>
                <button
                  type="button"
                  onClick={() => setDetailItem(null)}
                  className="p-2 hover:bg-white/10 rounded-xl"
                  aria-label={t("common.close", { defaultValue: "Close" })}
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="text-xl font-bold">{detailItem.name}</div>
            </div>
            <div className="p-6 space-y-5">
              {detailItem.description && (
                <div>
                  <div className="text-gray-400 text-xs uppercase block mb-1">
                    {t("common.description", { defaultValue: "Description" })}
                  </div>
                  <p className="text-sm text-gray-700">{detailItem.description}</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-gray-400 text-xs uppercase block mb-1">
                    {t("collaboration.capacity", {
                      defaultValue: "Capacity",
                    })}
                  </div>
                  <span className="font-medium">{detailItem.max_participants}</span>
                </div>
                <div>
                  <div className="text-gray-400 text-xs uppercase block mb-1">
                    {t("collaboration.participants", {
                      defaultValue: "Participants",
                    })}
                  </div>
                  <span className="font-medium">{detailItem.participant_count}</span>
                </div>
                <div>
                  <div className="text-gray-400 text-xs uppercase block mb-1">
                    {t("common.status", { defaultValue: "Status" })}
                  </div>
                  <span
                    className={`inline-flex rounded-full border px-2 py-0.5 text-xs font-medium capitalize ${statusClasses[detailItem.status]}`}
                  >
                    {statusLabel(detailItem.status)}
                  </span>
                </div>
              </div>
              <div>
                <div className="text-gray-400 text-xs uppercase block mb-2">
                  {t("collaboration.participants", {
                    defaultValue: "Participants",
                  })}
                </div>
                {participantIdsForRoom(detailItem).length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {participantIdsForRoom(detailItem).map((participantId) => (
                      <span
                        key={participantId}
                        className="rounded-full bg-gray-100 px-2.5 py-1 text-xs text-gray-700"
                      >
                        {userNameById.get(participantId) ?? participantId}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">
                    {t("collaboration.no_participants", {
                      defaultValue: "No participants selected.",
                    })}
                  </p>
                )}
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    runAction(handleJoin(detailItem.id));
                  }}
                  disabled={
                    detailItem.participant_count >= detailItem.max_participants ||
                    joinRoom.isPending ||
                    leaveRoom.isPending
                  }
                  className="flex-1 py-2.5 bg-emerald-600 text-white rounded-xl text-sm font-medium hover:bg-emerald-700 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <LogIn className="w-4 h-4" />
                  {t("collaboration.join_room", {
                    defaultValue: "Join Room",
                  })}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    runAction(handleLeave(detailItem.id));
                  }}
                  disabled={joinRoom.isPending || leaveRoom.isPending}
                  className="flex-1 py-2.5 bg-gray-100 text-gray-700 rounded-xl text-sm font-medium hover:bg-gray-200 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  <LogOut className="w-4 h-4" />
                  {t("collaboration.leave_room", {
                    defaultValue: "Leave Room",
                  })}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center p-4">
          <form
            onSubmit={(event) => {
              runAction(handleSubmit(event));
            }}
            className="bg-white rounded-2xl shadow-xl w-full max-w-lg"
          >
            <div className="flex items-center justify-between p-5 border-b">
              <h3 className="font-bold text-lg">
                {editingRoom
                  ? t("collaboration.edit_room", {
                      defaultValue: "Edit Room",
                    })
                  : t("collaboration.new_room", {
                      defaultValue: "New Room",
                    })}
              </h3>
              <button
                type="button"
                onClick={closeForm}
                disabled={isSaving}
                aria-label={t("common.close", { defaultValue: "Close" })}
                className="p-1 hover:bg-gray-100 rounded-lg disabled:cursor-not-allowed disabled:opacity-50"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label
                  htmlFor="collaboration-room-name"
                  className="block text-xs font-medium text-gray-600 mb-1"
                >
                  {t("collaboration.room_name", {
                    defaultValue: "Room Name",
                  })}{" "}
                  *
                </label>
                <input
                  id="collaboration-room-name"
                  required
                  value={form.name}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      name: event.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label
                  htmlFor="collaboration-room-description"
                  className="block text-xs font-medium text-gray-600 mb-1"
                >
                  {t("common.description", { defaultValue: "Description" })}
                </label>
                <textarea
                  id="collaboration-room-description"
                  rows={3}
                  value={form.description}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      description: event.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label
                  htmlFor="collaboration-room-max-participants"
                  className="block text-xs font-medium text-gray-600 mb-1"
                >
                  {t("collaboration.max_participants", {
                    defaultValue: "Max Participants",
                  })}
                </label>
                <input
                  id="collaboration-room-max-participants"
                  type="number"
                  min={2}
                  max={100}
                  value={form.max_participants}
                  onChange={(event) => {
                    const value = Number(event.target.value);
                    setForm((current) => ({
                      ...current,
                      max_participants: Number.isFinite(value) ? value : 20,
                    }));
                  }}
                  className="w-full px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label
                  htmlFor="collaboration-room-participants"
                  className="block text-xs font-medium text-gray-600 mb-1"
                >
                  {t("collaboration.participants", {
                    defaultValue: "Participants",
                  })}
                </label>
                <select
                  id="collaboration-room-participants"
                  multiple
                  value={form.participant_ids}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      participant_ids: Array.from(event.target.selectedOptions).map(
                        (option) => option.value,
                      ),
                    }))
                  }
                  className="w-full min-h-32 px-3 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {userOptions.map((user) => (
                    <option key={user.id} value={user.id}>
                      {userDisplayName(user)} - {user.role}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-xs text-gray-500">
                  {t("collaboration.selected_participants", {
                    count: form.participant_ids.length,
                    defaultValue: "{{count}} selected",
                  })}
                </p>
              </div>
            </div>
            <div className="flex justify-end gap-3 p-5 border-t">
              <button
                type="button"
                onClick={closeForm}
                disabled={isSaving}
                className="px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100 rounded-xl disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t("common.cancel", { defaultValue: "Cancel" })}
              </button>
              <button
                type="submit"
                disabled={isSaving}
                className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-sm font-medium hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2"
              >
                {isSaving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingRoom
                  ? t("common.update", { defaultValue: "Update" })
                  : t("common.create", { defaultValue: "Create" })}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmModal
        isOpen={Boolean(deleteTarget)}
        title={t("collaboration.delete_room", {
          defaultValue: "Delete Room",
        })}
        message={t("collaboration.delete_room_message", {
          defaultValue: "This will permanently delete this collaboration room.",
        })}
        onConfirm={() => {
          runAction(handleDelete());
        }}
        onCancel={() => {
          if (!deleteRoom.isPending) setDeleteTarget(null);
        }}
        loading={deleteRoom.isPending}
      />
    </motion.div>
  );
}
