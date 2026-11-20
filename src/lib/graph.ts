import dagre from "@dagrejs/dagre";
import type { Edge, Node } from "@xyflow/react";
import type { Relationship, SchemaState, Table } from "@/types/schema";

export const NODE_WIDTH = 224;
export const HEADER_HEIGHT = 48;
export const ROW_HEIGHT = 30;

export const nodeHeight = (t: Table) => HEADER_HEIGHT + t.columns.length * ROW_HEIGHT;
export const handleId = (table: string, column: string) => `${table}.${column}`;

export type TableNodeType = Node<Table, "tableNode">;

const LABELS: Record<NonNullable<Relationship["cardinality"]>, string> = {
  "one-to-one": "1:1",
  "one-to-many": "1:N",
  "many-to-many": "N:N",
};

export function buildGraph(schema: SchemaState): { nodes: TableNodeType[]; edges: Edge[] } {
  const byName = new Map(schema.tables.map((t) => [t.name, t]));
  const hasCol = (t: string, c: string) => byName.get(t)?.columns.some((col) => col.name === c) ?? false;

  const edges: Edge[] = [];
  for (const r of schema.relationships) {
    if (!hasCol(r.fromTable, r.fromColumn) || !hasCol(r.toTable, r.toColumn)) {
      console.warn(`SchemaMap: skipping relationship ${r.id}, unknown table or column`);
      continue;
    }
    const edge: Edge = {
      id: r.id,
      source: r.fromTable,
      target: r.toTable,
      sourceHandle: handleId(r.fromTable, r.fromColumn),
      targetHandle: handleId(r.toTable, r.toColumn),
    };
    if (r.cardinality) edge.label = LABELS[r.cardinality];
    edges.push(edge);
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
  return { nodes, edges };
}
