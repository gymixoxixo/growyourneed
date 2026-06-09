import type React from "react";
import { useLocation } from "react-router-dom";
import AlumniDirectory from "../Alumni/Directory";
import AlumniDonations from "../Alumni/Donations";
import AssetList from "../Assets/AssetList";
import Forms from "../CustomForms/Forms";
import IdCards from "../IdCards/Cards";
import Announcements from "./Announcements";
import Compliance from "./Compliance";
import Facilities from "./Facilities";
import Inventory from "./Inventory";
import System from "./System";
import Transportation from "./Transportation";
import Users from "./Users";
import VolunteerHours from "./VolunteerHours";

const componentMap: Record<string, React.ComponentType> = {
  profiles: Users,
  campuses: Facilities,
  facilities: Facilities,
  notifications: Announcements,
  announcements: Announcements,
  media: Inventory,
  settings: System,
  support: Transportation,
  transportation: Transportation,
  forms: Forms,
  alumni: AlumniDirectory,
  directory: AlumniDirectory,
  donations: AlumniDonations,
  "id-cards": IdCards,
  cards: IdCards,
  assets: AssetList,
  compliance: Compliance,
  "volunteer-hours": VolunteerHours,
};

export default function AdminOps() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[1] || "profiles";
  const Component = componentMap[slug] || componentMap.profiles;
  return <Component />;
}
