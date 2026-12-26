# Greenplum Reader

`greenplumreader` 基于纯 Go `pgx/v5` 驱动直连 Greenplum 数据库（兼容 PostgreSQL 协议），支持并发分片与抗倾斜分位采样读取。

## 配置示例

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

## 参数说明

| 参数 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `connection.jdbcUrl` | 是 | — | Greenplum 连接串（`jdbc:postgresql://host:port/db` 或 `postgres://...`） |
| `connection.table` | 与 `querySql` 二选一 | — | 源表列表 |
| `connection.querySql` | 与 `table` 二选一 | — | 自定义查询 SQL |
| `username` / `password` | 是 | — | 数据库账号与密码（支持 `${enc:...}`） |
| `column` | 否 | `["*"]` | 待读取列列表 |
| `splitPk` | 否 | — | 分片主键列（支持整数、日期、字符串及 `splitMode: "sample"`） |
| `where` | 否 | — | 过滤条件（不含 `WHERE` 关键字） |
| `fetchSize` | 否 | `1024` | 每次拉取行数 |
