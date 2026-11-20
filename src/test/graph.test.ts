import { describe, expect, it, vi } from "vitest";
import { sampleSchema } from "@/data/sampleSchema";
import { buildGraph, relationshipEnds } from "@/lib/graph";
import type { Relationship } from "@/types/schema";

const rel = (id: string) => sampleSchema.relationships.find((r) => r.id === id) as Relationship;

describe("buildGraph", () => {
  it("returns 5 nodes and 4 edges for the sample schema", () => {
    const { nodes, edges } = buildGraph(sampleSchema);
    expect(nodes).toHaveLength(5);
    expect(edges).toHaveLength(4);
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
      relationships: [...sampleSchema.relationships, { id: "bad", fromTable: "orders", fromColumn: "order_id", toTable: "ghost", toColumn: "id", status: "detected" as const }],
    };
    expect(buildGraph(schema).edges).toHaveLength(4);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("relationshipEnds", () => {
  it("not-null FK gives parent end exactly-one", () => {
    expect(relationshipEnds(rel("r1"), sampleSchema).parentEnd).toBe("exactly-one");
  });
  it("nullable FK gives parent end zero-or-one", () => {
    expect(relationshipEnds(rel("r4"), sampleSchema).parentEnd).toBe("zero-or-one");
  });
  it("one-to-many gives child end zero-or-many", () => {
    expect(relationshipEnds(rel("r1"), sampleSchema).childEnd).toBe("zero-or-many");
  });
  it("one-to-one gives child end zero-or-one", () => {
    expect(relationshipEnds({ ...rel("r1"), cardinality: "one-to-one" }, sampleSchema).childEnd).toBe("zero-or-one");
  });
  it("identifying only when FK is part of the child's PK", () => {
    expect(["r1", "r2", "r3", "r4"].map((id) => relationshipEnds(rel(id), sampleSchema).identifying))
      .toEqual([false, true, true, false]);
  });
});
