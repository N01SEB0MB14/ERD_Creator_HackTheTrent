// Static help text shown in the input panel.
export const EXAMPLE_JSON = `{
  "tables": [
    { "schema": "public", "name": "authors", "columns": [
      { "name": "author_id", "type": "integer", "nullable": false, "primaryKey": true },
      { "name": "name", "type": "text", "nullable": false }
    ]},
    { "schema": "public", "name": "books", "columns": [
      { "name": "book_id", "type": "integer", "nullable": false, "primaryKey": true },
      { "name": "author_id", "type": "integer", "nullable": false }
    ]}
  ],
  "relationships": [
    { "id": "r1", "fromTable": "books", "fromColumn": "author_id",
      "toTable": "authors", "toColumn": "author_id",
      "cardinality": "one-to-many", "status": "detected" }
  ]
}`;

export const POSTGRES_QUERY = `SELECT json_build_object(
  'tables', (
    SELECT coalesce(json_agg(json_build_object(
      'schema', t.table_schema,
      'name', t.table_name,
      'columns', (
        SELECT json_agg(json_build_object(
          'name', c.column_name,
          'type', c.data_type,
          'nullable', c.is_nullable = 'YES',
          'primaryKey', EXISTS (
            SELECT 1
            FROM information_schema.table_constraints tc
            JOIN information_schema.key_column_usage k
              ON k.constraint_name = tc.constraint_name
             AND k.table_schema = tc.table_schema
             AND k.table_name = tc.table_name
            WHERE tc.constraint_type = 'PRIMARY KEY'
              AND tc.table_schema = c.table_schema
              AND tc.table_name = c.table_name
              AND k.column_name = c.column_name)
        ) ORDER BY c.ordinal_position)
        FROM information_schema.columns c
        WHERE c.table_schema = t.table_schema AND c.table_name = t.table_name)
    ) ORDER BY t.table_schema, t.table_name), '[]'::json)
    FROM information_schema.tables t
    WHERE t.table_type = 'BASE TABLE'
      AND t.table_schema NOT IN ('pg_catalog', 'information_schema')
  ),
  'relationships', (
    SELECT coalesce(json_agg(json_build_object(
      'id', 'fk_' || x.n,
      'fromTable', x.from_table, 'fromColumn', x.from_column,
      'toTable', x.to_table, 'toColumn', x.to_column,
      'cardinality', 'one-to-many',
      'status', 'detected') ORDER BY x.n), '[]'::json)
    FROM (
      SELECT row_number() OVER (ORDER BY cl.relname, con.conname, u.ord) AS n,
             cl.relname AS from_table, a.attname AS from_column,
             rl.relname AS to_table, ra.attname AS to_column
      FROM pg_constraint con
      JOIN pg_class cl ON cl.oid = con.conrelid
      JOIN pg_class rl ON rl.oid = con.confrelid
      JOIN pg_namespace ns ON ns.oid = cl.relnamespace
      CROSS JOIN LATERAL unnest(con.conkey, con.confkey) WITH ORDINALITY AS u(attnum, fattnum, ord)
      JOIN pg_attribute a  ON a.attrelid  = con.conrelid  AND a.attnum  = u.attnum
      JOIN pg_attribute ra ON ra.attrelid = con.confrelid AND ra.attnum = u.fattnum
      WHERE con.contype = 'f'
        AND ns.nspname NOT IN ('pg_catalog', 'information_schema')
    ) x
  )
);`;
