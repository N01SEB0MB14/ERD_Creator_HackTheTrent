import { ClientOnly } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

// Process 3 (Render ERD). React Flow is loaded only in the browser to avoid SSR issues.
const ErdCanvas = lazy(() => import("./ErdCanvas"));

export function DiagramPanel() {
  const fallback = <div className="h-full w-full bg-background" />;
  return (
    <main className="relative h-full min-w-0 flex-1 bg-background">
      <ClientOnly fallback={fallback}>
        <Suspense fallback={fallback}>
          <ErdCanvas />
        </Suspense>
      </ClientOnly>
    </main>
  );
}
