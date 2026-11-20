import type { SchemaState } from "@/types/schema";

export const EXPORT_FILENAME = "schemamap-schema.json";

/** Pure: the schema as importer-readable JSON (two top-level keys, trailing newline). */
export function serializeSchema(schema: SchemaState): string {
  const tables = schema.tables.map((t) => ({
    schema: t.schema,
    name: t.name,
    columns: t.columns.map((c) => ({
      name: c.name,
      type: c.type,
      nullable: c.nullable,
      ...(c.primaryKey === true ? { primaryKey: true } : {}),
    })),
  }));
  const relationships = schema.relationships.map((r) => ({
    id: r.id,
    fromTable: r.fromTable,
    fromColumn: r.fromColumn,
    toTable: r.toTable,
    toColumn: r.toColumn,
    status: r.status,
    ...(r.cardinality ? { cardinality: r.cardinality } : {}),
    ...(r.parentEnd ? { parentEnd: r.parentEnd } : {}),
    ...(r.childEnd ? { childEnd: r.childEnd } : {}),
  }));
  return JSON.stringify({ tables, relationships }, null, 2) + "\n";
}

/** Client-side download of the current schema (blob + temporary anchor). */
export function downloadSchemaJson(schema: SchemaState, filename: string = EXPORT_FILENAME) {
  const blob = new Blob([serializeSchema(schema)], { type: "application/json;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}
