import type { SchemaState } from "@/types/schema";

export const sampleSchema: SchemaState = {
  tables: [
    { schema: "public", name: "customers", columns: [
      { name: "id", type: "integer", nullable: false, primaryKey: true },
      { name: "name", type: "text", nullable: false },
      { name: "email", type: "text", nullable: false },
    ]},
    { schema: "public", name: "orders", columns: [
      { name: "id", type: "integer", nullable: false, primaryKey: true },
      { name: "customer_id", type: "integer", nullable: false },
      { name: "created_at", type: "timestamp", nullable: false },
    ]},
    { schema: "public", name: "order_items", columns: [
      { name: "id", type: "integer", nullable: false, primaryKey: true },
      { name: "order_id", type: "integer", nullable: false },
      { name: "product_id", type: "integer", nullable: false },
      { name: "quantity", type: "integer", nullable: false },
    ]},
    { schema: "public", name: "products", columns: [
      { name: "id", type: "integer", nullable: false, primaryKey: true },
      { name: "name", type: "text", nullable: false },
      { name: "price", type: "numeric", nullable: false },
    ]},
  ],
  relationships: [
    { id: "r1", fromTable: "orders", fromColumn: "customer_id", toTable: "customers", toColumn: "id", cardinality: "one-to-many", status: "detected" },
    { id: "r2", fromTable: "order_items", fromColumn: "order_id", toTable: "orders", toColumn: "id", cardinality: "one-to-many", status: "detected" },
    { id: "r3", fromTable: "order_items", fromColumn: "product_id", toTable: "products", toColumn: "id", cardinality: "one-to-many", status: "detected" },
  ],
};
