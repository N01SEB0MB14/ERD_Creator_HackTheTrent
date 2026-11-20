import { foreignKeySet, handleId } from "@/lib/graph";
import { useSchemaStore } from "@/store/schemaStore";
import { KeyBadges } from "./KeyBadges";
import { RelationshipEditor } from "./RelationshipEditor";
import { StatusBadge } from "./StatusBadge";

export function DetailsPanel() {
  const { tables, relationships } = useSchemaStore((s) => s.schema);
  const selectedTable = useSchemaStore((s) => s.selectedTable);
  const selectedRel = useSchemaStore((s) => s.selectedRelationshipId);
  const table = tables.find((t) => t.name === selectedTable);
  const rel = relationships.find((r) => r.id === selectedRel);
  const fks = foreignKeySet(relationships);

  return (
    <aside className="w-[300px] shrink-0 overflow-auto border-l border-border bg-card p-4">
      {rel ? (
        <RelationshipEditor rel={rel} />
      ) : !table ? (
        <p className="mt-10 text-center text-sm text-muted-foreground">Select a table</p>
      ) : (
        <div className="space-y-5">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground">{table.schema}</div>
            <h2 className="font-mono text-lg font-semibold">{table.name}</h2>
          </div>
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Columns</h3>
            <ul className="space-y-1.5">
              {table.columns.map((c) => (
                <li key={c.name} className="flex justify-between font-mono text-xs">
                  <span className="flex items-center gap-1.5">{c.name}<KeyBadges pk={c.primaryKey === true} fk={fks.has(handleId(table.name, c.name))} /></span>
                  <span className="text-muted-foreground">{c.type} · {c.nullable ? "null" : "not null"}</span>
                </li>
              ))}
            </ul>
          </section>
          <section>
            <h3 className="mb-2 text-xs font-semibold uppercase tracking-wider text-muted-foreground">Relationships</h3>
            <RelList name={table.name} rels={relationships} />
          </section>
        </div>
      )}
    </aside>
  );
}

function RelList({ name, rels }: { name: string; rels: ReturnType<typeof useSchemaStore.getState>["schema"]["relationships"] }) {
  const mine = rels.filter((r) => r.fromTable === name || r.toTable === name);
  if (mine.length === 0) return <p className="text-xs text-muted-foreground">None</p>;
  return (
    <ul className="space-y-2">
      {mine.map((r) => (
        <li key={r.id} className="rounded-md border border-border p-2 font-mono text-xs">
          <div>{r.fromTable}.{r.fromColumn} → {r.toTable}.{r.toColumn}</div>
          <div className="mt-1 flex items-center gap-2 text-muted-foreground">
            {r.cardinality ?? "unknown"} <StatusBadge status={r.status} />
          </div>
        </li>
      ))}
    </ul>
  );
}
