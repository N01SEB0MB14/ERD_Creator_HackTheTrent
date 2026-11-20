import { create } from "zustand";
import { sampleSchema } from "@/data/sampleSchema";
import type { SchemaState } from "@/types/schema";

// D1 Schema state: the single source of truth. Components read only from here.
export type SchemaStore = {
  schema: SchemaState;
  selectedTable: string | null;
  setSchema: (schema: SchemaState) => void;
  selectTable: (name: string | null) => void;
  resetToSample: () => void;
};

export const useSchemaStore = create<SchemaStore>((set) => ({
  schema: sampleSchema,
  selectedTable: null,
  setSchema: (schema) => set({ schema, selectedTable: null }),
  selectTable: (name) => set({ selectedTable: name }),
  resetToSample: () => set({ schema: sampleSchema, selectedTable: null }),
}));
