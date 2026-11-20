import { beforeEach, describe, expect, it } from "vitest";
import { sampleSchema } from "@/data/sampleSchema";
import { EXPORT_FILENAME, serializeSchema } from "@/lib/exportSchema";
import { parseSchemaJson } from "@/lib/parseSchema";
import { useSchemaStore } from "@/store/schemaStore";
import type { SchemaState } from "@/types/schema";

const st = () => useSchemaStore.getState();

type Col = { name: string; type: string; nullable: boolean; primaryKey?: boolean };
type Tbl = { schema: string; name: string; columns: Col[] };
type Rel = {
  id: string; fromTable: string; fromColumn: string; toTable: string; toColumn: string; status: string;
  cardinality?: string; parentEnd?: string; childEnd?: string;
};
type Out = { tables: Tbl[]; relationships: Rel[] };

const out = (schema: SchemaState) => JSON.parse(serializeSchema(schema)) as Out;
const table = (o: Out, name: string) => o.tables.find((t) => t.name === name)!;
const columnOf = (s: SchemaState, tbl: string, col: string) =>
  s.tables.find((t) => t.name === tbl)!.columns.find((c) => c.name === col)!;

describe("serializeSchema", () => {
  beforeEach(() => st().resetToSample());

  it("emits JSON with only the two top-level keys and a trailing newline", () => {
    const text = serializeSchema(sampleSchema);
    expect(text.endsWith("\n")).toBe(true);
    const parsed = JSON.parse(text) as Record<string, unknown>;
    expect(Object.keys(parsed)).toEqual(["tables", "relationships"]);
    expect(Array.isArray(parsed["tables"])).toBe(true);
    expect(Array.isArray(parsed["relationships"])).toBe(true);
  });

  it("keeps table order, schema name and column order", () => {
    const o = out(sampleSchema);
    expect(o.tables.map((t) => t.name)).toEqual(sampleSchema.tables.map((t) => t.name));
    expect(o.tables[0]).toMatchObject({ schema: "public", name: "customers" });
    expect(table(o, "customers").columns.map((c) => c.name)).toEqual(["customer_id", "name", "email"]);
  });

  it("omits primaryKey unless it is true", () => {
    const o = out(sampleSchema);
    const customers = table(o, "customers");
    expect(customers.columns[0]).toEqual({ name: "customer_id", type: "integer", nullable: false, primaryKey: true });
    expect(customers.columns[1]).toEqual({ name: "name", type: "text", nullable: false });
    for (const t of o.tables) for (const c of t.columns) expect("primaryKey" in c ? c.primaryKey : true).toBe(true);
  });

  it("omits unset relationship fields and keeps status", () => {
    const schema: SchemaState = {
      tables: [{ schema: "public", name: "a", columns: [{ name: "id", type: "integer", nullable: false, primaryKey: true }] }],
      relationships: [
        { id: "x1", fromTable: "a", fromColumn: "id", toTable: "a", toColumn: "id", status: "user-added" },
        {
          id: "x2", fromTable: "a", fromColumn: "id", toTable: "a", toColumn: "id",
          cardinality: "one-to-one", parentEnd: "zero-or-one", childEnd: "one-or-many", status: "detected",
        },
      ],
    };
    const o = out(schema);
    expect(o.relationships[0]).toEqual({
      id: "x1", fromTable: "a", fromColumn: "id", toTable: "a", toColumn: "id", status: "user-added",
    });
    expect(o.relationships[1]).toEqual({
      id: "x2", fromTable: "a", fromColumn: "id", toTable: "a", toColumn: "id",
      cardinality: "one-to-one", parentEnd: "zero-or-one", childEnd: "one-or-many", status: "detected",
    });
  });

  it("round trips the sample schema with no warnings", () => {
    const res = parseSchemaJson(serializeSchema(sampleSchema));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.warnings).toEqual([]);
    expect(res.schema).toEqual(sampleSchema);
  });

  it("round trips after addRelationship, keeping it user-added", () => {
    st().addRelationship({ fromTable: "order_notes", fromColumn: "note_id", toTable: "customers", toColumn: "customer_id" });
    const before = st().schema;
    const res = parseSchemaJson(serializeSchema(before));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.warnings).toEqual([]);
    expect(res.schema).toEqual(before);
    expect(res.schema.relationships.find((r) => r.status === "user-added")).toMatchObject({
      status: "user-added", cardinality: "one-to-many",
    });
  });

  it("round trips after setting both ends", () => {
    st().updateRelationship("r1", { parentEnd: "one-or-many", childEnd: "zero-or-many" });
    const before = st().schema;
    const res = parseSchemaJson(serializeSchema(before));
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.warnings).toEqual([]);
    expect(res.schema).toEqual(before);
    expect(res.schema.relationships.find((r) => r.id === "r1")).toMatchObject({
      parentEnd: "one-or-many", childEnd: "zero-or-many", status: "detected",
    });
  });

  it("round trips after setColumnNullable, both directions", () => {
    st().setColumnNullable("order_notes", "order_id", false);
    const madeNotNull = st().schema;
    const a = parseSchemaJson(serializeSchema(madeNotNull));
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    expect(a.warnings).toEqual([]);
    expect(a.schema).toEqual(madeNotNull);

    st().setColumnNullable("orders", "customer_id", true);
    const madeNullable = st().schema;
    const b = parseSchemaJson(serializeSchema(madeNullable));
    expect(b.ok).toBe(true);
    if (!b.ok) return;
    expect(b.schema).toEqual(madeNullable);
    expect(columnOf(b.schema, "orders", "customer_id")).toEqual({
      name: "customer_id", type: "integer", nullable: true,
    });
  });

  it("uses the expected file name", () => {
    expect(EXPORT_FILENAME).toBe("schemamap-schema.json");
  });
});
