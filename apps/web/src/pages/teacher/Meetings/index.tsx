import type React from "react";
import { useLocation } from "react-router-dom";
import OfficeHours from "./OfficeHours";
import Ptc from "./Ptc";
import ScheduleMeeting from "./ScheduleMeeting";
import UpcomingMeetings from "./UpcomingMeetings";

const componentMap: Record<string, React.ComponentType> = {
  upcoming: UpcomingMeetings,
  schedule: ScheduleMeeting,
  "office-hours": OfficeHours,
  ptc: Ptc,
};

export default function Meetings() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[2] ?? "upcoming";
  const Component = componentMap[slug] ?? UpcomingMeetings;
  return <Component />;
}
