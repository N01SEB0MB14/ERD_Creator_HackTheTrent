import { endsDescription, endsLabel, foreignKeySet, handleId, relationshipEnds } from "@/lib/graph";
import { useSchemaStore } from "@/store/schemaStore";
import type { Relationship, SchemaState } from "@/types/schema";
import { KeyBadges } from "./KeyBadges";
import { RelationshipEditor } from "./RelationshipEditor";
import { StatusBadge } from "./StatusBadge";

export function DetailsPanel() {
  const schema = useSchemaStore((s) => s.schema);
  const { tables, relationships } = schema;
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
            <RelList name={table.name} rels={relationships} schema={schema} />
          </section>
        </div>
      )}
    </aside>
  );
}

function RelList({ name, rels, schema }: { name: string; rels: Relationship[]; schema: SchemaState }) {
  const mine = rels.filter((r) => r.fromTable === name || r.toTable === name);
  const selectRelationship = useSchemaStore((s) => s.selectRelationship);
  const selectedRelationshipId = useSchemaStore((s) => s.selectedRelationshipId);
  if (mine.length === 0) return <p className="text-xs text-muted-foreground">None</p>;
  return (
    <ul className="space-y-2">
      {mine.map((r) => {
        const { parentEnd, childEnd } = relationshipEnds(r, schema);
        const active = r.id === selectedRelationshipId;
        return (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => selectRelationship(r.id)}
              aria-pressed={active}
              className={`w-full rounded-md border p-2 text-left font-mono text-xs transition-colors hover:border-primary/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card ${
                active ? "border-primary bg-primary/5" : "border-border"
              }`}
            >
              <span className="block">{r.fromTable}.{r.fromColumn} → {r.toTable}.{r.toColumn}</span>
              <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-muted-foreground">
                <span className="font-semibold text-foreground">{endsLabel(parentEnd, childEnd)}</span>
                <span>{endsDescription(r, schema)}</span>
                <StatusBadge status={r.status} />
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
