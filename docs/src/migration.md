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

## 2. 任务配置 `job.setting` 与 `core.json` 同名同构

`next` 分支不再把并发度放在 `speed` 下，而是让任务级 `job.setting` 与全局 `conf/core.json` 使用同一套扁平字段名：

```json
{
  "job": {
    "setting": {
      "parallelism": 5,
      "rateLimit": {
        "bytesPerSec": 0,
        "rowsPerSec": 0
      },
      "maxMemoryMB": 64,
      "reportIntervalMs": 10000,
      "batchSize": 4096,
      "errorLimit": {
        "record": 0,
        "percentage": 0.0
      }
    },
    "content": { ... }
  }
}
```

### 字段迁移对照表

| Java 版（旧） | Go 版（新） | 默认值 / 说明 |
| :--- | :--- | :--- |
| `job.setting.speed.channel` | `job.setting.parallelism` | 未配置时继承 `core.json` 的 `parallelism`（内置默认 `5`，无 `core.json` 时为 `1`） |
| `job.setting.speed.byte` / `bytes` | `job.setting.rateLimit.bytesPerSec` | 未配置时继承 `core.json` 的 `rateLimit.bytesPerSec`（默认 `0` 不限速）；**不再反推并发度** |
| `job.setting.speed.record` | `job.setting.rateLimit.rowsPerSec` | 未配置时继承 `core.json` 的 `rateLimit.rowsPerSec`（默认 `0` 不限速）；**不再反推并发度** |
| `job.setting.speed.batchSize` | `job.setting.batchSize` | 默认 `4096` |
| `job.setting.reportInterval` | `job.setting.reportIntervalMs` | 未配置时继承 `core.json` 的 `reportIntervalMs`（默认 `10000` ms） |
| （新增） | `job.setting.maxMemoryMB` | 未配置时继承 `core.json` 的 `maxMemoryMB`（默认 `64` MB） |

::: info 兼容性说明
旧任务 JSON 中若仍保留 `job.setting.speed`（如 `speed.channel` / `speed.byte` / `speed.record`）或 `job.setting.reportInterval`，**不会报错，会被直接忽略**，对应参数自动回退到 `core.json` 或内置默认值。因此绝大部分历史任务 JSON 可直接运行；如需单任务覆盖并发度、限速或报告间隔，请改用上述新字段。
:::

## 3. 并发度与分片数：`parallelism` 与 `splitCount` 关系

`next` 将“**同时跑几个 worker**”和“**把表切成几份**”拆成两个清晰概念，在 `reader.parameter` 中新增绝对值字段 `splitCount`（逐步替代需要乘法心算的 `splitsPerChannel`）。

### 一张表看懂三个参数

| 参数 | 所在文件 | 管什么 | 角色 |
| :--- | :--- | :--- | :--- |
| `parallelism` | `conf/core.json` | 并发度 | **全局默认值**（不想每个任务都写时兜底） |
| `job.setting.parallelism` | `job.json` | 并发度 | **单个任务的覆盖值**（覆盖 `core.json` 的 `parallelism`） |
| `reader.parameter.splitCount` | `job.json` | 分片数 | **单表切几份**（默认等于最终并发度；当前 1:1 模型下也大致等于输出文件数） |

### 生效规则

1. **最终并发度** = `CLI --parallelism` > `job.setting.parallelism` > `core.json` 的 `parallelism` > `1`
   （`core.json` 与 `job.setting` 中的 `parallelism` 是同一个概念，只是“全局默认” vs “单任务覆盖”。）
2. **单表分片数** =
   - 配了 `splitCount > 0` → 直接使用 `splitCount`（不再乘以并发度）
   - 未配置 → 回退为 `splitsPerChannel`（兼容保留，默认 `1`），即默认等于 **最终并发度**（1:1）

::: warning 与 Writer 文件数的关系
在当前 `1 split = 1 reader -> 1 writer` 执行模型下，文件类 Writer（如 `hdfswriter`、`s3writer`、`txtfilewriter`）输出的文件数与实际分片数大致 1:1 对应（若 `splitPk` 可空且有 `IS NULL` 分片会多 1 个，若主键跨度不足会少于 `splitCount`）。Writer 按 `maxFileSize` 滚动切文件将在 `next` 稳定后评估。
:::

### 常见组合示例（假设 `core.json` 中 `parallelism = 5`）

| 场景 | `job.json` 配置 | 最终并发度（同时跑几个） | 单表分片数（切几份 / 约几个文件） |
| :--- | :--- | :---: | :---: |
| **90% 常规任务** | 都不配 | `5`（继承 `core.json`） | `5`（默认等于并发度） |
| **某张表想跑更快 / 更慢** | 只配 `job.setting.parallelism: 8` | `8`（覆盖 `core.json`） | `8`（默认等于并发度） |
| **倾斜表想打平长尾，但不想加数据库连接数** | 只配 `reader.parameter.splitCount: 15` | `5`（继承 `core.json`） | `15`（5 个 worker 抢着跑 15 份） |

## 4. RDBMS 分片策略：`splitMode: "sample"` 已移除

- 原基于全表 `SELECT <pk> ... ORDER BY <pk>` 的 `splitMode: "sample"` 采样分片已移除，避免在千万级大表上触发全表/全索引扫描和计划阶段超时。
- 默认仅保留轻量的 `MIN/MAX` `range` 切分（支持整数与日期/时间类型）。
- 现有任务 JSON 中若仍保留 `"splitMode": "sample"`，运行时会打印 Warn 日志并自动回退到 `range` 切分，不会直接报错中断。
- 字符串类型主键不再执行采样切分，会自动回退为单分片读取。

## 5. `streamreader` 分片与输出文件行为差异

在 Go 引擎（`next`）中，`streamreader` 的分片规则已与 RDBMS 系 reader 对齐：

- **默认分片数等于最终并发度 `parallelism`**（1:1），不再使用早先的 `splitsPerChannel = 4` 与 `1024` 行阈值切换逻辑。
- **默认总记录数仍为 `parallelism * sliceRecordCount`**。未在任务 JSON 中显式配置 `parallelism` 时，`conf/core.json` 默认 `parallelism = 5`，因此配合 `txtfilewriter` 等文件类 Writer 时默认会生成 **5 个文件**（而不是 Java 版默认单文件）。
- **新增 `reader.parameter.splitCount`**：用于显式指定绝对分片数（优先级：`splitCount > splitsPerChannel > 1`），仅改变分片数与输出文件数，**不改变总记录数**。例如设置 `"splitCount": 1` 可输出单个文件。
- 分片数上限会被裁剪为 `totalRows`，避免产生空分片。

::: tip 持续更新
后续迁移项（如任务 JSON 参数差异、插件变更等）将在本文中持续补充。
:::
