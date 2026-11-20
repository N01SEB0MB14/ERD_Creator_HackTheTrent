import { beforeEach, describe, expect, it } from "vitest";
import { useImportStore } from "@/store/importStore";
import { useSchemaStore } from "@/store/schemaStore";

const valid = JSON.stringify({ tables: [{ name: "only", columns: [{ name: "id", type: "int", primaryKey: true }] }] });

describe("import store", () => {
  beforeEach(() => {
    useSchemaStore.getState().resetToSample();
    useImportStore.setState({ rawText: "", errors: [] });
  });

  it("invalid text leaves the schema unchanged and sets errors", () => {
    const before = useSchemaStore.getState().schema;
    useImportStore.getState().submit("{ bad");
    expect(useSchemaStore.getState().schema).toBe(before);
    expect(useImportStore.getState().errors.length).toBeGreaterThan(0);
  });

  it("valid text updates the schema and clears the selection", () => {
    useSchemaStore.getState().selectTable("orders");
    useImportStore.getState().submit(valid);
    expect(useSchemaStore.getState().schema.tables.map((t) => t.name)).toEqual(["only"]);
    expect(useSchemaStore.getState().selectedTable).toBeNull();
    expect(useImportStore.getState().errors).toEqual([]);
  });

  it("resetToSample restores 5 tables", () => {
    useImportStore.getState().submit(valid);
    useSchemaStore.getState().resetToSample();
    expect(useSchemaStore.getState().schema.tables).toHaveLength(5);
  });
});
