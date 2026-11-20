import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  applyNodeChanges, Background, BackgroundVariant, Controls, ReactFlow, ReactFlowProvider, useReactFlow,
  type Connection, type Edge, type FinalConnectionState, type EdgeTypes, type NodeChange, type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { toast } from "sonner";
import { toastRemoved } from "@/lib/history";
import { cn } from "@/lib/utils";
import { buildEdges, layoutNodes, positionsOf, syncNodes, type TableNodeType } from "@/lib/graph";
import { isDuplicateRelationship, useSchemaStore, type NewRelationship } from "@/store/schemaStore";
import { isCanvasKeyTarget } from "@/lib/deleteKey";
import { ErEdge } from "./ErEdge";
import { TableNode } from "./TableNode";

const nodeTypes: NodeTypes = { tableNode: TableNode };
const edgeTypes: EdgeTypes = { erEdge: ErEdge };

export default function ErdCanvas() {
  return (
    <ReactFlowProvider>
      <Canvas />
    </ReactFlowProvider>
  );
}

// "table.column" handle id -> column name, given the node (table) id.
const columnOf = (nodeId: string, handle: string | null | undefined) =>
  handle && handle.startsWith(`${nodeId}.`) ? handle.slice(nodeId.length + 1) : null;

function toRelationship(c: Connection | Edge): NewRelationship | null {
  const fromColumn = columnOf(c.source, c.sourceHandle);
  const toColumn = columnOf(c.target, c.targetHandle);
  if (!fromColumn || !toColumn) return null;
  return { fromTable: c.source, fromColumn, toTable: c.target, toColumn };
}

function Canvas() {
  const { fitView } = useReactFlow();
  const schema = useSchemaStore((s) => s.schema);
  const selectedTable = useSchemaStore((s) => s.selectedTable);
  const selectedRel = useSchemaStore((s) => s.selectedRelationshipId);
  const { selectTable, selectRelationship, addRelationship, removeRelationship } = useSchemaStore.getState();

  // Node positions are canvas UI state. dagre + fitView run on first mount and whenever layoutVersion changes.
  const layoutVersion = useSchemaStore((s) => s.layoutVersion);
  const [nodes, setNodes] = useState<TableNodeType[]>(() => layoutNodes(schema));
  const prev = useRef({ schema, layoutVersion });
  useEffect(() => {
    const p = prev.current;
    if (p.schema === schema && p.layoutVersion === layoutVersion) return;
    prev.current = { schema, layoutVersion };
    if (p.layoutVersion === layoutVersion) { setNodes((ns) => syncNodes(ns, schema)); return; }
    setNodes(layoutNodes(schema));
    const id = requestAnimationFrame(() => requestAnimationFrame(() => void fitView({ padding: 0.2, duration: 300 })));
    return () => cancelAnimationFrame(id);
  }, [schema, layoutVersion, fitView]);

  const edges = useMemo(() => buildEdges(schema, positionsOf(nodes)), [schema, nodes]);

  const viewNodes = useMemo(
    () => nodes.map((n) => (n.selected === (n.id === selectedTable) ? n : { ...n, selected: n.id === selectedTable })),
    [nodes, selectedTable],
  );
  const viewEdges = useMemo(
    () => edges.map((e) => {
      const active = e.id === selectedRel || (selectedTable !== null && (e.source === selectedTable || e.target === selectedTable));
      const tone = active ? "active" : e.data?.status === "user-added" ? "user" : "muted";
      const className = { active: "erd-edge-active", user: "erd-edge-user", muted: "erd-edge" }[tone];
      return { ...e, className, zIndex: active ? 1 : 0, ...(e.data ? { data: { ...e.data, tone } } : {}) } as typeof e;
    }),
    [edges, selectedTable, selectedRel],
  );

  const isValidConnection = useCallback((c: Connection | Edge) => {
    const rel = toRelationship(c);
    if (!rel) return false;
    return !isDuplicateRelationship(useSchemaStore.getState().schema, rel);
  }, []);

  const onConnect = useCallback((c: Connection) => {
    const rel = toRelationship(c);
    if (!rel) return;
    const id = addRelationship(rel);
    if (!id) { toast.error("Could not add relationship"); return; }
    const tables = useSchemaStore.getState().schema.tables;
    const col = (t: string, n: string) => tables.find((x) => x.name === t)?.columns.find((x) => x.name === n);
    const from = col(rel.fromTable, rel.fromColumn);
    const to = col(rel.toTable, rel.toColumn);
    const notes: string[] = [];
    if (!to?.primaryKey) notes.push(`${rel.toTable}.${rel.toColumn} is not a primary key`);
    if (from && to && from.type !== to.type) notes.push(`types differ (${from.type} vs ${to.type})`);
    if (notes.length) toast.warning(`Relationship added, but ${notes.join(" and ")}`);
  }, [addRelationship]);

  // Delete / Backspace removes the selected edge only from the page body or inside the canvas.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Delete" && e.key !== "Backspace") return;
      const id = useSchemaStore.getState().selectedRelationshipId;
      if (!id || !isCanvasKeyTarget(e.target)) return;
      e.preventDefault();
      removeRelationship(id);
      toastRemoved();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [removeRelationship]);

  const [connecting, setConnecting] = useState(false);

  // Duplicate feedback on drop (not hover). Dropping on empty canvas shows nothing.
  const onConnectEnd = useCallback((_: MouseEvent | TouchEvent, state: FinalConnectionState) => {
    setConnecting(false);
    if (!state.toHandle || state.isValid || !state.fromNode || !state.toNode) return;
    const rel = toRelationship({
      source: state.fromNode.id, sourceHandle: state.fromHandle?.id ?? null,
      target: state.toNode.id, targetHandle: state.toHandle.id ?? null,
    });
    if (rel && isDuplicateRelationship(useSchemaStore.getState().schema, rel)) toast.error("That relationship already exists");
  }, []);

  return (
    <ReactFlow
      className={cn(connecting && "erd-connecting")}
      nodes={viewNodes}
      edges={viewEdges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodesChange={(changes: NodeChange<TableNodeType>[]) =>
        setNodes((ns) => applyNodeChanges(changes.filter((c) => c.type !== "select"), ns))
      }
      onNodeClick={(_, n) => selectTable(selectedTable === n.id ? null : n.id)}
      onEdgeClick={(_, e) => selectRelationship(e.id)}
      onPaneClick={() => selectTable(null)}
      onConnect={onConnect}
      onConnectStart={() => setConnecting(true)}
      onConnectEnd={onConnectEnd}
      isValidConnection={isValidConnection}
      nodesConnectable
      deleteKeyCode={null}
      elementsSelectable
      fitView
    >
      <Background variant={BackgroundVariant.Dots} gap={18} size={1} />
      <Controls showInteractive={false} />
    </ReactFlow>
  );
}
