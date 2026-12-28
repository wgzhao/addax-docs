# 从 Java 版迁移到 Go 版（`next`）

本文档持续记录从 Addax Java 版本（6.x / `master` 分支）迁移到 Addax Go 版本（`next` 分支）时的不兼容变更、配置迁移与操作步骤。

## 1. 全局配置文件 `conf/core.json`（破坏性变更）

Go 版本（`next`）不再兼容 Java 版的深层嵌套 `core.json` 结构，改为扁平、自解释的配置格式。`conf/core.json` 属于一次性迁移项，建议直接替换为新结构。

### 新版 `conf/core.json` 示例

```json
{
  "parallelism": 5,
  "maxMemoryMB": 64,
  "reportIntervalMs": 10000,
  "server": {
    "address": "",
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
    "extraFormats": [
      "yyyyMMdd"
    ],
    "timeZone": "UTC",
    "encoding": "utf-8"
  }
}
```

### 字段迁移对照表

| Java 版（旧） | Go 版（新） | 说明 |
| :--- | :--- | :--- |
| `core.container.taskGroup.channel` | `parallelism` | 全局默认并发度 |
| `core.transport.channel.byteCapacity`（字节） | `maxMemoryMB`（MB） | 批处理内存池上限，单位改为 MB |
| `core.container.job.reportInterval` | `reportIntervalMs` | 周期性进度日志间隔（毫秒） |
| `core.server.address` | `server.address` | `addax-admin` 统计上报地址 |
| `core.server.timeout` | `server.timeout` | 统计上报超时时间（秒），默认 `5` |
| `core.transport.channel.speed.byte` | `rateLimit.bytesPerSec` | 全局字节限速（`<= 0` 表示不限速），**不再反推并发度** |
| `core.transport.channel.speed.record` | `rateLimit.rowsPerSec` | 全局行限速（`<= 0` 表示不限速），**不再反推并发度** |
| `common.column.*` | `column.*` | 默认时间格式、时区与字符编码 |
| `entry.jvm`、`entry.environment`、`flowControlInterval`、`capacity`、`sleepInterval` | 已移除 | Go 引擎无 JVM 与轮询队列概念，无需配置 |

## 2. 并发度与限速解耦

- 并发度优先级简化为：`CLI -channel > job.setting.speed.channel > core.json parallelism > 1`。
- `job.setting.speed.byte` / `job.setting.speed.record` 及 `core.json` 的 `rateLimit` 仅用于令牌桶限速，**不再隐式反推或覆盖并发度**。

## 3. RDBMS 分片策略：`splitMode: "sample"` 已移除

- 原基于全表 `SELECT <pk> ... ORDER BY <pk>` 的 `splitMode: "sample"` 采样分片已移除，避免在千万级大表上触发全表/全索引扫描和计划阶段超时。
- 默认仅保留轻量的 `MIN/MAX` `range` 切分（支持整数与日期/时间类型）。
- 现有任务 JSON 中若仍保留 `"splitMode": "sample"`，运行时会打印 Warn 日志并自动回退到 `range` 切分，不会直接报错中断。
- 字符串类型主键不再执行采样切分，会自动回退为单分片读取。

::: tip 持续更新
后续迁移项（如任务 JSON 参数差异、插件变更等）将在本文中持续补充。
:::
