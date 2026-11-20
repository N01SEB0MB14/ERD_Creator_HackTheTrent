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
  past: SchemaState[];
  future: SchemaState[];
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
};

export const HISTORY_LIMIT = 50;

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

/** Pure: set one column's nullable flag. Returns the same object when nothing changes. */
export function withColumnNullable(s: SchemaState, table: string, column: string, nullable: boolean): SchemaState {
  const col = s.tables.find((t) => t.name === table)?.columns.find((c) => c.name === column);
  if (!col || col.nullable === nullable) return s;
  return {
    ...s,
    tables: s.tables.map((t) =>
      t.name !== table ? t : { ...t, columns: t.columns.map((c) => (c.name === column ? { ...c, nullable } : c)) },
    ),
  };
}

const cap = (stack: SchemaState[]) => (stack.length > HISTORY_LIMIT ? stack.slice(stack.length - HISTORY_LIMIT) : stack);
const emptyHistory = { past: [] as SchemaState[], future: [] as SchemaState[], canUndo: false, canRedo: false };
const cleared = { selectedTable: null, selectedRelationshipId: null };

export const useSchemaStore = create<SchemaStore>((set, get) => {
  /** Apply an edit as one history step; no-op when the schema is unchanged. */
  const commit = (next: SchemaState, extra: Partial<SchemaStore> = {}) => {
    const { schema, past } = get();
    if (next === schema) return;
    const p = cap([...past, schema]);
    set({ schema: next, past: p, future: [], canUndo: true, canRedo: false, ...extra });
  };
  const keepSelection = (schema: SchemaState, id: string | null) =>
    id && schema.relationships.some((r) => r.id === id) ? id : null;

  return {
    schema: sampleSchema,
    ...cleared,
    ...emptyHistory,
    layoutVersion: 0,
    setSchema: (schema) => set((s) => ({ schema, ...cleared, ...emptyHistory, layoutVersion: s.layoutVersion + 1 })),
    selectTable: (name) => set({ selectedTable: name, selectedRelationshipId: null }),
    selectRelationship: (id) => set({ selectedRelationshipId: id, selectedTable: null }),
    resetToSample: () => set((s) => ({ schema: sampleSchema, ...cleared, ...emptyHistory, layoutVersion: s.layoutVersion + 1 })),

    addRelationship: (rel) => {
      const { schema } = get();
      if (!hasColumn(schema, rel.fromTable, rel.fromColumn) || !hasColumn(schema, rel.toTable, rel.toColumn)) return null;
      if (isDuplicateRelationship(schema, rel)) return null;
      const id = nextRelId(schema);
      const created: Relationship = { id, ...rel, cardinality: "one-to-many", status: "user-added" };
      commit({ ...schema, relationships: [...schema.relationships, created] });
      return id;
    },

    removeRelationship: (id) => {
      const { schema } = get();
      if (!schema.relationships.some((r) => r.id === id)) return;
      commit({ ...schema, relationships: schema.relationships.filter((r) => r.id !== id) }, { selectedRelationshipId: null });
    },

    updateRelationship: (id, patch) => {
      const { schema } = get();
      const rel = schema.relationships.find((r) => r.id === id);
      if (!rel) return;
      let next: Relationship = { ...rel };
      if ("cardinality" in patch) {
        const { cardinality: _old, ...rest } = next;
        next = patch.cardinality ? { ...rest, cardinality: patch.cardinality } : rest;
      }
      if (patch.parentEnd) next.parentEnd = patch.parentEnd;
      if (patch.childEnd) next.childEnd = patch.childEnd; // status is never changed by an edit
      const relChanged =
        next.cardinality !== rel.cardinality || next.parentEnd !== rel.parentEnd || next.childEnd !== rel.childEnd;
      let out: SchemaState = relChanged
        ? { ...schema, relationships: schema.relationships.map((r) => (r.id === id ? next : r)) }
        : schema;
      // Keep the FK column in sync with the parent end's minimum (a PK column always stays not null).
      if (patch.parentEnd) {
        const fk = schema.tables.find((t) => t.name === rel.fromTable)?.columns.find((c) => c.name === rel.fromColumn);
        const nullable = !endMinIsOne(patch.parentEnd) && fk?.primaryKey !== true;
        out = withColumnNullable(out, rel.fromTable, rel.fromColumn, nullable);
      }
      commit(out);
    },

    setColumnNullable: (table, column, nullable) => commit(withColumnNullable(get().schema, table, column, nullable)),

    undo: () => {
      const { past, future, schema, selectedRelationshipId } = get();
      const prev = past[past.length - 1];
      if (!prev) return;
      const p = past.slice(0, -1);
      const f = cap([...future, schema]);
      set({ schema: prev, past: p, future: f, canUndo: p.length > 0, canRedo: true,
        selectedRelationshipId: keepSelection(prev, selectedRelationshipId) });
    },
    redo: () => {
      const { past, future, schema, selectedRelationshipId } = get();
      const nxt = future[future.length - 1];
      if (!nxt) return;
      const f = future.slice(0, -1);
      const p = cap([...past, schema]);
      set({ schema: nxt, past: p, future: f, canUndo: true, canRedo: f.length > 0,
        selectedRelationshipId: keepSelection(nxt, selectedRelationshipId) });
    },
  };
});
