import React from "react";
import Notifications from "./Notifications";

interface BulkNotificationsProps {
  activeSubPage?: string;
}

const componentMap: Record<string, React.ComponentType> = {
  Notifications: Notifications,
};

export default function BulkNotifications({
  activeSubPage,
}: BulkNotificationsProps) {
  const Component =
    (activeSubPage && componentMap[activeSubPage]) ||
    componentMap.Notifications;
  return <Component />;
}
