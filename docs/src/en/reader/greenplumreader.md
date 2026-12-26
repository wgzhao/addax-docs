# Greenplum Reader

`greenplumreader` reads from Greenplum databases natively via `pgx/v5` (PostgreSQL wire protocol) with parallel `splitPk` partitioning and skew-resistant sampled splits.

## Example

```json
{
  "reader": {
    "name": "greenplumreader",
    "parameter": {
      "username": "gpadmin",
      "password": "${enc:YOUR_PASSWORD}",
      "column": ["id", "name", "created_at"],
      "splitPk": "id",
      "where": "created_at >= '2026-01-01'",
      "connection": {
        "jdbcUrl": "jdbc:postgresql://127.0.0.1:5432/dw",
        "table": ["ods_orders"]
      }
    }
  }
}
```

## Parameters

| Parameter | Required | Default | Description |
| --- | --- | --- | --- |
| `connection.jdbcUrl` | Yes | — | Connection URL (`jdbc:postgresql://host:port/db` or `postgres://...`) |
| `connection.table` | One of `table`/`querySql` | — | Source tables |
| `connection.querySql` | One of `table`/`querySql` | — | Custom SQL queries |
| `username` / `password` | Yes | — | Credentials (supports `${enc:...}`) |
| `column` | No | `["*"]` | Columns to read |
| `splitPk` | No | — | Split column (integer, date, string, or `splitMode: "sample"`) |
| `where` | No | — | Filter predicate (without `WHERE`) |
| `fetchSize` | No | `1024` | Rows fetched per round-trip |
