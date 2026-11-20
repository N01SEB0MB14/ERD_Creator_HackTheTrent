import { toast } from "sonner";
import { useSchemaStore } from "@/store/schemaStore";

/** Shown after any relationship delete; the action undoes it. */
export function toastRemoved() {
  toast("Relationship removed", { action: { label: "Undo", onClick: () => useSchemaStore.getState().undo() } });
}

/** True when the target is a text field, where the browser's own text undo should win. */
export function isTextTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
}

/** Maps a keydown to "undo" | "redo" | null. */
export function historyShortcut(e: Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "shiftKey">): "undo" | "redo" | null {
  if (!e.ctrlKey && !e.metaKey) return null;
  const k = e.key.toLowerCase();
  if (k === "z") return e.shiftKey ? "redo" : "undo";
  if (k === "y" && e.ctrlKey) return "redo";
  return null;
}
