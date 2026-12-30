# 作业配置

Addax 支持 **JSON**、**JSONC**（支持 `//` 单行注释与 `/* ... */` 块注释）以及 **YAML**（`.yaml` / `.yml`）三种作业文件格式，并兼容既有 Addax 作业结构。

## 1. 配置优先级链

Addax 支持单二进制零配置开箱即用，配置合并遵循严格优先级：

```text
CLI 参数  >  Job 文件  >  conf/core.json  >  内置默认值
```

- 自动发现 `conf/core.json` 的顺序：`--core-config` 指定路径 → `<bin>/../conf/core.json` → `<bin>/conf/core.json` → `./conf/core.json`。
- 若不存在 `conf/core.json`，直接使用内置默认值，不报错。
- 加载 `conf/core.json` 时生效的配置项：`common.column.*`、`core.transport.channel.speed`、`core.transport.channel.byteCapacity`、`core.container.job.reportInterval`、`core.container.taskGroup.channel`、`core.server`；已废弃的 JVM / 旧队列参数会被静默忽略。

---

## 2. 作业文件结构

```jsonc
{
  "job": {
    "setting": {
      "parallelism": 4, // 并发协程数（默认 1）
      "rateLimit": {
        "bytesPerSec": 10485760, // 可选：字节限速（字节/秒），<= 0 不限速
        "rowsPerSec": 50000, // 可选：记录限速（行/秒），<= 0 不限速
      },
      "errorLimit": {
        "record": 0, // 可选：最大允许错误行数，默认 0（Fail-Fast）
        "percentage": 0.0, // 可选：最大允许错误比例（0.0 ~ 1.0）
      },
    },
    "content": {
      "reader": {
        "name": "mysqlreader",
        "parameter": {
          "username": "root",
          "password": "${enc:YOUR_ENCRYPTED_PASSWORD}",
          "column": ["id", "name", "updated_at"],
          "splitPk": "id",
          "where": "updated_at >= '${biz_date}'",
          "connection": {
            "jdbcUrl": "jdbc:mysql://127.0.0.1:3306/ods",
            "table": ["orders"],
          },
        },
      },
      "writer": {
        "name": "postgresqlwriter",
        "parameter": {
          "username": "postgres",
          "password": "${PG_PASSWORD}",
          "column": ["id", "name", "updated_at"],
          "preSql": ["TRUNCATE TABLE @table"],
          "connection": {
            "jdbcUrl": "jdbc:postgresql://127.0.0.1:5432/dw",
            "table": ["orders"],
          },
        },
      },
      "transformer": [
        {
          "name": "dx_trim",
          "parameter": { "columnIndex": 1 },
        },
      ],
    },
  },
}
```

::: tip 兼容性说明

- `job.content` 既支持简洁的对象形式 `{ "reader": ..., "writer": ... }`，也兼容数组形式 `[ { "reader": ..., "writer": ... } ]`。
- `connection` 既支持对象形式，也兼容数组形式；`jdbcUrl` 支持单字符串或字符串数组（多库并发读取）。
  :::

---

## 3. 变量替换与占位符

所有 `${var}` 与 `${ENV}` 占位符由 Go 引擎**原生解析替换，绝不经过 Shell 二次展开**，彻底规避空格、引号与特殊字符注入问题。

### 传递变量的方式

```bash
# 方式一：独立 -D 参数（可重复）
addax job/orders.json -D biz_date=2026-12-26 -D parallelism=8

# 方式二：附着式 -D 参数
addax job/orders.json -Dbiz_date=2026-12-26 -Dparallelism=8

# 方式三：兼容旧版 -p 参数
addax job/orders.json -p "-Dbiz_date=2026-12-26 -Dparallelism=8"
```

### 查找优先级

1. 命令行 `-D` / `-p` 传入的变量（最高优先级）
2. 进程环境变量（`os.Getenv`）
3. 未找到时保持原样或触发配置校验错误

::: info 密文占位符保护
`${enc:...}` 会被识别为加密凭据占位符并交由内置解密器处理，不会与普通变量混淆。详见 [密码加密](encrypt-password)。
:::

---

## 4. `conf/core.json` 参考

```json
{
  "parallelism": 5,
  "maxMemoryMB": 64,
  "reportIntervalMs": 10000,
  "server": {
    "address": "http://127.0.0.1:50601/api/v1/log/job-report",
    "timeout": 5
  },
  "rateLimit": {
    "bytesPerSec": 0,
    "rowsPerSec": 0
  },
  "column": {
    "datetimeFormat": "yyyy-MM-dd HH:mm:ss",
    "dateFormat": "yyyy-MM-dd",
    "timeFormat": "HH:mm:ss",
    "extraFormats": ["yyyyMMdd"],
    "timeZone": "UTC",
    "encoding": "utf-8"
  }
}
```

| 配置参数                | 说明                              |
| :---------------------- | :-------------------------------- |
| `parallelism`           | 全局默认并发度                    |
| `maxMemoryMB`（MB）     | 批处理内存池上限，单位改为 MB     |
| `reportIntervalMs`      | 周期性进度日志间隔（毫秒）        |
| `server.address`        | 统计上报地址        |
| `server.timeout`        | 统计上报超时时间（秒），默认 `5`  |
| `rateLimit.bytesPerSec` | 全局字节限速（`<= 0` 表示不限速） |
| `rateLimit.rowsPerSec`  | 全局行限速（`<= 0` 表示不限速）   |
| `column.*`              | 默认时间格式、时区与字符编码      |

---

## 5. 断点续传配置

无需改动作业 JSON，直接通过 CLI 开启分片级断点续传：

```bash
# 首次运行（指定确定性 job-id 与状态目录）
addax job/orders.json --job-id ods_orders_20261226 --state-dir /var/lib/addax/state

# 异常中断后，追加 --resume 跳过已完成分片
addax job/orders.json --job-id ods_orders_20261226 --state-dir /var/lib/addax/state --resume
```

- 每个分片成功提交后，状态文件 `<state-dir>/<job-id>.state.json` 通过原子写（临时文件 + `rename`）更新。
- 整个作业 `CommitJob()` 成功后会标记 `jobCommitted: true`；对已完成作业再次执行 `--resume` 会安全跳过，不会重复写入或清空已有数据。

::: warning 注意：不要将 `--resume` 与破坏性 `preSql` 混用
当作业尚未完成 `CommitJob()`（中断恢复）时，Addax 仍会调用 `writer.Prepare()` 并重新执行 `preSql`。如果作业配置了 `TRUNCATE TABLE @table` 或大范围 `DELETE` 等破坏性 `preSql`，执行 `--resume` 会清空此前已标记为 `COMMITTED` 的分片写入的数据。

对于 RDBMS 目标端，建议不要将 `--resume` 与破坏性 `preSql` 同时使用；请改用幂等 `writeMode`（如 `replace` / `update` / `upsert`）并在续传时避免清空目标表，或在不使用 `--resume` 的情况下重新运行完整作业。此外，Addax 与 Java 6.x 行为保持一致，不会自动合成 RDBMS 幂等原语（例如按分片范围 `DELETE + INSERT` 或临时表 `RENAME` / `EXCHANGE PARTITION`）。
:::
