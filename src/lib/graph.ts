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
      data: { ...relationshipEnds(r, schema), status: r.status },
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
  return { nodes, edges };
}
