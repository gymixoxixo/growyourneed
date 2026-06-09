import type React from "react";
import { useLocation } from "react-router-dom";
import Allocations from "./Allocations";
import Rooms from "./Rooms";

const componentMap: Record<string, React.ComponentType> = {
  rooms: Rooms,
  allocations: Allocations,
};

export default function Hostel() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[1] || "rooms";
  const Component = componentMap[slug] || componentMap.rooms;
  return <Component />;
}
