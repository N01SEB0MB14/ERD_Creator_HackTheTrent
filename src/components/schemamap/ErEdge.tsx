import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, type EdgeProps } from "@xyflow/react";
import type { ErEdgeType } from "@/lib/graph";
import { EdgeSymbol } from "./EdgeSymbol";

const MIN_LABEL_DX = 90;

// Source = child (FK holder, right handle); target = parent (left handle).
export function ErEdge(props: EdgeProps<ErEdgeType>) {
  const { sourceX, sourceY, targetX, targetY, sourcePosition, targetPosition, data } = props;
  const sy = sourceY + (data?.sourceOffset ?? 0);
  const ty = targetY + (data?.targetOffset ?? 0);
  const [path, labelX, labelY] = getSmoothStepPath({
    sourceX, sourceY: sy, targetX, targetY: ty, sourcePosition, targetPosition, borderRadius: 8,
  });
  if (!data) return <BaseEdge path={path} />;
  const showLabel = data.label && Math.abs(targetX - sourceX) >= MIN_LABEL_DX;
  return (
    <>
      <BaseEdge path={path} interactionWidth={20} style={data.identifying ? undefined : { strokeDasharray: "6 4" }} />
      <EdgeSymbol x={sourceX} y={sy} dir={1} kind={data.childEnd} half={data.sourceHalf} />
      <EdgeSymbol x={targetX} y={ty} dir={-1} kind={data.parentEnd} half={data.targetHalf} />
      {showLabel && (
        <EdgeLabelRenderer>
          <div
            className="erd-label nodrag nopan"
            data-tone={data.tone ?? "muted"}
            style={{ transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)` }}
          >
            {data.label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}
