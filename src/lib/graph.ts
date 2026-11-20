import dagre from "@dagrejs/dagre";
import type { Edge, Node } from "@xyflow/react";
import type { EndKind, Relationship, SchemaState, Table } from "@/types/schema";

export type { EndKind };

export const NODE_WIDTH = 224;
export const HEADER_HEIGHT = 48;
export const ROW_HEIGHT = 30;

export const nodeHeight = (t: Table) => HEADER_HEIGHT + t.columns.length * ROW_HEIGHT;
export const handleId = (table: string, column: string) => `${table}.${column}`;

export type TableNodeType = Node<Table, "tableNode">;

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
  const childEnd: EndKind = rel.childEnd ?? (card === "one-to-one" ? "zero-or-one" : "zero-or-many");
  const parentEnd: EndKind = rel.parentEnd ?? (card === "many-to-many" ? "zero-or-many" : fk?.nullable ? "zero-or-one" : "exactly-one");
  return { parentEnd, childEnd, identifying: fk?.primaryKey === true };
}

const LABELS: Record<NonNullable<Relationship["cardinality"]>, string> = {
  "one-to-one": "1:1",
  "one-to-many": "1:N",
  "many-to-many": "N:N",
};
/** "1" or "N": the maximum of an end. */
export const endMax = (k: EndKind) => (k === "exactly-one" || k === "zero-or-one" ? "1" : "N");
/** Words for each end option, shared by the edit panel and the details list. */
export const END_LABELS: Record<EndKind, string> = {
  "exactly-one": "Exactly one",
  "zero-or-one": "Zero or one",
  "one-or-many": "One or many",
  "zero-or-many": "Zero or many",
};
/** Edge label derived from the two ends: parentMax:childMax. */
export const endsLabel = (parentEnd: EndKind, childEnd: EndKind) => `${endMax(parentEnd)}:${endMax(childEnd)}`;
/** "Exactly one at customers, Zero or many at orders" for a relationship's derived ends. */
export const endsDescription = (rel: Relationship, schema: SchemaState) => {
  const { parentEnd, childEnd } = relationshipEnds(rel, schema);
  return `${END_LABELS[parentEnd]} at ${rel.toTable}, ${END_LABELS[childEnd]} at ${rel.fromTable}`;
};
/** True when the end requires at least one. */
export const endMinIsOne = (k: EndKind) => k === "exactly-one" || k === "one-or-many";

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

export type Positions = Map<string, { x: number; y: number }>;

/** Relationships whose tables and columns all exist; others are skipped with a warning. */
function validRelationships(schema: SchemaState): Relationship[] {
  const byName = new Map(schema.tables.map((t) => [t.name, t]));
  const hasCol = (t: string, c: string) => byName.get(t)?.columns.some((col) => col.name === c) ?? false;
  return schema.relationships.filter((r) => {
    const ok = hasCol(r.fromTable, r.fromColumn) && hasCol(r.toTable, r.toColumn);
    if (!ok) console.warn(`SchemaMap: skipping relationship ${r.id}, unknown table or column`);
    return ok;
  });
}

/** Runs dagre once for the whole schema. Call only when the set of tables changes. */
export function layoutNodes(schema: SchemaState): TableNodeType[] {
  const g = new dagre.graphlib.Graph();
  g.setGraph({ rankdir: "LR", nodesep: 40, ranksep: 120 });
  g.setDefaultEdgeLabel(() => ({}));
  for (const t of schema.tables) g.setNode(t.name, { width: NODE_WIDTH, height: nodeHeight(t) });
  for (const r of validRelationships(schema)) if (r.fromTable !== r.toTable) g.setEdge(r.fromTable, r.toTable);
  dagre.layout(g);
  return schema.tables.map((t) => {
    const p = g.node(t.name);
    return {
      id: t.name,
      type: "tableNode",
      data: t,
      position: { x: p.x - NODE_WIDTH / 2, y: p.y - nodeHeight(t) / 2 },
    };
  });
}

/** Builds edges (symbols, labels, fan-out offsets) from the schema and current node positions. */
export function buildEdges(schema: SchemaState, positions: Positions): ErEdgeType[] {
  const heights = new Map(schema.tables.map((t) => [t.name, nodeHeight(t)]));
  const centerY = (id: string) => (positions.get(id)?.y ?? 0) + (heights.get(id) ?? 0) / 2;

  const edges: ErEdgeType[] = validRelationships(schema).map((r) => {
    const ends = relationshipEnds(r, schema);
    return {
    id: r.id,
    type: "erEdge",
    source: r.fromTable,
    target: r.toTable,
    sourceHandle: handleId(r.fromTable, r.fromColumn),
    targetHandle: handleId(r.toTable, r.toColumn),
    data: {
      ...ends,
      status: r.status,
      sourceOffset: 0, targetOffset: 0, sourceHalf: 7, targetHalf: 7,
      label: endsLabel(ends.parentEnd, ends.childEnd),
    },
  };
  });

  // Fan out edges that share a handle so their end symbols don't overlap.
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
  return edges;
}

export const positionsOf = (nodes: TableNodeType[]): Positions => new Map(nodes.map((n) => [n.id, n.position]));

/** Refreshes canvas nodes with new table data, keeping every node's current position. */
export function syncNodes(prev: TableNodeType[], next: SchemaState): TableNodeType[] {
  const byName = new Map(next.tables.map((t) => [t.name, t]));
  return prev.map((n) => ({ ...n, data: byName.get(n.id) ?? n.data }));
}

export function buildGraph(schema: SchemaState): { nodes: TableNodeType[]; edges: ErEdgeType[] } {
  const nodes = layoutNodes(schema);
  return { nodes, edges: buildEdges(schema, positionsOf(nodes)) };
}
