import { BaseEdge, getSmoothStepPath, type EdgeProps } from "@xyflow/react";
import type { ErEdgeType } from "@/lib/graph";
import { EdgeSymbol } from "./EdgeSymbol";

// Source = child (FK holder, right handle); target = parent (left handle).
export function ErEdge(props: EdgeProps<ErEdgeType>) {
  const { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data } = props;
  const [path] = getSmoothStepPath({ sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, borderRadius: 8 });
  if (!data) return <BaseEdge path={path} />;
  return (
    <>
      <BaseEdge path={path} style={data.identifying ? undefined : { strokeDasharray: "6 4" }} />
      <EdgeSymbol x={sourceX} y={sourceY} dir={1} kind={data.childEnd} />
      <EdgeSymbol x={targetX} y={targetY} dir={-1} kind={data.parentEnd} />
    </>
  );
}
