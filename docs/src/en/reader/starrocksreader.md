# StarRocks Reader

`starrocksreader` reads data from StarRocks over the FE MySQL protocol port (default `9030`) using a pure-Go driver with parallel `splitPk` partitioning and custom `querySql`.

## Example

```json
{
  "reader": {
    "name": "starrocksreader",
    "parameter": {
      "username": "root",
      "password": "${enc:YOUR_PASSWORD}",
      "column": ["id", "user_id", "amount"],
      "splitPk": "id",
      "connection": {
        "jdbcUrl": "jdbc:mysql://127.0.0.1:9030/analytics",
        "table": ["dwd_orders"]
      }
    }
  }
}
```

## Parameters

| Parameter | Required | Default | Description |
| --- | --- | --- | --- |
| `connection.jdbcUrl` | Yes | — | StarRocks FE MySQL protocol URL (default port `9030`) |
| `connection.table` | One of `table`/`querySql` | — | Source tables |
| `connection.querySql` | One of `table`/`querySql` | — | Custom SQL queries |
| `username` / `password` | Yes | — | Credentials |
| `column` | No | `["*"]` | Columns to read |
| `splitPk` | No | — | Split key column |
| `where` | No | — | Filter predicate |
