import { Button } from "@/components/ui/button";
import { lazy, Suspense, useEffect, useState } from "react";
import { useImportStore } from "@/store/importStore";
import { useSchemaStore } from "@/store/schemaStore";
import { ImportErrors } from "./ImportErrors";
import { ImportWarnings } from "./ImportWarnings";
import { JsonHelp } from "./JsonHelp";

const JsonEditor = lazy(() => import("./JsonEditor"));

export function InputPanel() {
  const rawText = useImportStore((s) => s.rawText);
  const setRawText = useImportStore((s) => s.setRawText);
  const submit = useImportStore((s) => s.submit);
  const setErrors = useImportStore((s) => s.setErrors);
  const resetToSample = useSchemaStore((s) => s.resetToSample);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <aside className="flex w-[280px] shrink-0 flex-col gap-3 overflow-y-auto border-r border-border bg-card p-4">
      <h2 className="text-sm font-semibold">Schema input</h2>
      <div className="min-h-[220px] flex-1 overflow-hidden rounded-md border border-input focus-within:ring-1 focus-within:ring-ring">
        {mounted ? (
          <Suspense fallback={null}>
            <JsonEditor value={rawText} onChange={setRawText} onSubmit={() => useImportStore.getState().submit()} />
          </Suspense>
        ) : null}
      </div>
      <div className="flex gap-2">
        <Button size="sm" className="flex-1" onClick={() => submit()}>Load diagram</Button>
        <Button size="sm" variant="outline" onClick={() => { resetToSample(); setErrors([]); }}>Load sample</Button>
      </div>
      <p className="-mt-1 text-[10px] text-muted-foreground">Ctrl/⌘ + Enter to load</p>
      <ImportErrors />
      <ImportWarnings />
      <JsonHelp />
    </aside>
  );
}
