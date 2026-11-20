export type Column = {
  name: string;
  type: string;
  nullable: boolean;
  primaryKey?: boolean;
};

export type Table = {
  schema: string;
  name: string;
  columns: Column[];
};

export type EndKind = "exactly-one" | "zero-or-one" | "one-or-many" | "zero-or-many";

export type Relationship = {
  id: string;
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
  cardinality?: "one-to-one" | "one-to-many" | "many-to-many";
  /** Explicit end at the referenced (parent) table; derived when absent. */
  parentEnd?: EndKind;
  /** Explicit end at the FK-holding (child) table; derived when absent. */
  childEnd?: EndKind;
  status: "detected" | "user-added";
};

export type SchemaState = {
  tables: Table[];
  relationships: Relationship[];
};
