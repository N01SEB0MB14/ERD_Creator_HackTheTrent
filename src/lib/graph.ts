import dagre from "@dagrejs/dagre";
import type { Edge, Node } from "@xyflow/react";
import type { Relationship, SchemaState, Table } from "@/types/schema";

export const NODE_WIDTH = 224;
export const HEADER_HEIGHT = 48;
export const ROW_HEIGHT = 30;

export const nodeHeight = (t: Table) => HEADER_HEIGHT + t.columns.length * ROW_HEIGHT;
export const handleId = (table: string, column: string) => `${table}.${column}`;

export type TableNodeType = Node<Table, "tableNode">;

export type EndKind = "exactly-one" | "zero-or-one" | "zero-or-many";
export type ErEdgeData = {
  parentEnd: EndKind;
  childEnd: EndKind;
  identifying: boolean;
  status: Relationship["status"];
  sourceOffset: number;
  targetOffset: number;
  sourceHalf: number;
  targetHalf: number;
  label?: string;
  /** Visual state, set by the canvas from the current selection. */
  tone?: "muted" | "active" | "user";
};
export type ErEdgeType = Edge<ErEdgeData, "erEdge">;

/** Derives crow's foot end symbols and the identifying flag for a relationship. */
export function relationshipEnds(rel: Relationship, schema: SchemaState) {
  const fk = schema.tables.find((t) => t.name === rel.fromTable)?.columns.find((c) => c.name === rel.fromColumn);
  const card = rel.cardinality ?? "one-to-many";
  const childEnd: EndKind = card === "one-to-one" ? "zero-or-one" : "zero-or-many";
  const parentEnd: EndKind = card === "many-to-many" ? "zero-or-many" : fk?.nullable ? "zero-or-one" : "exactly-one";
  return { parentEnd, childEnd, identifying: fk?.primaryKey === true };
}

const LABELS: Record<NonNullable<Relationship["cardinality"]>, string> = {
  "one-to-one": "1:1",
  "one-to-many": "1:N",
  "many-to-many": "N:N",
};
export const cardinalityLabel = (c: Relationship["cardinality"]) => (c ? LABELS[c] : undefined);

/** Vertical offsets for `count` edges sharing a handle, plus the symbol half-height. */
export function slotOffsets(count: number): { offsets: number[]; half: number } {
  if (count <= 1) return { offsets: [0], half: 7 };
  const spacing = Math.min(14, 24 / (count - 1));
  const offsets = Array.from({ length: count }, (_, i) => (i - (count - 1) / 2) * spacing);
  return { offsets, half: Math.min(7, spacing / 2) };
}

/** Set of "table.column" keys that are the FK side of any relationship. */
export function foreignKeySet(rels: Relationship[]) {
  return new Set(rels.map((r) => handleId(r.fromTable, r.fromColumn)));
}

export function buildGraph(schema: SchemaState): { nodes: TableNodeType[]; edges: ErEdgeType[] } {
  const byName = new Map(schema.tables.map((t) => [t.name, t]));
  const hasCol = (t: string, c: string) => byName.get(t)?.columns.some((col) => col.name === c) ?? false;

  const edges: ErEdgeType[] = [];
  for (const r of schema.relationships) {
    if (!hasCol(r.fromTable, r.fromColumn) || !hasCol(r.toTable, r.toColumn)) {
      console.warn(`SchemaMap: skipping relationship ${r.id}, unknown table or column`);
      continue;
    }
    edges.push({
      id: r.id,
      type: "erEdge",
      source: r.fromTable,
      target: r.toTable,
      sourceHandle: handleId(r.fromTable, r.fromColumn),
      targetHandle: handleId(r.toTable, r.toColumn),
      data: {
        ...relationshipEnds(r, schema),
        status: r.status,
        sourceOffset: 0, targetOffset: 0, sourceHalf: 7, targetHalf: 7,
        ...(r.cardinality ? { label: LABELS[r.cardinality] } : {}),
      },
    });
  }

  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: "LR", nodesep: 40, ranksep: 120 });
  g.setDefaultEdgeLabel(() => ({}));
  for (const t of schema.tables) g.setNode(t.name, { width: NODE_WIDTH, height: nodeHeight(t) });
  for (const e of edges) if (e.source !== e.target) g.setEdge(e.source, e.target);
  dagre.layout(g);

  const nodes: TableNodeType[] = schema.tables.map((t) => {
    const p = g.node(t.name);
    return {
      id: t.name,
      type: "tableNode",
      data: t,
      position: { x: p.x - NODE_WIDTH / 2, y: p.y - nodeHeight(t) / 2 },
    };
  });
  // Fan out edges that share a handle so their end symbols don't overlap.
  const centerY = (id: string) => g.node(id)?.y ?? 0;
  const fan = (end: "source" | "target") => {
    const groups = new Map<string, ErEdgeType[]>();
    for (const e of edges) {
      const key = (end === "source" ? e.sourceHandle : e.targetHandle) ?? "";
      groups.set(key, [...(groups.get(key) ?? []), e]);
    }
    for (const group of groups.values()) {
      const other = (e: ErEdgeType) => centerY(end === "source" ? e.target : e.source);
      group.sort((a, b) => other(a) - other(b));
      const { offsets, half } = slotOffsets(group.length);
      group.forEach((e, i) => {
        if (!e.data) return;
        if (end === "source") { e.data.sourceOffset = offsets[i] ?? 0; e.data.sourceHalf = half; }
        else { e.data.targetOffset = offsets[i] ?? 0; e.data.targetHalf = half; }
      });
    }
  };
  fan("source");
  fan("target");

  return { nodes, edges };
}
