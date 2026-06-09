import { Loader2, Send, X } from "lucide-react";
import {
  type Dispatch,
  type FormEvent,
  type RefObject,
  type SetStateAction,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import toast from "react-hot-toast";
import { useTranslation } from "react-i18next";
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

type ComposeMessageForm = typeof initialForm;

interface MessageFieldsProps {
  contentId: string;
  form: ComposeMessageForm;
  receiverId: string;
  receiverRef: RefObject<HTMLSelectElement>;
  setForm: Dispatch<SetStateAction<ComposeMessageForm>>;
  subjectId: string;
  users: User[] | undefined;
  usersError: boolean;
  usersLoading: boolean;
}

function MessageFields({
  contentId,
  form,
  receiverId,
  receiverRef,
  setForm,
  subjectId,
  users,
  usersError,
  usersLoading,
}: MessageFieldsProps) {
  const { t } = useTranslation();

  return (
    <div className="flex-1 space-y-5 overflow-y-auto p-6">
      <div>
        <label htmlFor={receiverId} className="mb-1.5 block font-medium text-gray-700 text-sm">
          {t("messages.to", "To")} <span className="text-rose-500">*</span>
        </label>
        <select
          id={receiverId}
          ref={receiverRef}
          value={form.receiver_id}
          onChange={(event) =>
            setForm((previous) => ({ ...previous, receiver_id: event.target.value }))
          }
          className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm transition-all focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="">
            {usersLoading
              ? t("messages.loading_recipients", "Loading recipients...")
              : usersError
                ? t("messages.recipients_unavailable", "Recipients unavailable")
                : t("messages.select_recipient_option", "Select recipient...")}
          </option>
          {users?.map((user) => (
            <option key={user.id} value={user.id}>
              {user.name || user.email} ({user.role})
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={subjectId} className="mb-1.5 block font-medium text-gray-700 text-sm">
          {t("messages.subject", "Subject")}
        </label>
        <input
          id={subjectId}
          type="text"
          value={form.subject}
          onChange={(event) =>
            setForm((previous) => ({ ...previous, subject: event.target.value }))
          }
          placeholder={t("messages.subject_placeholder", "Message subject...")}
          className="w-full rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm transition-all focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>

      <div>
        <label htmlFor={contentId} className="mb-1.5 block font-medium text-gray-700 text-sm">
          {t("messages.message", "Message")} <span className="text-rose-500">*</span>
        </label>
        <textarea
          id={contentId}
          value={form.content}
          onChange={(event) =>
            setForm((previous) => ({ ...previous, content: event.target.value }))
          }
          placeholder={t("messages.content_placeholder", "Write your message...")}
          rows={6}
          className="w-full resize-none rounded-xl border border-gray-200 bg-gray-50 px-3.5 py-2.5 text-sm transition-all focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
        />
      </div>
    </div>
  );
}

interface MessageActionsProps {
  isPending: boolean;
  onClose: () => void;
}

function MessageActions({ isPending, onClose }: MessageActionsProps) {
  const { t } = useTranslation();

  return (
    <div className="flex shrink-0 items-center justify-end gap-3 border-gray-100 border-t p-6">
      <button
        type="button"
        onClick={onClose}
        className="rounded-xl bg-gray-100 px-5 py-2.5 font-medium text-gray-700 text-sm transition-colors hover:bg-gray-200"
      >
        {t("common.cancel", "Cancel")}
      </button>
      <button
        type="submit"
        disabled={isPending}
        className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 font-medium text-sm text-white transition-colors hover:bg-indigo-700 disabled:opacity-50"
      >
        {isPending && <Loader2 className="h-4 w-4 animate-spin" />}
        <Send className="h-4 w-4" />
        {t("messages.send_message", "Send Message")}
      </button>
    </div>
  );
}

function useComposeSubmit(form: ComposeMessageForm, onClose: () => void) {
  const { t } = useTranslation();
  const sendMessage = useSendMessage();

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    if (!form.receiver_id) {
      toast.error(t("messages.select_recipient", "Please select a recipient"));
      return;
    }

    if (!form.content.trim()) {
      toast.error(t("messages.content_required", "Message content is required"));
      return;
    }

    try {
      await sendMessage.mutateAsync({
        receiver_id: form.receiver_id,
        subject: form.subject.trim() || undefined,
        content: form.content.trim(),
      });
      toast.success(t("messages.sent_success", "Message sent successfully"));
      onClose();
    } catch (error) {
      toast.error(
        error instanceof Error
          ? error.message
          : t("messages.send_failed", "Failed to send message"),
      );
    }
  };

  return {
    handleSubmit,
    isPending: sendMessage.isPending,
  };
}

interface MessageDialogProps {
  contentId: string;
  form: ComposeMessageForm;
  handleSubmit: (event: FormEvent) => Promise<void>;
  isPending: boolean;
  onClose: () => void;
  receiverId: string;
  receiverRef: RefObject<HTMLSelectElement>;
  setForm: Dispatch<SetStateAction<ComposeMessageForm>>;
  subjectId: string;
  titleId: string;
  users: User[] | undefined;
  usersError: boolean;
  usersLoading: boolean;
}

function MessageDialog({
  contentId,
  form,
  handleSubmit,
  isPending,
  onClose,
  receiverId,
  receiverRef,
  setForm,
  subjectId,
  titleId,
  users,
  usersError,
  usersLoading,
}: MessageDialogProps) {
  const { t } = useTranslation();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label={t("messages.close_composer", "Close message composer")}
        onClick={onClose}
        className="absolute inset-0 h-full w-full cursor-default bg-black/40 backdrop-blur-sm"
      />
      <form
        onSubmit={handleSubmit}
        aria-labelledby={titleId}
        aria-modal="true"
        role="dialog"
        className="relative flex max-h-[90vh] w-full max-w-lg flex-col rounded-2xl bg-white shadow-2xl duration-200 animate-in fade-in zoom-in-95"
      >
        <div className="flex shrink-0 items-start justify-between border-gray-100 border-b p-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Send className="h-5 w-5" />
            </div>
            <div>
              <h2 id={titleId} className="font-bold text-gray-900 text-lg">
                {t("messages.new_message", "New Message")}
              </h2>
              <p className="text-gray-500 text-sm">
                {t("messages.compose_subtitle", "Compose and send a message")}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
            aria-label={t("common.close", "Close")}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <MessageFields
          contentId={contentId}
          form={form}
          receiverId={receiverId}
          receiverRef={receiverRef}
          setForm={setForm}
          subjectId={subjectId}
          users={users}
          usersError={usersError}
          usersLoading={usersLoading}
        />
        <MessageActions isPending={isPending} onClose={onClose} />
      </form>
    </div>
  );
}

export default function ComposeMessageModal({ isOpen, onClose }: ComposeMessageModalProps) {
  const [form, setForm] = useState(initialForm);
  const { data: users, isLoading: usersLoading, isError: usersError } = useUsers();
  const idPrefix = useId();
  const receiverRef = useRef<HTMLSelectElement>(null);
  const { handleSubmit, isPending } = useComposeSubmit(form, onClose);

  useEffect(() => {
    if (isOpen) {
      setForm(initialForm);
      receiverRef.current?.focus();
    }
  }, [isOpen]);

  if (!isOpen) {
    return null;
  }

  return (
    <MessageDialog
      contentId={`${idPrefix}-message-content`}
      form={form}
      handleSubmit={handleSubmit}
      isPending={isPending}
      onClose={onClose}
      receiverId={`${idPrefix}-message-receiver`}
      receiverRef={receiverRef}
      setForm={setForm}
      subjectId={`${idPrefix}-message-subject`}
      titleId={`${idPrefix}-message-title`}
      users={users?.data}
      usersError={usersError}
      usersLoading={usersLoading}
    />
  );
}
