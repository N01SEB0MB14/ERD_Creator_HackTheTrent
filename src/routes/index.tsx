import { createFileRoute } from "@tanstack/react-router";
import { DetailsPanel } from "@/components/schemamap/DetailsPanel";
import { DiagramPanel } from "@/components/schemamap/DiagramPanel";
import { InputPanel } from "@/components/schemamap/InputPanel";
import { Toolbar } from "@/components/schemamap/Toolbar";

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
  return (
    <div className="flex h-screen flex-col bg-background">
      <Toolbar />
      <div className="flex min-h-0 flex-1">
        <InputPanel />
        <DiagramPanel />
        <DetailsPanel />
      </div>
    </div>
  );
}
