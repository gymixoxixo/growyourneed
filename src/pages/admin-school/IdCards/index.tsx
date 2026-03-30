import React from "react";
import Cards from "./Cards";

interface IdCardsProps {
  activeSubPage?: string;
}

const componentMap: Record<string, React.ComponentType> = {
  Cards: Cards,
};

export default function IdCards({ activeSubPage }: IdCardsProps) {
  const Component =
    (activeSubPage && componentMap[activeSubPage]) || componentMap.Cards;
  return <Component />;
}
