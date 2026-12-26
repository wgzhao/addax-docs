# OceanBase Reader

`oceanbasereader` reads from OceanBase via the shared [addax-jdbc-bridge](../jdbc-bridge) daemon, keeping the main `addax` binary purely static while sharing one bounded-pool JVM across concurrent jobs with on-demand auto-start.

## Example

```json
{
  "reader": {
    "name": "oceanbasereader",
    "parameter": {
      "bridgeEndpoint": "http://127.0.0.1:17654",
      "driverClass": "com.oceanbase.jdbc.Driver",
      "username": "root@sys",
      "password": "${enc:YOUR_PASSWORD}",
      "column": ["*"],
      "splitPk": "id",
      "fetchSize": 1000,
      "connection": {
        "jdbcUrl": "jdbc:oceanbase://127.0.0.1:2881/test",
        "table": ["orders"]
      }
    }
  }
}
```

## Parameters

| Parameter | Required | Default | Description |
| --- | --- | --- | --- |
| `bridgeEndpoint` | No | `http://127.0.0.1:17654` | Bridge endpoint (`http://` or `unix://`; also `ADDAX_JDBC_BRIDGE`) |
| `autoStartBridge` | No | `true` | Auto-start the local bridge daemon on demand if unreachable |
| `bridgeDriversDir` | No | `bridge/jdbc-bridge/drivers` | Directory containing vendor JDBC JARs |
| `driverClass` | No | SPI auto-load | Explicit JDBC driver class (e.g. `com.oceanbase.jdbc.Driver`) |
| `connection.jdbcUrl` | Yes | — | OceanBase JDBC URL |
| `connection.table` / `querySql` | One required | — | Source tables or custom SQL queries |
| `username` / `password` | Yes | — | Credentials (supports `${enc:...}`) |
| `splitPk` | No | — | Split key column |
| `fetchSize` | No | Driver default | JDBC `Statement.setFetchSize` |
