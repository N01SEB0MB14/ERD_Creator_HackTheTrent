import { create } from "zustand";
import { sampleSchema } from "@/data/sampleSchema";
import type { Relationship, SchemaState } from "@/types/schema";

export type NewRelationship = Pick<Relationship, "fromTable" | "fromColumn" | "toTable" | "toColumn">;

// D1 Schema state: the single source of truth. Components read only from here.
export type SchemaStore = {
  schema: SchemaState;
  selectedTable: string | null;
  selectedRelationshipId: string | null;
  /** Bumped by explicit loads (setSchema, resetToSample); the canvas re-layouts when it changes. */
  layoutVersion: number;
  setSchema: (schema: SchemaState) => void;
  selectTable: (name: string | null) => void;
  selectRelationship: (id: string | null) => void;
  resetToSample: () => void;
  addRelationship: (rel: NewRelationship) => string | null;
  removeRelationship: (id: string) => void;
  updateRelationship: (id: string, patch: Pick<Relationship, "cardinality">) => void;
  setColumnNullable: (table: string, column: string, nullable: boolean) => void;
};

const hasColumn = (s: SchemaState, table: string, column: string) =>
  s.tables.some((t) => t.name === table && t.columns.some((c) => c.name === column));

export const isDuplicateRelationship = (s: SchemaState, r: NewRelationship) =>
  s.relationships.some(
    (x) => x.fromTable === r.fromTable && x.fromColumn === r.fromColumn && x.toTable === r.toTable && x.toColumn === r.toColumn,
  );

function nextRelId(s: SchemaState) {
  const taken = new Set(s.relationships.map((r) => r.id));
  let n = 1;
  while (taken.has(`rel-${n}`)) n++;
  return `rel-${n}`;
}

const cleared = { selectedTable: null, selectedRelationshipId: null };

export const useSchemaStore = create<SchemaStore>((set, get) => ({
  schema: sampleSchema,
  ...cleared,
  layoutVersion: 0,
  setSchema: (schema) => set((s) => ({ schema, ...cleared, layoutVersion: s.layoutVersion + 1 })),
  selectTable: (name) => set({ selectedTable: name, selectedRelationshipId: null }),
  selectRelationship: (id) => set({ selectedRelationshipId: id, selectedTable: null }),
  resetToSample: () => set((s) => ({ schema: sampleSchema, ...cleared, layoutVersion: s.layoutVersion + 1 })),

  addRelationship: (rel) => {
    const { schema } = get();
    if (!hasColumn(schema, rel.fromTable, rel.fromColumn) || !hasColumn(schema, rel.toTable, rel.toColumn)) return null;
    if (isDuplicateRelationship(schema, rel)) return null;
    const id = nextRelId(schema);
    const created: Relationship = { id, ...rel, cardinality: "one-to-many", status: "user-added" };
    set({ schema: { ...schema, relationships: [...schema.relationships, created] } });
    return id;
  },

  removeRelationship: (id) =>
    set((s) => ({
      schema: { ...s.schema, relationships: s.schema.relationships.filter((r) => r.id !== id) },
      selectedRelationshipId: null,
    })),

  updateRelationship: (id, { cardinality }) =>
    set((s) => ({
      schema: {
        ...s.schema,
        relationships: s.schema.relationships.map((r) => {
          if (r.id !== id) return r;
          const { cardinality: _old, ...rest } = r;
          return cardinality ? { ...rest, cardinality } : rest;
        }),
      },
    })),

  setColumnNullable: (table, column, nullable) =>
    set((s) => ({
      schema: {
        ...s.schema,
        tables: s.schema.tables.map((t) =>
          t.name !== table ? t : { ...t, columns: t.columns.map((c) => (c.name === column ? { ...c, nullable } : c)) },
        ),
      },
    })),
}));
