import { Textarea } from "@/components/ui/textarea";

export function InputPanel() {
  return (
    <aside className="flex w-[280px] shrink-0 flex-col gap-3 border-r border-border bg-card p-4">
      <h2 className="text-sm font-semibold">Schema input</h2>
      <Textarea
        disabled
        placeholder="Paste schema JSON here (coming soon)"
        className="flex-1 resize-none font-mono text-xs"
      />
    </aside>
  );
}
