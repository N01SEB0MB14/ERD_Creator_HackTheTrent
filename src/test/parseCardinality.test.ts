import { describe, it, expect } from "vitest";
import { parseSchemaJson } from "@/lib/parseSchema";

const tables = [
  { name: "a", columns: [{ name: "id", type: "int", primaryKey: true }, { name: "b_id", type: "int" }] },
  { name: "b", columns: [{ name: "id", type: "int", primaryKey: true }, { name: "x", type: "int" }] },
];
const rel = (cardinality: string, extra = {}) => ({ fromTable: "a", fromColumn: "b_id", toTable: "b", toColumn: "id", cardinality, ...extra });
const load = (rels: object[]) => parseSchemaJson(JSON.stringify({ tables, relationships: rels }));

describe("cardinality spellings", () => {
  const cases: [string, string][] = [
    ["one-to-one", "one-to-one"], ["1:1", "one-to-one"], ["1-1", "one-to-one"], ["One To One", "one-to-one"],
    ["one-to-many", "one-to-many"], ["1:n", "one-to-many"], ["1:many", "one-to-many"], ["1-N", "one-to-many"],
    ["many-to-one", "one-to-many"], ["n:1", "one-to-many"], ["many:1", "one-to-many"], ["n-1", "one-to-many"], ["many_to_one", "one-to-many"],
    ["many-to-many", "many-to-many"], ["n:n", "many-to-many"], ["M:N", "many-to-many"], ["many:many", "many-to-many"],
  ];
  it.each(cases)("%s -> %s", (input, out) => {
    const r = load([rel(input)]);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.schema.relationships[0]?.cardinality).toBe(out);
  });

  it("one warning per spelling with count", () => {
    const rels = Array.from({ length: 8 }, (_, i) => rel("many-to-one", { id: `r${i}` }));
    const r = load(rels);
    expect(r.ok && r.warnings).toEqual(['Read cardinality "many-to-one" as one-to-many (fromTable is the many side) on 8 relationships']);
  });

  it("canonical values give no warning", () => {
    const r = load([rel("one-to-many", { id: "x" }), rel("many-to-many", { id: "y", fromColumn: "id", toColumn: "id" })]);
    expect(r.ok && r.warnings).toEqual([]);
  });

  it("unknown value still errors listing accepted values", () => {
    const r = load([rel("lots")]);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.errors[0]?.path).toBe("relationships[0].cardinality");
      expect(r.errors[0]?.message).toContain("one-to-many");
    }
  });
});

describe("reversed-looking relationships", () => {
  it("warns when from is a PK and to is not", () => {
    const r = load([{ id: "fk1", fromTable: "b", fromColumn: "id", toTable: "a", toColumn: "b_id" }]);
    expect(r.ok && r.warnings).toEqual(["Relationship fk1: fromTable should be the table holding the foreign key. b.id -> a.b_id looks reversed."]);
  });
  it("no warning for a normal pair", () => {
    const r = load([{ id: "fk1", fromTable: "a", fromColumn: "b_id", toTable: "b", toColumn: "id" }]);
    expect(r.ok && r.warnings).toEqual([]);
  });
});
