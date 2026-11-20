import { describe, expect, it, vi } from "vitest";
import { sampleSchema } from "@/data/sampleSchema";
import { buildGraph, relationshipEnds, slotOffsets } from "@/lib/graph";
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

describe("slotOffsets", () => {
  it("group of 1 has offset 0", () => {
    expect(slotOffsets(1)).toEqual({ offsets: [0], half: 7 });
  });
  it("group of 2 gives -7 and +7 with half-height 7", () => {
    expect(slotOffsets(2)).toEqual({ offsets: [-7, 7], half: 7 });
  });
  it("group of 3 spreads at most 24px with half-height below 7", () => {
    const { offsets, half } = slotOffsets(3);
    expect(Math.max(...offsets) - Math.min(...offsets)).toBeLessThanOrEqual(24);
    expect(half).toBeLessThan(7);
  });
});

describe("buildGraph fan-out", () => {
  it("separates the two edges ending at orders.order_id, others stay centred", () => {
    const edges = buildGraph(sampleSchema).edges;
    const shared = edges.filter((e) => e.targetHandle === "orders.order_id");
    expect(shared).toHaveLength(2);
    expect(shared[0]?.data?.targetOffset).not.toBe(shared[1]?.data?.targetOffset);
    for (const e of edges.filter((e) => e.targetHandle !== "orders.order_id")) {
      expect(e.data?.targetOffset).toBe(0);
    }
    for (const e of edges) expect(e.data?.sourceOffset).toBe(0);
  });
});

describe("edge labels", () => {
  const label = (r: Partial<Relationship>) =>
    buildGraph({ ...sampleSchema, relationships: [{ ...rel("r1"), ...r }] }).edges[0]?.data?.label;
  it("sample relationships are all 1:N", () => {
    expect(buildGraph(sampleSchema).edges.map((e) => e.data?.label)).toEqual(["1:N", "1:N", "1:N", "1:N"]);
  });
  it("one-to-one gives 1:1", () => {
    expect(label({ cardinality: "one-to-one" })).toBe("1:1");
  });
  it("no cardinality falls back to the derived ends (1:N)", () => {
    const { cardinality: _c, ...noCard } = rel("r1");
    expect(buildGraph({ ...sampleSchema, relationships: [noCard] }).edges[0]?.data?.label).toBe("1:N");
  });
});
