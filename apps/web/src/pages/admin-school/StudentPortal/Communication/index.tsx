import ThreadWorkspace from "../../../../components/messaging/ThreadWorkspace";

export default function Communication() {
  return (
    <ThreadWorkspace
      title="School Communication"
      subtitle="Coordinate with families, teachers, and students through persistent conversation threads."
      accentClassName="bg-linear-to-r from-indigo-50 via-white to-sky-50"
      actionClassName="bg-indigo-600 hover:bg-indigo-700"
      emptySelectionTitle="Choose a school contact"
      emptySelectionDescription="Select a person from the school directory to review the conversation history or start a new message."
      composerHint="Share updates, answer questions, and keep the conversation moving."
      allowedRoles={["teacher", "parent", "student", "staff", "admin"]}
    />
  );
}
