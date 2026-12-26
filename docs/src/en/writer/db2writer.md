# IBM DB2 Writer

`db2writer` batch-writes records into IBM DB2 via the shared [addax-jdbc-bridge](../jdbc-bridge) daemon, supporting `preSql` / `postSql`, transactional `executeBatch`, and automatic retry on pool throttling.

## Example

```json
{
  "writer": {
    "name": "db2writer",
    "parameter": {
      "bridgeEndpoint": "http://127.0.0.1:17654",
      "driverClass": "com.ibm.db2.jcc.DB2Driver",
      "username": "db2inst1",
      "password": "${enc:YOUR_PASSWORD}",
      "column": ["*"],
      "preSql": ["TRUNCATE TABLE @table"],
      "connection": {
        "jdbcUrl": "jdbc:db2://127.0.0.1:50000/SAMPLE",
        "table": ["ORDERS"]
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
| `driverClass` | No | SPI auto-load | Explicit JDBC driver class (e.g. `com.ibm.db2.jcc.DB2Driver`) |
| `connection.jdbcUrl` | Yes | — | IBM DB2 JDBC URL |
| `connection.table` | Yes | — | Target table name |
| `username` / `password` | Yes | — | Credentials (supports `${enc:...}`) |
| `column` | No | `["*"]` | Target columns |
| `preSql` / `postSql` | No | — | SQL statements executed before/after writing (`@table` supported) |
