import type { SchemaState } from "@/types/schema";

export const sampleSchema: SchemaState = {
  tables: [
    { schema: "public", name: "customers", columns: [
      { name: "customer_id", type: "integer", nullable: false, primaryKey: true },
      { name: "name", type: "text", nullable: false },
      { name: "email", type: "text", nullable: false },
    ]},
    { schema: "public", name: "orders", columns: [
      { name: "order_id", type: "integer", nullable: false, primaryKey: true },
      { name: "customer_id", type: "integer", nullable: false },
      { name: "created_at", type: "timestamp", nullable: false },
    ]},
    { schema: "public", name: "order_items", columns: [
      { name: "order_id", type: "integer", nullable: false, primaryKey: true },
      { name: "product_id", type: "integer", nullable: false, primaryKey: true },
      { name: "quantity", type: "integer", nullable: false },
    ]},
    { schema: "public", name: "products", columns: [
      { name: "product_id", type: "integer", nullable: false, primaryKey: true },
      { name: "name", type: "text", nullable: false },
      { name: "price", type: "numeric", nullable: false },
    ]},
    { schema: "public", name: "order_notes", columns: [
      { name: "note_id", type: "integer", nullable: false, primaryKey: true },
      { name: "order_id", type: "integer", nullable: true },
      { name: "body", type: "text", nullable: false },
    ]},
  ],
  relationships: [
    { id: "r1", fromTable: "orders", fromColumn: "customer_id", toTable: "customers", toColumn: "customer_id", cardinality: "one-to-many", status: "detected" },
    { id: "r2", fromTable: "order_items", fromColumn: "order_id", toTable: "orders", toColumn: "order_id", cardinality: "one-to-many", status: "detected" },
    { id: "r3", fromTable: "order_items", fromColumn: "product_id", toTable: "products", toColumn: "product_id", cardinality: "one-to-many", status: "detected" },
    { id: "r4", fromTable: "order_notes", fromColumn: "order_id", toTable: "orders", toColumn: "order_id", cardinality: "one-to-many", status: "detected" },
  ],
};
