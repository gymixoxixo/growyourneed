import type React from "react";
import { useLocation } from "react-router-dom";
import CreateAnnouncement from "./Create";
import AnnounceFeed from "./Feed";

const componentMap: Record<string, React.ComponentType> = {
  feed: AnnounceFeed,
  create: CreateAnnouncement,
};

export default function Announce() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[2] ?? "feed";
  const Component = componentMap[slug] ?? AnnounceFeed;
  return <Component />;
}
