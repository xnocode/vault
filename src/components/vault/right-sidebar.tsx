"use client";

import type { GraphData } from "@/lib/notes";
import { InteractiveGraphWidget } from "./interactive-graph-widget";
import { TableOfContents, type TocItem } from "./table-of-contents";

export function RightSidebar({
  graph,
  currentSlug,
  tocItems = [],
}: {
  graph: GraphData;
  currentSlug?: string;
  tocItems?: TocItem[];
  isHome?: boolean;
}) {
  return (
    <aside className="sticky top-0 hidden h-screen w-[280px] flex-shrink-0 overflow-y-auto styled-scroll px-5 py-9 xl:block">
      <InteractiveGraphWidget
        graph={graph}
        currentSlug={currentSlug}
        height={240}
      />

      {/* On this page outline (Note TOC) */}
      {currentSlug && tocItems.length > 0 && (
        <TableOfContents items={tocItems} />
      )}
    </aside>
  );
}
