import { beforeEach, describe, expect, it } from "vitest";
import { sampleSchema } from "@/data/sampleSchema";
import { isCanvasKeyTarget } from "@/lib/deleteKey";
import { useSchemaStore } from "@/store/schemaStore";

const st = () => useSchemaStore.getState();
const v = () => st().layoutVersion;

describe("layoutVersion", () => {
  beforeEach(() => st().resetToSample());

  it("setSchema increments it", () => {
    const before = v();
    st().setSchema(sampleSchema);
    expect(v()).toBe(before + 1);
  });

  it("resetToSample increments it", () => {
    const before = v();
    st().resetToSample();
    expect(v()).toBe(before + 1);
  });

  it("relationship and nullable edits leave it unchanged", () => {
    const before = v();
    const id = st().addRelationship({ fromTable: "order_notes", fromColumn: "note_id", toTable: "customers", toColumn: "customer_id" });
    expect(id).not.toBeNull();
    st().updateRelationship(id!, { cardinality: "one-to-one" });
    st().setColumnNullable("orders", "customer_id", true);
    st().removeRelationship(id!);
    expect(v()).toBe(before);
  });
});

describe("isCanvasKeyTarget", () => {
  it("allows body and elements inside .react-flow, refuses buttons and textareas", () => {
    const flow = document.createElement("div");
    flow.className = "react-flow";
    const inner = document.createElement("div");
    flow.appendChild(inner);
    const button = document.createElement("button");
    const textarea = document.createElement("textarea");
    document.body.append(flow, button, textarea);
    expect(isCanvasKeyTarget(document.body)).toBe(true);
    expect(isCanvasKeyTarget(inner)).toBe(true);
    expect(isCanvasKeyTarget(button)).toBe(false);
    expect(isCanvasKeyTarget(textarea)).toBe(false);
  });
});
