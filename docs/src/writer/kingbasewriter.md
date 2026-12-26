# Kingbase (人大金仓) Writer

`kingbasewriter` 通过共享守护进程 [addax-jdbc-bridge](../jdbc-bridge) 批量写入 Kingbase (人大金仓) 数据库，支持 `preSql` / `postSql`、事务批量提交与连接池限流自动重试。

## 配置示例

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

## 参数说明

| 参数 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `bridgeEndpoint` | 否 | `http://127.0.0.1:17654` | Bridge 地址（支持 `http://` 与 `unix://`） |
| `autoStartBridge` | 否 | `true` | 本地端点不可达时是否自动拉起共享守护进程 |
| `bridgeDriversDir` | 否 | `bridge/jdbc-bridge/drivers` | 厂商 JDBC JAR 目录 |
| `driverClass` | 否 | 自动 SPI 发现 | 显式 JDBC 驱动类名（推荐填写 `com.kingbase8.Driver`） |
| `connection.jdbcUrl` | 是 | — | Kingbase (人大金仓) JDBC 连接串 |
| `connection.table` | 是 | — | 目标表名 |
| `username` / `password` | 是 | — | 数据库凭据（支持 `${enc:...}`） |
| `column` | 否 | `["*"]` | 目标写入列列表 |
| `preSql` / `postSql` | 否 | — | 写入前后执行的 SQL 语句列表（支持 `@table` 占位符） |
