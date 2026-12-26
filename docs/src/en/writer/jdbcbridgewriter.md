# JDBC Bridge Writer

`jdbcbridgewriter` batch-writes records into JDBC Bridge via the shared [addax-jdbc-bridge](../jdbc-bridge) daemon, supporting `preSql` / `postSql`, transactional `executeBatch`, and automatic retry on pool throttling.

## Example

```json
{
  "writer": {
    "name": "jdbcbridgewriter",
    "parameter": {
      "bridgeEndpoint": "http://127.0.0.1:17654",
      "driverClass": "com.example.jdbc.Driver",
      "username": "etl_user",
      "password": "${enc:YOUR_PASSWORD}",
      "column": ["*"],
      "preSql": ["TRUNCATE TABLE @table"],
      "connection": {
        "jdbcUrl": "jdbc:vendor://127.0.0.1:5000/db",
        "table": ["orders"]
      }
    }
  }
}
```

## Parameters

| Parameter | Required | Default | Description |
| --- | --- | --- | --- |
| `bridgeEndpoint` | No | `http://127.0.0.1:17654` | Bridge endpoint (`http://` or `unix://`) |
| `autoStartBridge` | No | `true` | Auto-start the local bridge daemon on demand if unreachable |
| `bridgeDriversDir` | No | `bridge/jdbc-bridge/drivers` | Directory containing vendor JDBC JARs |
| `driverClass` | No | SPI auto-load | Explicit JDBC driver class (e.g. `com.example.jdbc.Driver`) |
| `connection.jdbcUrl` | Yes | — | JDBC Bridge JDBC URL |
| `connection.table` | Yes | — | Target table name |
| `username` / `password` | Yes | — | Credentials (supports `${enc:...}`) |
| `column` | No | `["*"]` | Target columns |
| `preSql` / `postSql` | No | — | SQL statements executed before/after writing (`@table` supported) |
