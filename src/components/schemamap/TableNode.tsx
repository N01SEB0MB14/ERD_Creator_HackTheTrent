import { Handle, Position, type NodeProps } from "@xyflow/react";
import { useSchemaStore } from "@/store/schemaStore";
import { KeyBadges } from "./KeyBadges";
import { cn } from "@/lib/utils";
import { HEADER_HEIGHT, NODE_WIDTH, ROW_HEIGHT, foreignKeySet, handleId, type TableNodeType } from "@/lib/graph";

export function TableNode({ data: table, selected }: NodeProps<TableNodeType>) {
  const relationships = useSchemaStore((s) => s.schema.relationships);
  const fks = foreignKeySet(relationships);
  return (
    <div
      style={{ width: NODE_WIDTH }}
      className={cn(
        "group rounded-lg border-2 bg-card shadow-sm transition-shadow hover:shadow-md",
        selected ? "border-primary shadow-md ring-4 ring-primary/25" : "border-border",
      )}
    >
      <div style={{ height: HEADER_HEIGHT }} className="flex flex-col justify-center rounded-t-md border-b border-border bg-muted px-3">
        <div className="text-[10px] uppercase leading-tight tracking-wider text-muted-foreground">{table.schema}</div>
        <div className="font-mono text-sm font-semibold leading-tight">{table.name}</div>
      </div>
      {table.columns.map((c) => {
        const id = handleId(table.name, c.name);
        return (
          <div
            key={c.name}
            style={{ height: ROW_HEIGHT }}
            className="relative flex items-center justify-between gap-2 border-b border-border px-3 font-mono text-xs last:border-b-0"
          >
            <Handle type="target" position={Position.Left} id={id} className="erd-handle" />
            <span className="flex items-center gap-1.5">
              {c.name}
              <KeyBadges pk={c.primaryKey === true} fk={fks.has(id)} />
            </span>
            <span className="text-muted-foreground">{c.type}</span>
            <Handle type="source" position={Position.Right} id={id} className="erd-handle" />
          </div>
        );
      })}
    </div>
  );
}
