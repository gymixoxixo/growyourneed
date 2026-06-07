import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { parentMessageAllowedRecipientRoles } from "../../../../shared/parent-messages";
import ThreadWorkspace from "../../../components/messaging/ThreadWorkspace";

export default function ParentMessages() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "inbox";
  const isCompose = slug === "compose";

  useEffect(() => {
    if (slug !== "inbox" && slug !== "compose") {
      navigate("/p/messages/inbox", { replace: true });
    }
  }, [navigate, slug]);

  return (
    <div className="h-full overflow-y-auto p-3 md:p-4 xl:p-6">
      <ThreadWorkspace
        title={
          isCompose
            ? t("parent.messages.composeTitle", "New Parent Message")
            : t("parent.messages.title", "Parent Messages")
        }
        subtitle={t(
          "parent.messages.subtitle",
          "Stay connected with teachers and the school team through one organized message workspace.",
        )}
        accentClassName="bg-linear-to-r from-emerald-50 via-white to-cyan-50"
        actionClassName="bg-emerald-600 hover:bg-emerald-700"
        emptySelectionTitle={t(
          "parent.messages.emptySelectionTitle",
          "Choose a school contact",
        )}
        emptySelectionDescription={t(
          "parent.messages.emptySelectionDescription",
          "Select a teacher or school contact to review the conversation or start a new message.",
        )}
        composerHint={t(
          "parent.messages.composerHint",
          "Share a question, update, or follow-up for your child's school team.",
        )}
        allowedRoles={parentMessageAllowedRecipientRoles}
        defaultCompose={isCompose}
      />
    </div>
  );
}
