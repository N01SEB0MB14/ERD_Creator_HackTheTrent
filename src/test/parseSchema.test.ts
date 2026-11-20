import { describe, expect, it } from "vitest";
import { sampleSchema } from "@/data/sampleSchema";
import { parseSchemaJson } from "@/lib/parseSchema";

const sampleText = JSON.stringify(sampleSchema);
const errorsOf = (text: string) => {
  const r = parseSchemaJson(text);
  return r.ok ? [] : r.errors;
};
const okOf = (text: string) => {
  const r = parseSchemaJson(text);
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r.schema;
};
const base = (extra: object = {}) => ({
  tables: [
    { name: "a", columns: [{ name: "id", type: "int", primaryKey: true }, { name: "b_id", type: "int" }] },
    { name: "b", columns: [{ name: "id", type: "int", primaryKey: true }] },
  ],
  ...extra,
});

describe("parseSchemaJson", () => {
  it("parses the sample schema", () => {
    const s = okOf(sampleText);
    expect(s.tables).toHaveLength(5);
    expect(s.relationships).toHaveLength(4);
  });

  it("rejects empty input", () => {
    expect(errorsOf("   ")[0]?.message).toBe("Paste a schema first");
  });
  it("rejects invalid JSON", () => {
    expect(errorsOf("{ nope")[0]?.message).toMatch(/^Not valid JSON/);
  });
  it("rejects input over 2 MB", () => {
    expect(errorsOf("x".repeat(2 * 1024 * 1024 + 1))[0]?.message).toMatch(/2 MB/);
  });

  it("reports a missing table name with a readable path", () => {
    const errs = errorsOf(JSON.stringify({ tables: [{ name: "a", columns: [{ name: "x", type: "t" }] }, { columns: [{ name: "x", type: "t" }] }] }));
    expect(errs.some((e) => e.path === "tables[1].name")).toBe(true);
  });

  it("rejects duplicate table names", () => {
    const s = base(); s.tables.push({ name: "a", columns: [{ name: "id", type: "int", primaryKey: true }] });
    expect(errorsOf(JSON.stringify(s)).some((e) => /Duplicate table/.test(e.message))).toBe(true);
  });
  it("rejects duplicate column names", () => {
    const s = base(); s.tables[1]?.columns.push({ name: "id", type: "int", primaryKey: true });
    expect(errorsOf(JSON.stringify(s)).some((e) => e.path === "tables[1].columns[1].name")).toBe(true);
  });
  it("rejects duplicate relationship ids", () => {
    const r = { id: "x", fromTable: "a", fromColumn: "b_id", toTable: "b", toColumn: "id" };
    expect(errorsOf(JSON.stringify(base({ relationships: [r, r] }))).some((e) => /Duplicate relationship id "x"/.test(e.message))).toBe(true);
  });
  it("names the relationship id for a missing table", () => {
    const r = { id: "fk_3", fromTable: "a", fromColumn: "b_id", toTable: "ghost", toColumn: "id" };
    expect(errorsOf(JSON.stringify(base({ relationships: [r] }))).map((e) => e.message)).toContain('Relationship fk_3: table "ghost" not found');
  });
  it("names the relationship id for a missing column", () => {
    const r = { id: "fk_4", fromTable: "a", fromColumn: "nope", toTable: "b", toColumn: "id" };
    expect(errorsOf(JSON.stringify(base({ relationships: [r] }))).some((e) => e.message.startsWith("Relationship fk_4:") && e.message.includes('"nope"'))).toBe(true);
  });

  it("applies defaults", () => {
    const rels = [
      { id: "rel-1", fromTable: "a", fromColumn: "b_id", toTable: "b", toColumn: "id" },
      { fromTable: "a", fromColumn: "b_id", toTable: "b", toColumn: "id" },
      { fromTable: "a", fromColumn: "b_id", toTable: "b", toColumn: "id" },
    ];
    const s = okOf(JSON.stringify(base({ relationships: rels })));
    expect(s.tables[0]?.schema).toBe("public");
    expect(s.relationships.every((r) => r.status === "detected")).toBe(true);
    const ids = s.relationships.map((r) => r.id);
    expect(new Set(ids).size).toBe(3);
    expect(s.tables[0]?.columns[0]?.nullable).toBe(false);
    expect(s.tables[0]?.columns[1]?.nullable).toBe(true);
  });
  it("defaults omitted relationships to an empty array", () => {
    expect(okOf(JSON.stringify(base())).relationships).toEqual([]);
  });

  it("strips code fences", () => {
    expect(okOf("```json\n" + sampleText + "\n```").tables).toHaveLength(5);
  });
  it("unwraps a one-element array", () => {
    expect(okOf(`[${sampleText}]`).tables).toHaveLength(5);
  });
  it("unwraps a single-key wrapper", () => {
    expect(okOf(`{"json_build_object": ${sampleText}}`).tables).toHaveLength(5);
  });

  it("keeps table and column names exactly as given", () => {
    const s = okOf(JSON.stringify({ tables: [{ name: " Weird Name ", columns: [{ name: "ColÜmn-1 ", type: "int" }] }] }));
    expect(s.tables[0]?.name).toBe(" Weird Name ");
    expect(s.tables[0]?.columns[0]?.name).toBe("ColÜmn-1 ");
  });
});
