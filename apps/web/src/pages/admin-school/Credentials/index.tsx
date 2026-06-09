import type React from "react";
import { useLocation } from "react-router-dom";
import Approvals from "./Approvals";
import Badges from "./Badges";
import Certificates from "./Certificates";
import Verification from "./Verification";

const componentMap: Record<string, React.ComponentType> = {
  certificates: Certificates,
  verification: Verification,
  badges: Badges,
  approvals: Approvals,
};

export default function Credentials() {
  const slug = useLocation().pathname.split("/").filter(Boolean)[1] || "certificates";
  const Component = componentMap[slug] || componentMap.certificates;
  return <Component />;
}
