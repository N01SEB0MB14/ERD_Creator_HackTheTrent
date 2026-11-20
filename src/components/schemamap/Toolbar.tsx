import { useRef } from "react";
import { Download, Redo2, Undo2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { MAX_BYTES } from "@/lib/parseSchema";
import { useImportStore } from "@/store/importStore";

export function Toolbar() {
  const fileRef = useRef<HTMLInputElement>(null);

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
        <Button variant="outline" size="sm" disabled><Download /> Export</Button>
        <Button variant="ghost" size="sm" disabled><Undo2 /> Undo</Button>
        <Button variant="ghost" size="sm" disabled><Redo2 /> Redo</Button>
      </div>
    </header>
  );
}
