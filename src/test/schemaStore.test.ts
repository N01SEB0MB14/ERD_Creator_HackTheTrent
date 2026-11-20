import { describe, expect, it } from "vitest";
import { useSchemaStore } from "@/store/schemaStore";

describe("schema store", () => {
  it("starts with 4 tables and 3 relationships", () => {
    const { schema } = useSchemaStore.getState();
    expect(schema.tables).toHaveLength(4);
    expect(schema.relationships).toHaveLength(3);
  });
  it("selects and deselects a table", () => {
    useSchemaStore.getState().selectTable("orders");
    expect(useSchemaStore.getState().selectedTable).toBe("orders");
    useSchemaStore.getState().selectTable(null);
    expect(useSchemaStore.getState().selectedTable).toBeNull();
  });
});
