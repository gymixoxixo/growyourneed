import ThreadWorkspace from "../../../../components/messaging/ThreadWorkspace";

export default function Compose() {
  return (
    <div className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto">
      <ThreadWorkspace
        title="Compose a Message"
        subtitle="Start a new direct thread with a student, parent, teacher, or school leader without leaving the communications workspace."
        accentClassName="bg-linear-to-r from-blue-50 via-white to-indigo-50"
        actionClassName="bg-indigo-600 hover:bg-indigo-700"
        emptySelectionTitle="Pick someone to message"
        emptySelectionDescription="Choose a person from the contact list to open a new conversation and send your first note with attachments."
        composerHint="Draft the update, feedback, or family message you want to send."
        allowedRoles={["admin", "parent", "student", "staff", "teacher"]}
        defaultCompose
      />
    </div>
  );
}
