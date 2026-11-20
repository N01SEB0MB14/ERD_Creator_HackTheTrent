import { describe, expect, it } from "vitest";
import university from "./fixtures/university.json";
import { parseSchemaJson } from "@/lib/parseSchema";

const ok = (v: unknown) => {
  const r = parseSchemaJson(typeof v === "string" ? v : JSON.stringify(v));
  if (!r.ok) throw new Error(JSON.stringify(r.errors));
  return r;
};
const errs = (v: unknown) => {
  const r = parseSchemaJson(JSON.stringify(v));
  return r.ok ? [] : r.errors.map((e) => e.message);
};
const pairs = (rels: { fromTable: string; fromColumn: string; toTable: string; toColumn: string }[]) =>
  rels.map((r) => `${r.fromTable}.${r.fromColumn} -> ${r.toTable}.${r.toColumn}`);

const parent = { name: "p", columns: [{ name: "id", type: "int", primaryKey: true }, { name: "k2", type: "int" }] };
const child = (extra: object, cols: object[] = [{ name: "cid", type: "int", primaryKey: true }, { name: "pid", type: "int" }]) => ({ name: "c", columns: cols, ...extra });
const fk = { column: "pid", references: { table: "p", column: "id" } };

describe("nested foreign keys", () => {
  it("parses the university fixture into 6 one-to-many relationships with no warnings", () => {
    const r = ok(university);
    expect(r.schema.tables).toHaveLength(5);
    expect(pairs(r.schema.relationships)).toEqual([
      "students.department_id -> departments.department_id",
      "lecturers.department_id -> departments.department_id",
      "courses.department_id -> departments.department_id",
      "courses.lecturer_id -> lecturers.lecturer_id",
      "enrollments.student_id -> students.student_id",
      "enrollments.course_id -> courses.course_id",
    ]);
    expect(r.schema.relationships.every((x) => x.cardinality === "one-to-many")).toBe(true);
    expect(r.warnings).toEqual([]);
  });

  it("table-level primaryKey marks the column PK and not nullable", () => {
    const r = ok({ tables: [{ name: "t", columns: [{ name: "id", type: "int" }], primaryKey: ["id"] }] });
    expect(r.schema.tables[0]?.columns[0]).toMatchObject({ primaryKey: true, nullable: false });
  });
  it("unknown primaryKey column is an error", () => {
    expect(errs({ tables: [{ name: "x", columns: [{ name: "id", type: "int" }], primaryKey: ["y"] }] }))
      .toContain('Table "x": primaryKey column "y" not found');
  });

  it("composite foreign key pairs columns by index", () => {
    const r = ok({ tables: [parent, child({ foreignKeys: [{ columns: ["cid", "pid"], references: { table: "p", columns: ["id", "k2"] } }] })] });
    expect(pairs(r.schema.relationships)).toEqual(["c.cid -> p.id", "c.pid -> p.k2"]);
    expect(r.schema.relationships.every((x) => x.cardinality === "one-to-many")).toBe(true);
  });
  it("composite foreign key with mismatched lengths is an error", () => {
    expect(errs({ tables: [parent, child({ foreignKeys: [{ columns: ["cid", "pid"], references: { table: "p", columns: ["id"] } }] })] }).length).toBeGreaterThan(0);
  });

  it("column-level references becomes a relationship", () => {
    const r = ok({ tables: [parent, child({}, [{ name: "cid", type: "int", primaryKey: true }, { name: "pid", type: "int", references: { table: "p", column: "id" } }])] });
    expect(pairs(r.schema.relationships)).toEqual(["c.pid -> p.id"]);
  });

  it("unique FK column becomes one-to-one", () => {
    const r = ok({ tables: [parent, child({ foreignKeys: [fk] }, [{ name: "cid", type: "int", primaryKey: true }, { name: "pid", type: "int", unique: true }])] });
    expect(r.schema.relationships[0]?.cardinality).toBe("one-to-one");
  });
  it("sole PK column FK becomes one-to-one", () => {
    const r = ok({ tables: [parent, child({ foreignKeys: [{ column: "cid", references: { table: "p", column: "id" } }] })] });
    expect(r.schema.relationships[0]?.cardinality).toBe("one-to-one");
  });
  it("FK alone in a unique constraint becomes one-to-one", () => {
    const r = ok({ tables: [parent, child({ foreignKeys: [fk], uniqueConstraints: [{ columns: ["pid"] }] })] });
    expect(r.schema.relationships[0]?.cardinality).toBe("one-to-one");
  });
  it("composite unique constraint does not make it one-to-one", () => {
    const r = ok({ tables: [parent, child({ foreignKeys: [fk], uniqueConstraints: [{ columns: ["pid", "cid"] }] })] });
    expect(r.schema.relationships[0]?.cardinality).toBe("one-to-many");
  });

  it("nested FK duplicating a top-level relationship yields one", () => {
    const r = ok({
      tables: [parent, child({ foreignKeys: [fk] })],
      relationships: [{ id: "top", fromTable: "c", fromColumn: "pid", toTable: "p", toColumn: "id" }],
    });
    expect(r.schema.relationships.map((x) => x.id)).toEqual(["top"]);
  });

  it("reports FK to missing table or column", () => {
    const t = { name: "students", columns: [{ name: "department_id", type: "int" }] };
    expect(errs({ tables: [{ ...t, foreignKeys: [{ column: "department_id", references: { table: "ghost", column: "id" } }] }] }))
      .toContain('Foreign key students.department_id: table "ghost" not found');
    expect(errs({ tables: [{ name: "departments", columns: [{ name: "id", type: "int" }] }, { ...t, foreignKeys: [{ column: "department_id", references: { table: "departments", column: "x" } }] }] }))
      .toContain('Foreign key students.department_id: column "x" not found in table "departments"');
  });

  it("warns about unrecognised keys but not recognised ones", () => {
    const r = ok({ tables: [
      { name: "a", indexes: [], columns: [{ name: "id", type: "int", default: 1 }] },
      { name: "b", indexes: [], columns: [{ name: "id", type: "int" }] },
    ], relationships: [{ fromTable: "a", fromColumn: "id", toTable: "b", toColumn: "id" }] });
    expect(r.warnings).toEqual(['Ignored unrecognised field "indexes" (on 2 tables)']);
  });

  it("warns when 2+ tables have no relationships", () => {
    const r = ok({ tables: [parent, child({})] });
    expect(r.warnings.some((w) => w.startsWith("No relationships found"))).toBe(true);
  });

  it("never alters names", () => {
    const r = ok({ tables: [{ name: "Mixed Case ", columns: [{ name: " Spaced", type: "int" }], primaryKey: [" Spaced"] }] });
    expect(r.schema.tables[0]?.name).toBe("Mixed Case ");
    expect(r.schema.tables[0]?.columns[0]?.name).toBe(" Spaced");
  });
});
