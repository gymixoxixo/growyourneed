import React from "react";
import AssetList from "./AssetList";

interface AssetsProps {
  activeSubPage?: string;
}

const componentMap: Record<string, React.ComponentType> = {
  Assets: AssetList,
};

export default function Assets({ activeSubPage }: AssetsProps) {
  const Component =
    (activeSubPage && componentMap[activeSubPage]) || componentMap.Assets;
  return <Component />;
}
