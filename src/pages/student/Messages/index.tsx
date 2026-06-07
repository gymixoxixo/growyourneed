import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import ThreadWorkspace from "../../../components/messaging/ThreadWorkspace";
import { studentMessageAllowedRecipientRoles } from "../../../../shared/student-messages";

export const studentMessagesViewKeys = ["inbox", "compose"] as const;
type StudentMessagesViewKey = (typeof studentMessagesViewKeys)[number];

const studentMessagesViewKeySet: ReadonlySet<string> = new Set(
  studentMessagesViewKeys,
);

function isStudentMessagesViewKey(value: string): value is StudentMessagesViewKey {
  return studentMessagesViewKeySet.has(value);
}

export default function StudentMessages() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "";
  const activeView = isStudentMessagesViewKey(slug) ? slug : null;
  const isCompose = activeView === "compose";

  useEffect(() => {
    if (!isStudentMessagesViewKey(slug)) {
      navigate("/s/messages/inbox", { replace: true });
    }
  }, [navigate, slug]);

  if (!activeView) return null;

  return (
    <div className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto">
      <ThreadWorkspace
        title={
          isCompose
            ? t("student.messages.composeTitle", "New Student Message")
            : t("student.messages.title", "Student Messages")
        }
        subtitle={t(
          "student.messages.subtitle",
          "Stay connected with your teachers and school team through one organized message workspace.",
        )}
        accentClassName="bg-linear-to-r from-sky-50 via-white to-cyan-50"
        actionClassName="bg-sky-600 hover:bg-sky-700"
        emptySelectionTitle={t(
          "student.messages.emptySelectionTitle",
          "Choose a school contact",
        )}
        emptySelectionDescription={t(
          "student.messages.emptySelectionDescription",
          "Select a teacher or school contact to review the conversation or start your message.",
        )}
        composerHint={t(
          "student.messages.composerHint",
          "Ask a question, share progress, or send the context your teacher needs.",
        )}
        allowedRoles={studentMessageAllowedRecipientRoles}
        defaultCompose={isCompose}
      />
    </div>
  );
}
