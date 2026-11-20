import { z } from "zod";
import type { Relationship, SchemaState } from "@/types/schema";

export type ParseError = { path: string; message: string };
export type ParseResult = { ok: true; schema: SchemaState } | { ok: false; errors: ParseError[] };

export const MAX_BYTES = 2 * 1024 * 1024;

const columnIn = z.object({
  name: z.string().min(1, "Column name is required"),
  type: z.string(),
  nullable: z.boolean().optional(),
  primaryKey: z.boolean().optional(),
});
const tableIn = z.object({
  name: z.string().min(1, "Table name is required"),
  schema: z.string().optional(),
  columns: z.array(columnIn).min(1, "A table needs at least one column"),
});
const relIn = z.object({
  id: z.string().optional(),
  fromTable: z.string(),
  fromColumn: z.string(),
  toTable: z.string(),
  toColumn: z.string(),
  cardinality: z.enum(["one-to-one", "one-to-many", "many-to-many"]).optional(),
  status: z.enum(["detected", "user-added"]).optional(),
});
const schemaIn = z.object({
  tables: z.array(tableIn).min(1, "At least one table is required"),
  relationships: z.array(relIn).optional(),
});

export function formatPath(path: (string | number)[]): string {
  return path.reduce<string>((acc, p) => (typeof p === "number" ? `${acc}[${p}]` : acc ? `${acc}.${p}` : p), "") || "(root)";
}

const fail = (path: string, message: string): ParseResult => ({ ok: false, errors: [{ path, message }] });
const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

function unwrap(value: unknown): unknown {
  let v = value;
  if (Array.isArray(v) && v.length === 1) v = v[0];
  if (isObj(v) && !("tables" in v)) {
    const keys = Object.keys(v);
    const only = keys.length === 1 ? v[keys[0] as string] : undefined;
    if (isObj(only) && "tables" in only) v = only;
  }
  return v;
}

function stripFences(text: string): string {
  const t = text.replace(/^\uFEFF/, "").trim();
  const m = t.match(/^```[a-zA-Z]*\s*\n?([\s\S]*?)\n?```$/);
  return (m ? (m[1] ?? "") : t).trim();
}

export function parseSchemaJson(text: string): ParseResult {
  if (!text || text.trim() === "") return fail("(input)", "Paste a schema first");
  if (new TextEncoder().encode(text).length > MAX_BYTES) return fail("(input)", "Input is larger than 2 MB");

  let raw: unknown;
  try {
    raw = JSON.parse(stripFences(text));
  } catch (e) {
    return fail("(input)", `Not valid JSON: ${e instanceof Error ? e.message : String(e)}`);
  }

  const parsed = schemaIn.safeParse(unwrap(raw));
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((i) => ({ path: formatPath(i.path), message: i.message })) };
  }

  const errors: ParseError[] = [];
  const { tables: tIn, relationships: rIn = [] } = parsed.data;

  const tables = tIn.map((t) => ({
    schema: t.schema ?? "public",
    name: t.name,
    columns: t.columns.map((c) => ({
      name: c.name,
      type: c.type,
      nullable: c.nullable ?? !c.primaryKey,
      ...(c.primaryKey !== undefined ? { primaryKey: c.primaryKey } : {}),
    })),
  }));

  const seenTables = new Set<string>();
  tables.forEach((t, i) => {
    if (seenTables.has(t.name)) errors.push({ path: `tables[${i}].name`, message: `Duplicate table name "${t.name}"` });
    seenTables.add(t.name);
    const seenCols = new Set<string>();
    t.columns.forEach((c, j) => {
      if (seenCols.has(c.name)) errors.push({ path: `tables[${i}].columns[${j}].name`, message: `Duplicate column "${c.name}" in table "${t.name}"` });
      seenCols.add(c.name);
    });
  });

  const taken = new Set(rIn.flatMap((r) => (r.id ? [r.id] : [])));
  let n = 0;
  const nextId = () => { let id: string; do id = `rel-${++n}`; while (taken.has(id)); taken.add(id); return id; };

  const byName = new Map(tables.map((t) => [t.name, t]));
  const seenRel = new Set<string>();
  const relationships: Relationship[] = rIn.map((r, i) => {
    const id = r.id ?? nextId();
    const path = `relationships[${i}]`;
    if (seenRel.has(id)) errors.push({ path: `${path}.id`, message: `Duplicate relationship id "${id}"` });
    seenRel.add(id);
    for (const [side, tbl, col] of [["from", r.fromTable, r.fromColumn], ["to", r.toTable, r.toColumn]] as const) {
      const t = byName.get(tbl);
      if (!t) errors.push({ path: `${path}.${side}Table`, message: `Relationship ${id}: table "${tbl}" not found` });
      else if (!t.columns.some((c) => c.name === col))
        errors.push({ path: `${path}.${side}Column`, message: `Relationship ${id}: column "${col}" not found in table "${tbl}"` });
    }
    return {
      id,
      fromTable: r.fromTable, fromColumn: r.fromColumn, toTable: r.toTable, toColumn: r.toColumn,
      ...(r.cardinality ? { cardinality: r.cardinality } : {}),
      status: r.status ?? "detected",
    };
  });

  return errors.length ? { ok: false, errors } : { ok: true, schema: { tables, relationships } };
}
