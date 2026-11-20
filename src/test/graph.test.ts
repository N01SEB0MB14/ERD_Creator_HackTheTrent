import { describe, expect, it, vi } from "vitest";
import { sampleSchema } from "@/data/sampleSchema";
import { buildGraph } from "@/lib/graph";

describe("buildGraph", () => {
  it("returns 4 nodes and 3 edges for the sample schema", () => {
    const { nodes, edges } = buildGraph(sampleSchema);
    expect(nodes).toHaveLength(4);
    expect(edges).toHaveLength(3);
  });

  it("attaches every edge to real column handles", () => {
    const ids = new Set(sampleSchema.tables.flatMap((t) => t.columns.map((c) => `${t.name}.${c.name}`)));
    for (const e of buildGraph(sampleSchema).edges) {
      expect(ids.has(e.sourceHandle ?? "")).toBe(true);
      expect(ids.has(e.targetHandle ?? "")).toBe(true);
    }
  });

  it("skips a relationship to a missing table without throwing", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const schema = {
      ...sampleSchema,
      relationships: [...sampleSchema.relationships, { id: "bad", fromTable: "orders", fromColumn: "id", toTable: "ghost", toColumn: "id", status: "detected" as const }],
    };
    const { edges } = buildGraph(schema);
    expect(edges).toHaveLength(3);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
