import type React from "react";
import { useLocation } from "react-router-dom";
import Appearance from "./Appearance";
import Compose from "./Compose";
import Defaults from "./Defaults";
import EmailTemplates from "./EmailTemplates";
import Inbox from "./Inbox";
import LegalTemplates from "./LegalTemplates";
import MessageNotifications from "./MessageNotifications";
import SlaPolicies from "./SlaPolicies";

const componentMap: Record<string, React.ComponentType> = {
  inbox: Inbox,
  compose: Compose,
  defaults: Defaults,
  notifications: MessageNotifications,
  "sla-policies": SlaPolicies,
  "legal-templates": LegalTemplates,
  "email-templates": EmailTemplates,
  appearance: Appearance,
};

export default function TeacherMessages() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[2] ?? "inbox";
  const Component = componentMap[slug] ?? Inbox;
  return <Component />;
}
