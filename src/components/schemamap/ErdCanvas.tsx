import { useEffect, useMemo, useRef } from "react";
import {
  applyNodeChanges, Background, ReactFlowProvider, useReactFlow, BackgroundVariant, Controls, ReactFlow, useEdgesState, useNodesState, type EdgeTypes, type NodeChange, type NodeTypes,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { buildGraph, type TableNodeType } from "@/lib/graph";
import { useSchemaStore } from "@/store/schemaStore";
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

function Canvas() {
  const { fitView } = useReactFlow();
  const schema = useSchemaStore((s) => s.schema);
  const selectedTable = useSchemaStore((s) => s.selectedTable);
  const selectTable = useSchemaStore((s) => s.selectTable);

  const graph = useMemo(() => buildGraph(schema), [schema]);
  const [nodes, setNodes] = useNodesState(graph.nodes);
  const [edges, setEdges] = useEdgesState(graph.edges);
  const firstGraph = useRef(graph);
  useEffect(() => {
    setNodes(graph.nodes);
    setEdges(graph.edges);
    if (graph === firstGraph.current) return; // initial mount uses the fitView prop
    const id = requestAnimationFrame(() => requestAnimationFrame(() => void fitView({ padding: 0.2, duration: 300 })));
    return () => cancelAnimationFrame(id);
  }, [graph, setNodes, setEdges, fitView]);

  // Selection is derived from the store; positions are untouched.
  const viewNodes = useMemo(
    () => nodes.map((n) => (n.selected === (n.id === selectedTable) ? n : { ...n, selected: n.id === selectedTable })),
    [nodes, selectedTable],
  );
  const viewEdges = useMemo(
    () => edges.map((e) => {
      const active = selectedTable !== null && (e.source === selectedTable || e.target === selectedTable);
      const tone = active ? "active" : e.data?.status === "user-added" ? "user" : "muted";
      const className = { active: "erd-edge-active", user: "erd-edge-user", muted: "erd-edge" }[tone];
      return { ...e, className, zIndex: active ? 1 : 0, ...(e.data ? { data: { ...e.data, tone } } : {}) } as typeof e;
    }),
    [edges, selectedTable],
  );

  return (
    <ReactFlow
      nodes={viewNodes}
      edges={viewEdges}
      nodeTypes={nodeTypes}
      edgeTypes={edgeTypes}
      onNodesChange={(changes: NodeChange<TableNodeType>[]) =>
        setNodes((ns) => applyNodeChanges(changes.filter((c) => c.type !== "select"), ns))
      }
      onNodeClick={(_, n) => selectTable(selectedTable === n.id ? null : n.id)}
      onPaneClick={() => selectTable(null)}
      nodesConnectable={false}
      elementsSelectable
      fitView
    >
      <Background variant={BackgroundVariant.Dots} gap={18} size={1} />
      <Controls showInteractive={false} />
    </ReactFlow>
  );
}
