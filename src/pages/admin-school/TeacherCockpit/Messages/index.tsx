import ThreadWorkspace from "../../../../components/messaging/ThreadWorkspace";

export default function Messages() {
  return (
    <div className="h-full overflow-y-auto p-3 md:p-4 xl:p-6">
      <ThreadWorkspace
        title="School Messaging"
        subtitle="Coordinate teacher, student, parent, and staff communication from one shared workspace with attachments and live thread activity."
        accentClassName="bg-linear-to-r from-indigo-50 via-white to-cyan-50"
        actionClassName="bg-indigo-600 hover:bg-indigo-700"
        emptySelectionTitle="Choose a conversation"
        emptySelectionDescription="Open a thread from the left to review context, send attachments, and keep school communication moving without switching tools."
        composerHint="Reply with the update, attachment, or follow-up your team needs."
        allowedRoles={["admin", "parent", "student", "staff", "teacher"]}
      />
    </div>
  );
}
