import { useEffect, useRef, useState } from "react";
import { Download, Redo2, Undo2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { downloadSchemaJson } from "@/lib/exportSchema";
import { MAX_BYTES } from "@/lib/parseSchema";
import { useImportStore } from "@/store/importStore";
import { useSchemaStore } from "@/store/schemaStore";
import { historyShortcut, isTextTarget } from "@/lib/history";

export function Toolbar() {
  const fileRef = useRef<HTMLInputElement>(null);
  const canUndo = useSchemaStore((s) => s.canUndo);
  const canRedo = useSchemaStore((s) => s.canRedo);
  const undo = useSchemaStore((s) => s.undo);
  const redo = useSchemaStore((s) => s.redo);
  const [mod, setMod] = useState("Ctrl");
  useEffect(() => {
    if (/Mac|iPhone|iPad/.test(navigator.platform)) setMod("Cmd");
    const onKey = (e: KeyboardEvent) => {
      const action = historyShortcut(e);
      if (!action || isTextTarget(e.target)) return;
      e.preventDefault();
      if (action === "undo") useSchemaStore.getState().undo();
      else useSchemaStore.getState().redo();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const onExport = () => {
    const { tables, relationships } = useSchemaStore.getState().schema;
    downloadSchemaJson(useSchemaStore.getState().schema);
    toast.success(`Exported ${tables.length} tables and ${relationships.length} relationships`);
  };

  const onFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    const store = useImportStore.getState();
    if (file.size > MAX_BYTES) {
      store.setErrors([{ path: file.name, message: "File is larger than 2 MB" }]);
      return;
    }
    const text = await file.text();
    store.setRawText(text);
    store.submit();
  };

  return (
    <header className="flex h-14 items-center justify-between border-b border-border bg-card px-5">
      <div className="flex items-center gap-2">
        <div className="h-6 w-6 rounded-md bg-primary" />
        <span className="font-display text-lg font-semibold tracking-tight">SchemaMap</span>
      </div>
      <div className="flex items-center gap-2">
        <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={(e) => void onFile(e)} aria-label="Import JSON file" />
        <Button variant="outline" size="sm" onClick={() => fileRef.current?.click()}><Upload /> Import</Button>
        <Button variant="outline" size="sm" onClick={onExport} title="Download the edited schema as JSON"><Download /> Export</Button>
        <Button variant="ghost" size="sm" disabled={!canUndo} onClick={undo} title={`Undo (${mod}+Z)`}><Undo2 /> Undo</Button>
        <Button variant="ghost" size="sm" disabled={!canRedo} onClick={redo} title={`Redo (${mod}+Shift+Z)`}><Redo2 /> Redo</Button>
      </div>
    </header>
  );
}
