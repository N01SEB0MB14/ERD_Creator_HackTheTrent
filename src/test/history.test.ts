import { beforeEach, describe, expect, it } from "vitest";
import { sampleSchema } from "@/data/sampleSchema";
import { historyShortcut } from "@/lib/history";
import { HISTORY_LIMIT, useSchemaStore } from "@/store/schemaStore";

const st = () => useSchemaStore.getState();
const col = (t: string, c: string) => st().schema.tables.find((x) => x.name === t)!.columns.find((x) => x.name === c)!;
const newRel = { fromTable: "order_notes", fromColumn: "note_id", toTable: "customers", toColumn: "customer_id" };

describe("undo / redo", () => {
  beforeEach(() => st().resetToSample());

  it("add then undo restores, redo re-applies", () => {
    const before = st().schema;
    const id = st().addRelationship(newRel)!;
    const after = st().schema;
    st().undo();
    expect(st().schema).toBe(before);
    st().redo();
    expect(st().schema).toBe(after);
    expect(st().schema.relationships.some((r) => r.id === id)).toBe(true);
  });

  it("undo after remove restores relationship and status", () => {
    st().removeRelationship("r1");
    expect(st().schema.relationships.find((r) => r.id === "r1")).toBeUndefined();
    st().undo();
    expect(st().schema.relationships.find((r) => r.id === "r1")?.status).toBe("detected");
  });

  it("parentEnd update is one undo step", () => {
    expect(col("order_notes", "order_id").nullable).toBe(true);
    st().updateRelationship("r4", { parentEnd: "exactly-one" });
    expect(col("order_notes", "order_id").nullable).toBe(false);
    expect(st().past.length).toBe(1);
    st().undo();
    expect(col("order_notes", "order_id").nullable).toBe(true);
    expect(st().schema.relationships.find((r) => r.id === "r4")?.parentEnd).toBeUndefined();
    expect(st().canUndo).toBe(false);
  });

  it("no-op edits create no history", () => {
    st().addRelationship({ ...newRel, toTable: "ghost" });
    st().setColumnNullable("order_notes", "order_id", true);
    st().updateRelationship("r1", { cardinality: "one-to-many" });
    expect(st().past.length).toBe(0);
  });

  it("new edit after undo clears redo", () => {
    st().addRelationship(newRel);
    st().undo();
    expect(st().canRedo).toBe(true);
    st().removeRelationship("r1");
    expect(st().future.length).toBe(0);
    expect(st().canRedo).toBe(false);
  });

  it("setSchema clears history", () => {
    st().addRelationship(newRel);
    st().undo();
    st().setSchema(sampleSchema);
    expect(st().past.length + st().future.length).toBe(0);
  });

  it("undo/redo never change layoutVersion", () => {
    st().addRelationship(newRel);
    const v = st().layoutVersion;
    st().undo();
    st().redo();
    expect(st().layoutVersion).toBe(v);
  });

  it("history is capped at 50", () => {
    for (let i = 0; i < 60; i++) st().setColumnNullable("order_notes", "body", i % 2 === 0 ? false : true);
    expect(st().past.length).toBe(HISTORY_LIMIT);
  });

  it("undo clears a vanished relationship selection, keeps table", () => {
    const id = st().addRelationship(newRel)!;
    st().selectRelationship(id);
    st().undo();
    expect(st().selectedRelationshipId).toBeNull();
  });

  it("shortcut mapping", () => {
    const e = { key: "z", ctrlKey: true, metaKey: false, shiftKey: false };
    expect(historyShortcut(e)).toBe("undo");
    expect(historyShortcut({ ...e, shiftKey: true, key: "Z" })).toBe("redo");
    expect(historyShortcut({ ...e, key: "y" })).toBe("redo");
    expect(historyShortcut({ ...e, ctrlKey: false })).toBeNull();
  });
});
