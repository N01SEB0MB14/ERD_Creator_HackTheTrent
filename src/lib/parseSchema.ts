import { z } from "zod";
import type { Relationship, SchemaState } from "@/types/schema";

export type ParseError = { path: string; message: string };
export type ParseResult =
  | { ok: true; schema: SchemaState; warnings: string[] }
  | { ok: false; errors: ParseError[] };

export const MAX_BYTES = 2 * 1024 * 1024;

// Lenient input shapes. passthrough() keeps unknown keys so we can warn about them.
const refIn = z.object({
  table: z.string(),
  column: z.string().optional(),
  columns: z.array(z.string()).optional(),
}).passthrough();
const columnIn = z.object({
  name: z.string().min(1, "Column name is required"),
  type: z.string(),
  nullable: z.boolean().optional(),
  primaryKey: z.boolean().optional(),
  unique: z.boolean().optional(),
  references: refIn.optional(),
}).passthrough();
const fkIn = z.object({
  column: z.string().optional(),
  columns: z.array(z.string()).optional(),
  references: refIn,
}).passthrough();
const tableIn = z.object({
  name: z.string().min(1, "Table name is required"),
  schema: z.string().optional(),
  columns: z.array(columnIn).min(1, "A table needs at least one column"),
  primaryKey: z.array(z.string()).optional(),
  foreignKeys: z.array(fkIn).optional(),
  uniqueConstraints: z.array(z.object({ columns: z.array(z.string()) }).passthrough()).optional(),
}).passthrough();
const END_KINDS = ["exactly-one", "zero-or-one", "one-or-many", "zero-or-many"] as const;

type Card = NonNullable<Relationship["cardinality"]>;
// Keys are normalised spellings: lowercased, trimmed, runs of spaces/underscores/hyphens -> "-".
const CARD_SPELLINGS: Record<string, Card> = {
  "one-to-one": "one-to-one", "1:1": "one-to-one", "1-1": "one-to-one",
  "one-to-many": "one-to-many", "1:n": "one-to-many", "1:many": "one-to-many", "1-n": "one-to-many",
  "many-to-one": "one-to-many", "n:1": "one-to-many", "many:1": "one-to-many", "n-1": "one-to-many",
  "many-to-many": "many-to-many", "n:n": "many-to-many", "m:n": "many-to-many", "many:many": "many-to-many",
};
const REVERSED_SPELLINGS = new Set(["many-to-one", "n:1", "many:1", "n-1"]);
const normKey = (v: string) => v.trim().toLowerCase().replace(/[\s_-]+/g, "-");
/** Canonical cardinality for a known spelling, or undefined. */
export function normaliseCardinality(v: unknown): Card | undefined {
  return typeof v === "string" ? CARD_SPELLINGS[normKey(v)] : undefined;
}
const relIn = z.object({
  id: z.string().optional(),
  fromTable: z.string(),
  fromColumn: z.string(),
  toTable: z.string(),
  toColumn: z.string(),
  cardinality: z.preprocess(
    (v) => normaliseCardinality(v) ?? v,
    z.enum(["one-to-one", "one-to-many", "many-to-many"]).optional(),
  ),
  status: z.enum(["detected", "user-added"]).optional(),
  parentEnd: z.enum(END_KINDS).optional(),
  childEnd: z.enum(END_KINDS).optional(),
}).passthrough();
const schemaIn = z.object({
  tables: z.array(tableIn).min(1, "At least one table is required"),
  relationships: z.array(relIn).optional(),
});

// Recognised keys per object kind (used or intentionally ignored).
const KNOWN = {
  tables: ["name", "schema", "columns", "primaryKey", "foreignKeys", "uniqueConstraints"],
  columns: ["name", "type", "nullable", "primaryKey", "unique", "references", "default"],
  relationships: ["id", "fromTable", "fromColumn", "toTable", "toColumn", "cardinality", "status", "parentEnd", "childEnd"],
  "foreign keys": ["column", "columns", "references"],
} as const;
type Kind = keyof typeof KNOWN;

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

type Candidate = { fromTable: string; fromColumn: string; toTable: string; toColumn: string; cardinality: NonNullable<Relationship["cardinality"]> };

export function parseSchemaJson(text: string): ParseResult {
  if (!text || text.trim() === "") return fail("(input)", "Paste a schema first");
  if (new TextEncoder().encode(text).length > MAX_BYTES) return fail("(input)", "Input is larger than 2 MB");

  let raw: unknown;
  try {
    raw = JSON.parse(stripFences(text));
  } catch (e) {
    return fail("(input)", `Not valid JSON: ${e instanceof Error ? e.message : String(e)}`);
  }

  const input = unwrap(raw);
  // Count non-canonical cardinality spellings before validation rewrites them.
  const spellings = new Map<string, number>();
  const rawRels = (input as { relationships?: unknown } | null)?.relationships;
  if (Array.isArray(rawRels)) {
    for (const r of rawRels) {
      const v = (r as { cardinality?: unknown } | null)?.cardinality;
      if (typeof v === "string" && normaliseCardinality(v) && normaliseCardinality(v) !== v)
        spellings.set(v, (spellings.get(v) ?? 0) + 1);
    }
  }

  const parsed = schemaIn.safeParse(input);
  if (!parsed.success) {
    return { ok: false, errors: parsed.error.issues.map((i) => ({ path: formatPath(i.path), message: i.message })) };
  }

  const errors: ParseError[] = [];
  const { tables: tIn, relationships: rIn = [] } = parsed.data;

  // Unknown-key tracking: kind -> key -> count
  const unknown = new Map<Kind, Map<string, number>>();
  const scan = (kind: Kind, obj: Record<string, unknown>) => {
    const known: readonly string[] = KNOWN[kind];
    for (const k of Object.keys(obj)) {
      if (known.includes(k)) continue;
      const m = unknown.get(kind) ?? new Map<string, number>();
      m.set(k, (m.get(k) ?? 0) + 1);
      unknown.set(kind, m);
    }
  };

  const tables = tIn.map((t, i) => {
    scan("tables", t);
    const pkList = t.primaryKey ?? [];
    for (const pk of pkList) {
      if (!t.columns.some((c) => c.name === pk))
        errors.push({ path: `tables[${i}].primaryKey`, message: `Table "${t.name}": primaryKey column "${pk}" not found` });
    }
    return {
      schema: t.schema ?? "public",
      name: t.name,
      columns: t.columns.map((c) => {
        scan("columns", c);
        const isPk = c.primaryKey === true || pkList.includes(c.name);
        return {
          name: c.name,
          type: c.type,
          nullable: c.nullable ?? !isPk,
          ...(isPk ? { primaryKey: true } : c.primaryKey === false ? { primaryKey: false } : {}),
        };
      }),
    };
  });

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

  const byName = new Map(tables.map((t) => [t.name, t]));
  const hasCol = (tbl: string, col: string) => byName.get(tbl)?.columns.some((c) => c.name === col) ?? false;

  const taken = new Set(rIn.flatMap((r) => (r.id ? [r.id] : [])));
  let n = 0;
  const nextId = () => { let id: string; do id = `rel-${++n}`; while (taken.has(id)); taken.add(id); return id; };
  const pairKey = (r: { fromTable: string; fromColumn: string; toTable: string; toColumn: string }) =>
    `${r.fromTable}.${r.fromColumn}->${r.toTable}.${r.toColumn}`;

  // 1. Top-level relationships (unchanged behaviour)
  const seenRel = new Set<string>();
  const seenPairs = new Set<string>();
  const relationships: Relationship[] = [];
  rIn.forEach((r, i) => {
    scan("relationships", r);
    const id = r.id ?? nextId();
    const path = `relationships[${i}]`;
    if (seenRel.has(id)) errors.push({ path: `${path}.id`, message: `Duplicate relationship id "${id}"` });
    seenRel.add(id);
    for (const [side, tbl, col] of [["from", r.fromTable, r.fromColumn], ["to", r.toTable, r.toColumn]] as const) {
      if (!byName.has(tbl)) errors.push({ path: `${path}.${side}Table`, message: `Relationship ${id}: table "${tbl}" not found` });
      else if (!hasCol(tbl, col))
        errors.push({ path: `${path}.${side}Column`, message: `Relationship ${id}: column "${col}" not found in table "${tbl}"` });
    }
    seenPairs.add(pairKey(r));
    relationships.push({
      id,
      fromTable: r.fromTable, fromColumn: r.fromColumn, toTable: r.toTable, toColumn: r.toColumn,
      ...(r.cardinality ? { cardinality: r.cardinality } : {}),
      ...(r.parentEnd ? { parentEnd: r.parentEnd } : {}),
      ...(r.childEnd ? { childEnd: r.childEnd } : {}),
      status: r.status ?? "detected",
    });
  });

  // 2. Nested foreign keys, in table order then foreign key order.
  tIn.forEach((t, ti) => {
    const pkCols = tables[ti]?.columns.filter((c) => c.primaryKey).map((c) => c.name) ?? [];
    const isUniqueSingle = (col: string) =>
      t.columns.some((c) => c.name === col && c.unique === true) ||
      (t.uniqueConstraints ?? []).some((u) => u.columns.length === 1 && u.columns[0] === col) ||
      (pkCols.length === 1 && pkCols[0] === col);

    const candidates: { path: string; c: Candidate }[] = [];
    const addPairs = (path: string, from: string[], ref: z.infer<typeof refIn>) => {
      const to = ref.columns ?? (ref.column !== undefined ? [ref.column] : []);
      if (from.length === 0 || from.length !== to.length) {
        errors.push({ path, message: `Foreign key on "${t.name}": ${from.length} column(s) but ${to.length} referenced column(s)` });
        return;
      }
      const card: Candidate["cardinality"] = from.length === 1 && isUniqueSingle(from[0] as string) ? "one-to-one" : "one-to-many";
      from.forEach((f, k) => candidates.push({ path, c: { fromTable: t.name, fromColumn: f, toTable: ref.table, toColumn: to[k] as string, cardinality: card } }));
    };

    (t.foreignKeys ?? []).forEach((fk, fi) => {
      scan("foreign keys", fk);
      const from = fk.columns ?? (fk.column !== undefined ? [fk.column] : []);
      addPairs(`tables[${ti}].foreignKeys[${fi}]`, from, fk.references);
    });
    t.columns.forEach((c, ci) => {
      if (c.references) addPairs(`tables[${ti}].columns[${ci}].references`, [c.name], c.references);
    });

    for (const { path, c } of candidates) {
      const label = `Foreign key ${c.fromTable}.${c.fromColumn}`;
      let bad = false;
      if (!hasCol(c.fromTable, c.fromColumn)) { errors.push({ path, message: `${label}: column "${c.fromColumn}" not found in table "${c.fromTable}"` }); bad = true; }
      if (!byName.has(c.toTable)) { errors.push({ path, message: `${label}: table "${c.toTable}" not found` }); bad = true; }
      else if (!hasCol(c.toTable, c.toColumn)) { errors.push({ path, message: `${label}: column "${c.toColumn}" not found in table "${c.toTable}"` }); bad = true; }
      if (bad || seenPairs.has(pairKey(c))) continue;
      seenPairs.add(pairKey(c));
      relationships.push({ id: nextId(), ...c, cardinality: c.cardinality, status: "detected" });
    }
  });

  if (errors.length) return { ok: false, errors };

  const warnings: string[] = [];
  for (const [kind, keys] of unknown) {
    for (const [key, count] of keys) {
      const noun = count === 1 ? kind.replace(/s$/, "") : kind;
      warnings.push(`Ignored unrecognised field "${key}" (on ${count} ${noun})`);
    }
  }
  for (const [v, count] of spellings) {
    const note = REVERSED_SPELLINGS.has(normKey(v)) ? " (fromTable is the many side)" : "";
    warnings.push(`Read cardinality "${v}" as ${normaliseCardinality(v)}${note} on ${count} relationship${count === 1 ? "" : "s"}`);
  }
  const isPk = (tbl: string, col: string) => byName.get(tbl)?.columns.some((c) => c.name === col && c.primaryKey === true) ?? false;
  for (const r of relationships.slice(0, rIn.length)) {
    if (isPk(r.fromTable, r.fromColumn) && !isPk(r.toTable, r.toColumn))
      warnings.push(`Relationship ${r.id}: fromTable should be the table holding the foreign key. ${r.fromTable}.${r.fromColumn} -> ${r.toTable}.${r.toColumn} looks reversed.`);
  }
  if (tables.length >= 2 && relationships.length === 0)
    warnings.push('No relationships found. Add a "relationships" array, or "foreignKeys" on each table.');

  return { ok: true, schema: { tables, relationships }, warnings };
}
