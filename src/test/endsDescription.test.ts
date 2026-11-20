import { describe, expect, it } from "vitest";
import { sampleSchema } from "@/data/sampleSchema";
import { END_LABELS, endsDescription, endsLabel, type EndKind } from "@/lib/graph";

const rel = (id: string) => sampleSchema.relationships.find((r) => r.id === id)!;

describe("END_LABELS", () => {
  it("words every end option", () => {
    expect(END_LABELS).toEqual({
      "exactly-one": "Exactly one",
      "zero-or-one": "Zero or one",
      "one-or-many": "One or many",
      "zero-or-many": "Zero or many",
    });
  });
});

describe("endsDescription", () => {
  it("a default sample relationship: derived ends and label", () => {
    const r = rel("r1");
    const { parentEnd, childEnd } = { parentEnd: "exactly-one" as EndKind, childEnd: "zero-or-many" as EndKind };
    expect(endsLabel(parentEnd, childEnd)).toBe("1:N");
    expect(endsDescription(r, sampleSchema)).toBe("Exactly one at customers, Zero or many at orders");
  });

  it("a nullable foreign key reads zero or one at the parent", () => {
    expect(endsDescription(rel("r4"), sampleSchema)).toBe("Zero or one at orders, Zero or many at order_notes");
  });

  it("explicit ends win over the derivation", () => {
    const r = { ...rel("r1"), parentEnd: "one-or-many" as const, childEnd: "zero-or-one" as const };
    expect(endsLabel(r.parentEnd, r.childEnd)).toBe("N:1");
    expect(endsDescription(r, sampleSchema)).toBe("One or many at customers, Zero or one at orders");
  });
});
