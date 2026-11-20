import { useSchemaStore } from "@/store/schemaStore";
import { StatusBadge } from "./StatusBadge";
import { TableCard } from "./TableCard";

// Placeholder for process 3 (Render ERD); becomes the React Flow canvas next iteration.
export function DiagramPanel() {
  const { tables, relationships } = useSchemaStore((s) => s.schema);
  const selectedTable = useSchemaStore((s) => s.selectedTable);
  const selectTable = useSchemaStore((s) => s.selectTable);

  return (
    <main onClick={() => selectTable(null)} className="canvas-grid flex-1 overflow-auto p-6">
      <div className="flex flex-wrap items-start gap-5">
        {tables.map((t) => (
          <TableCard
            key={t.name}
            table={t}
            selected={selectedTable === t.name}
            onSelect={() => selectTable(selectedTable === t.name ? null : t.name)}
          />
        ))}
      </div>
      <section className="mt-8 max-w-xl rounded-lg border border-border bg-card p-4">
        <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Relationships</h3>
        <ul className="space-y-2">
          {relationships.map((r) => (
            <li key={r.id} className="flex items-center justify-between font-mono text-sm">
              <span>{r.fromTable}.{r.fromColumn} → {r.toTable}.{r.toColumn}</span>
              <StatusBadge status={r.status} />
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
