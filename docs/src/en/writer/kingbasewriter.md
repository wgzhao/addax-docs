# KingbaseES Writer

`kingbasewriter` batch-writes records into KingbaseES via the shared [addax-jdbc-bridge](../jdbc-bridge) daemon, supporting `preSql` / `postSql`, transactional `executeBatch`, and automatic retry on pool throttling.

## Example

```json
{
  "writer": {
    "name": "kingbasewriter",
    "parameter": {
      "bridgeEndpoint": "http://127.0.0.1:17654",
      "driverClass": "com.kingbase8.Driver",
      "username": "system",
      "password": "${enc:YOUR_PASSWORD}",
      "column": ["*"],
      "preSql": ["TRUNCATE TABLE @table"],
      "connection": {
        "jdbcUrl": "jdbc:kingbase8://127.0.0.1:54321/test",
        "table": ["t_orders"]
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
| `driverClass` | No | SPI auto-load | Explicit JDBC driver class (e.g. `com.kingbase8.Driver`) |
| `connection.jdbcUrl` | Yes | — | KingbaseES JDBC URL |
| `connection.table` | Yes | — | Target table name |
| `username` / `password` | Yes | — | Credentials (supports `${enc:...}`) |
| `column` | No | `["*"]` | Target columns |
| `preSql` / `postSql` | No | — | SQL statements executed before/after writing (`@table` supported) |
