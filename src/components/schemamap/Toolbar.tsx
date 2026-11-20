import { Download, Redo2, Undo2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";

export function Toolbar() {
  return (
    <header className="flex h-14 items-center justify-between border-b border-border bg-card px-5">
      <div className="flex items-center gap-2">
        <div className="h-6 w-6 rounded-md bg-primary" />
        <span className="font-display text-lg font-semibold tracking-tight">SchemaMap</span>
      </div>
      <div className="flex items-center gap-2">
        <Button variant="outline" size="sm" disabled><Upload /> Import</Button>
        <Button variant="outline" size="sm" disabled><Download /> Export</Button>
        <Button variant="ghost" size="sm" disabled><Undo2 /> Undo</Button>
        <Button variant="ghost" size="sm" disabled><Redo2 /> Redo</Button>
      </div>
    </header>
  );
}
