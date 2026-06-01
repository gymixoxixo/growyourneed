import { useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import ThreadWorkspace from "../../../components/messaging/ThreadWorkspace";

export default function StudentMessages() {
  const location = useLocation();
  const navigate = useNavigate();
  const slug = location.pathname.split("/").pop() ?? "inbox";
  const isCompose = slug === "compose";

  useEffect(() => {
    if (slug !== "inbox" && slug !== "compose") {
      navigate("/s/messages/inbox", { replace: true });
    }
  }, [navigate, slug]);

  return (
    <div className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto">
      <ThreadWorkspace
        title={isCompose ? "New Student Message" : "Student Messages"}
        subtitle="Stay connected with your teachers and school team through one organized message workspace."
        accentClassName="bg-linear-to-r from-sky-50 via-white to-cyan-50"
        actionClassName="bg-sky-600 hover:bg-sky-700"
        emptySelectionTitle="Choose a school contact"
        emptySelectionDescription="Select a teacher or school contact to review the conversation or start your message."
        composerHint="Ask a question, share progress, or send the context your teacher needs."
        allowedRoles={["admin", "teacher", "staff", "parent"]}
        defaultCompose={isCompose}
      />
    </div>
  );
}
