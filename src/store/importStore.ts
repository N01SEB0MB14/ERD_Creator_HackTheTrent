import { toast } from "sonner";
import { create } from "zustand";
import { parseSchemaJson, type ParseError } from "@/lib/parseSchema";
import { useSchemaStore } from "./schemaStore";

// UI state for the import flow only. Schema data lives in useSchemaStore.
type ImportStore = {
  rawText: string;
  errors: ParseError[];
  warnings: string[];
  setRawText: (text: string) => void;
  setErrors: (errors: ParseError[]) => void;
  submit: (text?: string) => boolean;
};

export const useImportStore = create<ImportStore>((set, get) => ({
  rawText: "",
  errors: [],
  warnings: [],
  setRawText: (rawText) => set({ rawText, errors: [], warnings: [] }),
  setErrors: (errors) => set({ errors, warnings: [] }),
  submit: (text) => {
    const result = parseSchemaJson(text ?? get().rawText);
    if (!result.ok) {
      set({ errors: result.errors, warnings: [] });
      return false;
    }
    useSchemaStore.getState().setSchema(result.schema);
    set({ errors: [], warnings: result.warnings });
    const { tables, relationships } = result.schema;
    const msg = `Loaded ${tables.length} tables and ${relationships.length} relationships`;
    if (result.warnings.length) toast.warning(msg);
    else toast.success(msg);
    return true;
  },
}));
