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

export type Relationship = {
  id: string;
  fromTable: string;
  fromColumn: string;
  toTable: string;
  toColumn: string;
  cardinality?: "one-to-one" | "one-to-many" | "many-to-many";
  status: "detected" | "user-added";
};

export type SchemaState = {
  tables: Table[];
  relationships: Relationship[];
};
