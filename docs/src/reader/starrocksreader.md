# StarRocks Reader

`starrocksreader` 通过 StarRocks 的 MySQL 协议端口（FE Query Port，默认 `9030`）以纯 Go 驱动高速读取表数据，支持 `splitPk` 并发分片与自定义 `querySql`。

## 配置示例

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

## 参数说明

| 参数 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `connection.jdbcUrl` | 是 | — | StarRocks FE MySQL 协议连接串（默认端口 `9030`） |
| `connection.table` | 与 `querySql` 二选一 | — | 源表列表 |
| `connection.querySql` | 与 `table` 二选一 | — | 自定义查询 SQL |
| `username` / `password` | 是 | — | StarRocks 账号与密码 |
| `column` | 否 | `["*"]` | 待读取列列表 |
| `splitPk` | 否 | — | 分片主键列 |
| `where` | 否 | — | 过滤条件 |
