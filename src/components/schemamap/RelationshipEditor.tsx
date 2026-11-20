import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { useSchemaStore } from "@/store/schemaStore";
import type { Relationship } from "@/types/schema";
import { StatusBadge } from "./StatusBadge";

const OPTIONS: { value: NonNullable<Relationship["cardinality"]>; label: string }[] = [
  { value: "one-to-one", label: "One to one" },
  { value: "one-to-many", label: "One to many" },
  { value: "many-to-many", label: "Many to many" },
];

export function RelationshipEditor({ rel }: { rel: Relationship }) {
  const tables = useSchemaStore((s) => s.schema.tables);
  const { updateRelationship, setColumnNullable, removeRelationship } = useSchemaStore.getState();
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

      <div className="space-y-1.5">
        <Label htmlFor="rel-cardinality" className="text-xs">Cardinality</Label>
        <Select
          value={rel.cardinality ?? "one-to-many"}
          onValueChange={(v) => updateRelationship(rel.id, { cardinality: v as NonNullable<Relationship["cardinality"]> })}
        >
          <SelectTrigger id="rel-cardinality" className="h-8 text-xs"><SelectValue /></SelectTrigger>
          <SelectContent>
            {OPTIONS.map((o) => <SelectItem key={o.value} value={o.value} className="text-xs">{o.label}</SelectItem>)}
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-start justify-between gap-3">
        <div>
          <Label htmlFor="rel-required" className="text-xs">Child must have a parent</Label>
          <p className="mt-0.5 text-[11px] text-muted-foreground">
            {fkInPk ? "Always on: the foreign key is part of the primary key." : `Makes ${rel.fromColumn} not nullable.`}
          </p>
        </div>
        <Switch
          id="rel-required"
          checked={fkInPk || fk?.nullable === false}
          disabled={fkInPk || !fk}
          onCheckedChange={(on) => setColumnNullable(rel.fromTable, rel.fromColumn, !on)}
        />
      </div>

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
