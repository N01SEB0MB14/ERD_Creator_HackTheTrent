import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { relationshipEnds, type EndKind } from "@/lib/graph";
import { useSchemaStore } from "@/store/schemaStore";
import type { Relationship } from "@/types/schema";
import { StatusBadge } from "./StatusBadge";

const OPTIONS: { value: EndKind; label: string }[] = [
  { value: "exactly-one", label: "Exactly one" },
  { value: "zero-or-one", label: "Zero or one" },
  { value: "one-or-many", label: "One or many" },
  { value: "zero-or-many", label: "Zero or many" },
];

function EndSelect({ id, label, value, help, disableZero, onChange }: {
  id: string; label: string; value: EndKind; help: string; disableZero?: boolean; onChange: (v: EndKind) => void;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id} className="text-xs">{label}</Label>
      <Select value={value} onValueChange={(v) => onChange(v as EndKind)}>
        <SelectTrigger id={id} className="h-8 text-xs"><SelectValue /></SelectTrigger>
        <SelectContent>
          {OPTIONS.map((o) => (
            <SelectItem key={o.value} value={o.value} className="text-xs" disabled={disableZero === true && o.value.startsWith("zero")}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <p className="text-[11px] text-muted-foreground">{help}</p>
    </div>
  );
}

export function RelationshipEditor({ rel }: { rel: Relationship }) {
  const schema = useSchemaStore((s) => s.schema);
  const tables = schema.tables;
  const ends = relationshipEnds(rel, schema);
  const { updateRelationship, removeRelationship } = useSchemaStore.getState();
  const fk = tables.find((t) => t.name === rel.fromTable)?.columns.find((c) => c.name === rel.fromColumn);
  const fkInPk = fk?.primaryKey === true;

  return (
    <div className="space-y-5">
      <div>
        <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Relationship</div>
        <div className="mt-1 break-words font-mono text-sm font-semibold">
          {rel.fromTable}.{rel.fromColumn} → {rel.toTable}.{rel.toColumn}
        </div>
        <div className="mt-2"><StatusBadge status={rel.status} /></div>
      </div>

      <EndSelect
        id="rel-parent-end"
        label={`At ${rel.toTable} (parent)`}
        value={ends.parentEnd}
        disableZero={fkInPk}
        help={fkInPk ? "Foreign key is part of the primary key" : `Sets whether ${rel.fromColumn} can be null`}
        onChange={(v) => updateRelationship(rel.id, { parentEnd: v })}
      />
      <EndSelect
        id="rel-child-end"
        label={`At ${rel.fromTable} (child)`}
        value={ends.childEnd}
        help="Not enforced by a foreign key"
        onChange={(v) => updateRelationship(rel.id, { childEnd: v })}
      />

      <Button
        variant="destructive"
        size="sm"
        className="w-full"
        onClick={() => { removeRelationship(rel.id); toast("Relationship removed"); }}
      >
        <Trash2 /> Delete relationship
      </Button>
      <p className="-mt-3 text-center text-[10px] text-muted-foreground">or press Delete</p>
    </div>
  );
}
