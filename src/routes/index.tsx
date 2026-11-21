import { createFileRoute } from "@tanstack/react-router";
import { DetailsPanel } from "@/components/schemamap/DetailsPanel";
import { DiagramPanel } from "@/components/schemamap/DiagramPanel";
import { InputPanel } from "@/components/schemamap/InputPanel";
import { Toolbar } from "@/components/schemamap/Toolbar";
import { PanelLeft, PanelRight } from "lucide-react";
import { useState } from "react";
import { usePanelRef } from "react-resizable-panels";
import { Button } from "@/components/ui/button";
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from "@/components/ui/resizable";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "SchemaMap — Editable ER diagrams from JSON" },
      { name: "description", content: "Turn a database schema JSON into an editable entity-relationship diagram." },
      { property: "og:title", content: "SchemaMap — Editable ER diagrams from JSON" },
      { property: "og:description", content: "Turn a database schema JSON into an editable entity-relationship diagram." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const left = usePanelRef();
  const right = usePanelRef();
  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);
  const toggle = (ref: typeof left) => {
    const p = ref.current;
    if (!p) return;
    if (p.isCollapsed()) p.expand(); else p.collapse();
  };

  return (
    <div className="flex h-screen flex-col bg-background">
      <Toolbar />
      <div className="relative min-h-0 flex-1">
        <ResizablePanelGroup orientation="horizontal">
          <ResizablePanel panelRef={left} defaultSize={280} minSize={220} maxSize="45" collapsible
            onResize={() => setLeftOpen(!left.current?.isCollapsed())}>
            <InputPanel />
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel minSize="25">
            <div className="relative flex h-full">
              <DiagramPanel />
              <div className="absolute left-2 top-2 z-10 flex gap-1">
                <Button size="icon" variant="outline" className="h-7 w-7 bg-card" onClick={() => toggle(left)}
                  aria-label={leftOpen ? "Hide schema input" : "Show schema input"} title={leftOpen ? "Hide schema input" : "Show schema input"}>
                  <PanelLeft />
                </Button>
              </div>
              <div className="absolute right-2 top-2 z-10">
                <Button size="icon" variant="outline" className="h-7 w-7 bg-card" onClick={() => toggle(right)}
                  aria-label={rightOpen ? "Hide details" : "Show details"} title={rightOpen ? "Hide details" : "Show details"}>
                  <PanelRight />
                </Button>
              </div>
            </div>
          </ResizablePanel>
          <ResizableHandle withHandle />
          <ResizablePanel panelRef={right} defaultSize={300} minSize={220} maxSize="45" collapsible
            onResize={() => setRightOpen(!right.current?.isCollapsed())}>
            <DetailsPanel />
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    </div>
  );
}
