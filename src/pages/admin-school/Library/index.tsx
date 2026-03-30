import React from "react";
import Books from "./Books";
import Lending from "./Lending";
import Overview from "./Overview";

interface LibraryProps {
  activeSubPage?: string;
}

const componentMap: Record<string, React.ComponentType> = {
  Books,
  Lending,
  Overview,
};

export default function Library({ activeSubPage }: LibraryProps) {
  const Component =
    (activeSubPage && componentMap[activeSubPage]) || componentMap.Books;
  return <Component />;
}
