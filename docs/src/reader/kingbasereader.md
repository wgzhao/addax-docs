# Kingbase (人大金仓) Reader

`kingbasereader` 通过共享守护进程 [addax-jdbc-bridge](../jdbc-bridge) 读取 Kingbase (人大金仓) 数据，在保持主二进制纯静态的同时复用单机共享 JVM 与有界连接池，支持本地按需自动拉起。

## 配置示例

```json
{
  "reader": {
    "name": "kingbasereader",
    "parameter": {
      "bridgeEndpoint": "http://127.0.0.1:17654",
      "driverClass": "com.kingbase8.Driver",
      "username": "system",
      "password": "${enc:YOUR_PASSWORD}",
      "column": ["*"],
      "splitPk": "id",
      "fetchSize": 1000,
      "connection": {
        "jdbcUrl": "jdbc:kingbase8://127.0.0.1:54321/test",
        "table": ["t_orders"]
      }
    }
  }
}
```

## 参数说明

| 参数 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `bridgeEndpoint` | 否 | `http://127.0.0.1:17654` | Bridge 地址（支持 `http://` 与 `unix://`，也可通过 `ADDAX_JDBC_BRIDGE` 指定） |
| `autoStartBridge` | 否 | `true` | 本地端点不可达时是否自动拉起共享守护进程 |
| `bridgeDriversDir` | 否 | `bridge/jdbc-bridge/drivers` | 厂商 JDBC JAR 目录 |
| `driverClass` | 否 | 自动 SPI 发现 | 显式 JDBC 驱动类名（推荐填写 `com.kingbase8.Driver`） |
| `connection.jdbcUrl` | 是 | — | Kingbase (人大金仓) JDBC 连接串 |
| `connection.table` / `querySql` | 二选一 | — | 源表或自定义查询 SQL |
| `username` / `password` | 是 | — | 数据库凭据（支持 `${enc:...}`） |
| `splitPk` | 否 | — | 分片主键列 |
| `fetchSize` | 否 | 驱动默认 | JDBC `Statement.setFetchSize` 批量拉取大小 |
