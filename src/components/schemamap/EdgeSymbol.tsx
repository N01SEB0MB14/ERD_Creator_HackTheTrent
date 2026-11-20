import type { EndKind } from "@/lib/graph";

// dir = +1 draws toward the right of (x, y), -1 toward the left.
type Props = { x: number; y: number; dir: 1 | -1; kind: EndKind; half: number };

export function EdgeSymbol({ x, y, dir, kind, half }: Props) {
  const at = (d: number) => x + dir * d;
  const bar = (d: number) => <line x1={at(d)} y1={y - half} x2={at(d)} y2={y + half} />;
  const circle = (d: number) => <circle cx={at(d)} cy={y} r={4} />;
  return (
    <g className="erd-symbol">
      {kind === "exactly-one" && <>{bar(8)}{bar(14)}</>}
      {kind === "zero-or-one" && <>{bar(8)}{circle(17)}</>}
      {(kind === "zero-or-many" || kind === "one-or-many") && (
        <>
          <path d={`M ${at(14)} ${y} L ${x} ${y - half} M ${at(14)} ${y} L ${x} ${y} M ${at(14)} ${y} L ${x} ${y + half}`} />
          {kind === "zero-or-many" ? circle(22) : bar(22)}
        </>
      )}
    </g>
  );
}
