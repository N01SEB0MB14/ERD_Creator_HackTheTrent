import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useImportStore } from "@/store/importStore";
import { useSchemaStore } from "@/store/schemaStore";
import { ImportErrors } from "./ImportErrors";
import { ImportWarnings } from "./ImportWarnings";
import { JsonHelp } from "./JsonHelp";

export function InputPanel() {
  const rawText = useImportStore((s) => s.rawText);
  const setRawText = useImportStore((s) => s.setRawText);
  const submit = useImportStore((s) => s.submit);
  const setErrors = useImportStore((s) => s.setErrors);
  const resetToSample = useSchemaStore((s) => s.resetToSample);

  return (
    <aside className="flex w-[280px] shrink-0 flex-col gap-3 overflow-y-auto border-r border-border bg-card p-4">
      <h2 className="text-sm font-semibold">Schema input</h2>
      <Textarea
        value={rawText}
        onChange={(e) => setRawText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); }
        }}
        placeholder="Paste schema JSON here"
        aria-label="Schema JSON"
        spellCheck={false}
        className="min-h-[220px] flex-1 resize-none font-mono text-xs"
      />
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
