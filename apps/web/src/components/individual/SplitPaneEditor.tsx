import type { ReactNode } from "react";

export function SplitPaneEditor({
  master,
  detail,
  masterWidth = "lg:grid-cols-[320px,1fr]",
}: {
  master: ReactNode;
  detail: ReactNode;
  masterWidth?: string;
}) {
  return (
    <div className={`grid grid-cols-1 gap-5 ${masterWidth}`}>
      {master}
      {detail}
    </div>
  );
}
