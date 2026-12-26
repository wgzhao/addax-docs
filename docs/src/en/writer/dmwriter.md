# DM (Dameng) Writer

`dmwriter` batch-writes records into DM (Dameng) via the shared [addax-jdbc-bridge](../jdbc-bridge) daemon, supporting `preSql` / `postSql`, transactional `executeBatch`, and automatic retry on pool throttling.

## Example

```json
{
  "writer": {
    "name": "dmwriter",
    "parameter": {
      "bridgeEndpoint": "http://127.0.0.1:17654",
      "driverClass": "dm.jdbc.driver.DmDriver",
      "username": "SYSDBA",
      "password": "${enc:YOUR_PASSWORD}",
      "column": ["*"],
      "preSql": ["TRUNCATE TABLE @table"],
      "connection": {
        "jdbcUrl": "jdbc:dm://127.0.0.1:5236",
        "table": ["T_ORDERS"]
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
| `driverClass` | No | SPI auto-load | Explicit JDBC driver class (e.g. `dm.jdbc.driver.DmDriver`) |
| `connection.jdbcUrl` | Yes | — | DM (Dameng) JDBC URL |
| `connection.table` | Yes | — | Target table name |
| `username` / `password` | Yes | — | Credentials (supports `${enc:...}`) |
| `column` | No | `["*"]` | Target columns |
| `preSql` / `postSql` | No | — | SQL statements executed before/after writing (`@table` supported) |
