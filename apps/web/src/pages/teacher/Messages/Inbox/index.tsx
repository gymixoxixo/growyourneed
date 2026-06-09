import ThreadWorkspace from "../../../../components/messaging/ThreadWorkspace";

export default function Inbox() {
  return (
    <div className="p-3 md:p-4 xl:p-6 h-full overflow-y-auto">
      <ThreadWorkspace
        title="Teacher Inbox"
        subtitle="Keep instruction, family follow-up, and student support moving through one shared message workspace."
        accentClassName="bg-linear-to-r from-indigo-50 via-white to-cyan-50"
        actionClassName="bg-indigo-600 hover:bg-indigo-700"
        emptySelectionTitle="Choose a conversation"
        emptySelectionDescription="Open a thread from the left to review the history, respond with context, and keep your classroom communication organized."
        composerHint="Reply with the support, instruction, or family update your class needs."
        allowedRoles={["admin", "parent", "student", "staff", "teacher"]}
      />
    </div>
  );
}
