import { toast } from "sonner";
import { create } from "zustand";
import { parseSchemaJson, type ParseError } from "@/lib/parseSchema";
import { useSchemaStore } from "./schemaStore";

// UI state for the import flow only. Schema data lives in useSchemaStore.
type ImportStore = {
  rawText: string;
  errors: ParseError[];
  setRawText: (text: string) => void;
  setErrors: (errors: ParseError[]) => void;
  submit: (text?: string) => boolean;
};

export const useImportStore = create<ImportStore>((set, get) => ({
  rawText: "",
  errors: [],
  setRawText: (rawText) => set({ rawText, errors: [] }),
  setErrors: (errors) => set({ errors }),
  submit: (text) => {
    const result = parseSchemaJson(text ?? get().rawText);
    if (!result.ok) {
      set({ errors: result.errors });
      return false;
    }
    useSchemaStore.getState().setSchema(result.schema);
    set({ errors: [] });
    const { tables, relationships } = result.schema;
    toast.success(`Loaded ${tables.length} tables and ${relationships.length} relationships`);
    return true;
  },
}));
