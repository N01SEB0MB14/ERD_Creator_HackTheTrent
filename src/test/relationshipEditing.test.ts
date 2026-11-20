import { beforeEach, describe, expect, it } from "vitest";
import { layoutNodes, relationshipEnds, syncNodes } from "@/lib/graph";
import { useSchemaStore } from "@/store/schemaStore";

const st = () => useSchemaStore.getState();
const newRel = { fromTable: "order_notes", fromColumn: "note_id", toTable: "customers", toColumn: "customer_id" };

describe("relationship editing", () => {
  beforeEach(() => st().resetToSample());

  it("addRelationship creates a unique user-added one-to-many relationship", () => {
    const a = st().addRelationship(newRel);
    const b = st().addRelationship({ ...newRel, toTable: "products", toColumn: "product_id" });
    expect(a).not.toBeNull();
    expect(a).not.toBe(b);
    const ids = st().schema.relationships.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(st().schema.relationships.find((r) => r.id === a)).toMatchObject({ status: "user-added", cardinality: "one-to-many" });
  });

  it("refuses a duplicate from/to pair", () => {
    expect(st().addRelationship({ fromTable: "orders", fromColumn: "customer_id", toTable: "customers", toColumn: "customer_id" })).toBeNull();
    expect(st().schema.relationships).toHaveLength(4);
  });

  it("allows a self-reference", () => {
    expect(st().addRelationship({ fromTable: "orders", fromColumn: "customer_id", toTable: "orders", toColumn: "order_id" })).not.toBeNull();
  });

  it("refuses unknown tables or columns", () => {
    expect(st().addRelationship({ ...newRel, toTable: "ghost" })).toBeNull();
    expect(st().addRelationship({ ...newRel, fromColumn: "nope" })).toBeNull();
  });

  it("removeRelationship removes it and clears the selection", () => {
    st().selectRelationship("r1");
    st().removeRelationship("r1");
    expect(st().schema.relationships.some((r) => r.id === "r1")).toBe(false);
    expect(st().selectedRelationshipId).toBeNull();
  });

  it("selecting a relationship clears the table selection and vice versa", () => {
    st().selectTable("orders");
    st().selectRelationship("r1");
    expect(st().selectedTable).toBeNull();
    st().selectTable("orders");
    expect(st().selectedRelationshipId).toBeNull();
  });

  it("updateRelationship changes cardinality but not status", () => {
    st().updateRelationship("r1", { cardinality: "one-to-one" });
    expect(st().schema.relationships.find((r) => r.id === "r1")).toMatchObject({ cardinality: "one-to-one", status: "detected" });
  });

  it("setColumnNullable changes the derived parent end", () => {
    const r1 = () => st().schema.relationships.find((r) => r.id === "r1")!;
    expect(relationshipEnds(r1(), st().schema).parentEnd).toBe("exactly-one");
    st().setColumnNullable("orders", "customer_id", true);
    expect(relationshipEnds(r1(), st().schema).parentEnd).toBe("zero-or-one");
  });

  it("node positions are unchanged after adding a relationship", () => {
    const before = st().schema;
    const nodes = layoutNodes(before).map((n, i) => ({ ...n, position: { x: i * 7, y: i * 11 } }));
    st().addRelationship(newRel);
    const { nodes: after, relayout } = syncNodes(nodes, before, st().schema);
    expect(relayout).toBe(false);
    expect(after.map((n) => n.position)).toEqual(nodes.map((n) => n.position));
  });

  it("relayouts when the set of tables changes", () => {
    const before = st().schema;
    const next = { ...before, tables: before.tables.slice(0, 2), relationships: [] };
    expect(syncNodes(layoutNodes(before), before, next).relayout).toBe(true);
  });
});
