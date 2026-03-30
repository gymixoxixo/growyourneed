import React from "react";
import Directory from "./Directory";
import Donations from "./Donations";

interface AlumniProps {
  activeSubPage?: string;
}

const componentMap: Record<string, React.ComponentType> = {
  Directory: Directory,
  Donations: Donations,
};

export default function Alumni({ activeSubPage }: AlumniProps) {
  const Component =
    (activeSubPage && componentMap[activeSubPage]) || componentMap.Directory;
  return <Component />;
}
