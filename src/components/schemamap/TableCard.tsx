import { cn } from "@/lib/utils";
import type { Table } from "@/types/schema";

type Props = { table: Table; selected: boolean; onSelect: () => void };

export function TableCard({ table, selected, onSelect }: Props) {
  return (
    <button
      type="button"
      onClick={(e) => { e.stopPropagation(); onSelect(); }}
      aria-pressed={selected}
      className={cn(
        "w-56 overflow-hidden rounded-lg border-2 bg-card text-left shadow-sm transition-all hover:shadow-md",
        selected ? "border-primary ring-4 ring-primary/25 shadow-md" : "border-border",
      )}
    >
      <div className="border-b border-border bg-muted px-3 py-2">
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{table.schema}</div>
        <div className="font-mono text-sm font-semibold">{table.name}</div>
      </div>
      <ul className="divide-y divide-border">
        {table.columns.map((c) => (
          <li key={c.name} className="flex items-center justify-between gap-2 px-3 py-1.5 font-mono text-xs">
            <span className="flex items-center gap-1.5">
              {c.name}
              {c.primaryKey && <span className="rounded bg-primary/10 px-1 text-[9px] font-bold text-primary">PK</span>}
            </span>
            <span className="text-muted-foreground">{c.type}</span>
          </li>
        ))}
      </ul>
    </button>
  );
}
