import { beforeEach, describe, expect, it } from "vitest";
import { sampleSchema } from "@/data/sampleSchema";
import { buildGraph, endsLabel, relationshipEnds } from "@/lib/graph";
import { parseSchemaJson } from "@/lib/parseSchema";
import { useSchemaStore } from "@/store/schemaStore";
import type { Relationship } from "@/types/schema";

const st = () => useSchemaStore.getState();
const rel = (id: string) => st().schema.relationships.find((r) => r.id === id) as Relationship;
const col = (t: string, c: string) => st().schema.tables.find((x) => x.name === t)?.columns.find((x) => x.name === c);

describe("relationshipEnds with explicit ends", () => {
  it("defaults are unchanged for the sample schema", () => {
    const ends = sampleSchema.relationships.map((r) => {
      const e = relationshipEnds(r, sampleSchema);
      return [e.parentEnd, e.childEnd];
    });
    expect(ends).toEqual([
      ["exactly-one", "zero-or-many"], ["exactly-one", "zero-or-many"],
      ["exactly-one", "zero-or-many"], ["zero-or-one", "zero-or-many"],
    ]);
  });
  it("explicit ends override the derivation", () => {
    const r = { ...sampleSchema.relationships[0]!, parentEnd: "one-or-many" as const, childEnd: "exactly-one" as const };
    const e = relationshipEnds(r, sampleSchema);
    expect([e.parentEnd, e.childEnd]).toEqual(["one-or-many", "exactly-one"]);
  });
});

describe("label from ends", () => {
  it("1:1", () => expect(endsLabel("exactly-one", "zero-or-one")).toBe("1:1"));
  it("1:N", () => expect(endsLabel("zero-or-one", "one-or-many")).toBe("1:N"));
  it("N:1", () => expect(endsLabel("one-or-many", "exactly-one")).toBe("N:1"));
  it("N:N", () => expect(endsLabel("zero-or-many", "one-or-many")).toBe("N:N"));
  it("buildEdges uses the explicit ends", () => {
    const r = { ...sampleSchema.relationships[0]!, parentEnd: "zero-or-many" as const, childEnd: "zero-or-one" as const };
    expect(buildGraph({ ...sampleSchema, relationships: [r] }).edges[0]?.data?.label).toBe("N:1");
  });
});

describe("updateRelationship ends", () => {
  beforeEach(() => st().resetToSample());
  it("sets each end and leaves status unchanged", () => {
    st().updateRelationship("r1", { childEnd: "one-or-many" });
    st().updateRelationship("r1", { parentEnd: "exactly-one" });
    expect(rel("r1")).toMatchObject({ childEnd: "one-or-many", parentEnd: "exactly-one", status: "detected" });
  });
  it("parent end minimum drives the FK column's nullable flag", () => {
    st().updateRelationship("r1", { parentEnd: "zero-or-one" });
    expect(col("orders", "customer_id")?.nullable).toBe(true);
    st().updateRelationship("r1", { parentEnd: "one-or-many" });
    expect(col("orders", "customer_id")?.nullable).toBe(false);
  });
  it("a primary-key FK stays not null", () => {
    st().updateRelationship("r2", { parentEnd: "zero-or-many" });
    expect(col("order_items", "order_id")?.nullable).toBe(false);
  });
  it("child end never changes the column", () => {
    st().updateRelationship("r4", { childEnd: "exactly-one" });
    expect(col("order_notes", "order_id")?.nullable).toBe(true);
  });
});

describe("parser ends", () => {
  const json = (extra: object) => JSON.stringify({
    tables: [
      { name: "a", columns: [{ name: "id", type: "int", primaryKey: true }] },
      { name: "b", columns: [{ name: "id", type: "int", primaryKey: true }, { name: "a_id", type: "int" }] },
    ],
    relationships: [{ id: "x", fromTable: "b", fromColumn: "a_id", toTable: "a", toColumn: "id", ...extra }],
  });
  it("accepts valid ends without warnings", () => {
    const res = parseSchemaJson(json({ parentEnd: "one-or-many", childEnd: "exactly-one" }));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.schema.relationships[0]).toMatchObject({ parentEnd: "one-or-many", childEnd: "exactly-one" });
    expect(res.warnings).toEqual([]);
  });
  it("rejects an invalid end", () => {
    const res = parseSchemaJson(json({ parentEnd: "lots" }));
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.errors[0]?.path).toBe("relationships[0].parentEnd");
  });
});
