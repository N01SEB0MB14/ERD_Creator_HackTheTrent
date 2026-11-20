import { create } from "zustand";
import { sampleSchema } from "@/data/sampleSchema";
import { endMinIsOne } from "@/lib/graph";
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
  updateRelationship: (id: string, patch: Partial<Pick<Relationship, "cardinality" | "parentEnd" | "childEnd">>) => void;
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

  updateRelationship: (id, patch) => {
    const rel = get().schema.relationships.find((r) => r.id === id);
    if (!rel) return;
    set((s) => ({
      schema: {
        ...s.schema,
        relationships: s.schema.relationships.map((r) => {
          if (r.id !== id) return r;
          let next: Relationship = { ...r };
          if ("cardinality" in patch) {
            const { cardinality: _old, ...rest } = next;
            next = patch.cardinality ? { ...rest, cardinality: patch.cardinality } : rest;
          }
          if (patch.parentEnd) next.parentEnd = patch.parentEnd;
          if (patch.childEnd) next.childEnd = patch.childEnd;
          return next; // status is never changed by an edit
        }),
      },
    }));
    // Keep the FK column in sync with the parent end's minimum (a PK column always stays not null).
    if (patch.parentEnd) {
      const fk = get().schema.tables.find((t) => t.name === rel.fromTable)?.columns.find((c) => c.name === rel.fromColumn);
      const nullable = !endMinIsOne(patch.parentEnd) && fk?.primaryKey !== true;
      get().setColumnNullable(rel.fromTable, rel.fromColumn, nullable);
    }
  },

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
