import React from "react";
import Forms from "./Forms";

interface CustomFormsProps {
  activeSubPage?: string;
}

const componentMap: Record<string, React.ComponentType> = {
  Forms: Forms,
};

export default function CustomForms({ activeSubPage }: CustomFormsProps) {
  const Component =
    (activeSubPage && componentMap[activeSubPage]) || componentMap.Forms;
  return <Component />;
}
