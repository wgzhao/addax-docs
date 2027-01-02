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
| `core.server.address` | `server.address` | 统计上报地址 |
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

## 6. 从 `addax-admin`（Java）全量迁移到 `addax-server`

`addax-server` 提供内置子命令 `migrate-from-admin`，用于从原 Java 版 `addax-admin` 的 PostgreSQL 数据库**全量、流式、可重复（幂等）**迁移到 `addax-server` 的目标存储（SQLite 或 PostgreSQL）。

### 迁移策略：两层全表覆盖

迁移工具按 `--batch-size`（默认 `1000` 行）分批流式读写，大表（日志、统计流水、审计事件等）不会引发内存暴涨，确保旧库数据不遗漏：

1. **Layer A：原生领域表映射**

| `addax-admin` 原表 | `addax-server` 目标表 | ID 映射 / 说明 |
| :--- | :--- | :--- |
| `etl_source` | `datasources` (`kind = 'reader'`) | `ds-src-<id>`；自动解密 `pass` 与 `connect_config` |
| `etl_target` | `datasources` (`kind = 'writer'`) | `ds-tgt-<id>`；自动解密 `connect_config` 并识别 `target_family` |
| `etl_table` | `collections` + `partition_bindings` | `col-tbl-<id>`；同步拆解 `target_options.hdfs` 分区绑定 |
| `etl_column_mapping` / `etl_column` | `column_mappings` | 优先按 `etl_column_mapping` 迁移并补齐 `etl_column` 类型/注释元数据 |
| `schema_change_log` | `schema_changes` | `sc-adm-<id>` |
| `etl_execution` / `etl_statistic` | `executions` | `exec-adm-<id>`（关联统计指标）；无 `execution_id` 的独立统计行写入 `exec-stat-<id>` |
| `addax_log` | `execution_logs` | 关联至 `exec-adm-<execution_id>`；无 `execution_id` 的历史日志自动补建 `exec-log-<id>` 执行记录 |

2. **Layer B：其余全部表保真迁移（`legacy_<table_name>`）**
   - 自动发现旧库 `public` schema 下所有未由 Layer A 1:1 覆盖的表（包括 `etl_statistic`、`etl_jour`、`etl_failure`、`etl_job`、`etl_reconcile`、`alert_*`、`audit_event`、`users`、`authorities`、`sys_dict`、`sys_item`、`risk_log` 等），按原列名流式全量复制到 `legacy_<table_name>`。
   - 默认跳过 `*_bak_*` 临时快照表和 `flyway_schema_history`；如需一并迁入可传入 `--skip-backups=false`。

::: info 关于字符串主键 ID
`addax-server` 将采集源与目标源统一存放在 `datasources` 表，并同时支持 SQLite 与 PostgreSQL，因此采用带业务前缀的字符串 ID（如 `ds-src-<id>`、`ds-tgt-<id>`、`col-tbl-<id>`）以避免跨表主键冲突并保持迁移幂等，同时保留与旧库整型主键的一一对应关系。
:::

### 凭据解密规则

迁移过程会自动识别并解密 `addax-admin` 中加密存储的敏感字段（对齐 `SecretCipher.java`）：

- **`enc:v2:`（AES-256-GCM）**：使用 `ADDAX_SECRET_KEY`（支持通过 `ADDAX_SECRET_KEY_PREVIOUS` 兼容轮换前的旧密钥），覆盖 `etl_source.pass` 以及 `etl_source` / `etl_target` 的 `connect_config` 嵌套 JSON。
- **告警通道 `v1:` 密文**：使用 `ALERT_SECRET_KEY`（未设置时回退到 `JWT_SECRET`）解密 `alert_channel.config_ciphertext`。

### 参数与环境变量

| 参数 | 默认值 | 对应环境变量 | 说明 |
| :--- | :--- | :--- | :--- |
| `--source-pg` | — | `DB_HOST` / `DB_PORT` / `DB_NAME` / `DB_USERNAME` / `DB_PASSWORD`（或 `PG*`） | 旧 `addax-admin` PostgreSQL 连接串；使用环境变量时会自动对密码中的特殊字符做 URL 编码 |
| `--target-dsn` | `./data/addax-server.db` | — | 目标 `addax-server` 存储（SQLite 文件路径或 `postgres://...`） |
| `--secret-key` | — | `ADDAX_SECRET_KEY` | `enc:v2:` 主解密密钥 |
| `--previous-secret-key` | — | `ADDAX_SECRET_KEY_PREVIOUS` | 密钥轮换时的上一版密钥 |
| `--alert-secret-key` | — | `ALERT_SECRET_KEY` | 告警通道 `v1:` 解密密钥 |
| `--jwt-secret` | — | `JWT_SECRET` | 告警通道 `v1:` 兜底解密密钥 |
| `--batch-size` | `1000` | — | 大表流式迁移每批写入行数 |
| `--dry-run` | `false` | — | 只读盘点旧库所有表与行数，不写入目标库 |
| `--skip-backups` | `true` | — | 是否跳过 `*_bak_*` 备份表与 `flyway_schema_history` |

### 操作步骤

建议通过环境变量传入数据库连接与密钥，避免在命令行历史中留下明文：

```bash
export DB_HOST="127.0.0.1"
export DB_PORT="5432"
export DB_NAME="addax_admin"
export DB_USERNAME="addax_admin"
export DB_PASSWORD="<password>"
export ADDAX_SECRET_KEY="<addax-secret-key>"
export ALERT_SECRET_KEY="<alert-secret-key>"

# 1. 先只读盘点旧库表清单与行数
addax-server migrate-from-admin --dry-run

# 2. 执行全量迁移（目标可为 SQLite 路径或 postgres://...）
addax-server migrate-from-admin \
  --target-dsn ./data/addax-server.db \
  --batch-size 2000
```

执行完成后会输出 JSON 格式迁移报告，包含各表迁移行数、成功/失败解密统计（`decryptedSecrets` / `undecryptedSecrets`）及告警信息。如首次遗漏密钥，补齐环境变量后重新执行即可幂等覆盖。

## 7. `addax-server` 节点并发控制：`CONCURRENT_LIMIT` 已移除

在 Go 版 `addax-server`（`next`）中，系统字典（`1000`）中的 **`CONCURRENT_LIMIT` 参数已移除**，不再提供全局节点物理并发度配置项：

- **单机最大物理并发度**：统一由 Worker 启动参数 `--max-slots` 控制（`addax-server` 内置本地 Worker 为 `--local-worker-slots`），默认值均由早期的 `4` 调整为 **`20`**，与旧版 `addax-admin` 的默认 `CONCURRENT_LIMIT = 20` 保持一致。
- **动态并发权重**：继续通过系统配置中的 `NODE_WEIGHTS`（主机名/Worker ID → `0.0 ~ 1.0`）实时缩放单节点有效槽位：
  ```text
  effectiveSlots = max(1, floor(maxSlots * weight))
  ```
  修改 `NODE_WEIGHTS` 后立即生效，无需重启 Worker。
- **调度策略**：调度器过滤达到 `effectiveSlots` 上限的节点，并按当前负载率（`activeSlots / effectiveSlots`）从低到高优先派发任务。
- **迁移提示**：从 `addax-admin` 迁移的数据库中若仍残留 `CONCURRENT_LIMIT` 行，控制面会自动忽略，不会报错，也不会在系统配置页重复展示；如需为特定节点设置不同于 `20` 的物理上限，请在启动该 Worker 时显式传入 `--max-slots=<N>`。

## 8. `addax-server` 数据源凭据落库加密（`ADDAX_SECRET_KEY`）

Go 版 `addax-server` 复用与 `addax-admin` 相同的 `enc:v2:`（AES-256-GCM）信封格式保护 `datasources.config_json` 中的敏感字段（`password`、`passwd`、`secret`、`token`、`apiKey`、`privateKey`、`authorization`、`pass`）：

- **按需启用（默认零配置透传）**：
  - 未配置 `ADDAX_SECRET_KEY`（或 `--secret-key`）时保持 passthrough 模式，不加密，适合本地调试与免配置场景。
  - 配置后，新建/更新数据源及 `migrate-from-admin` 迁移均会在落库前自动加密敏感字段，读取时在存储边界透明解密（API 返回仍脱敏为 `******`）。
- **兼容存量明文与 Fail-Fast**：
  - 启用加密后，库里已有的明文记录仍可正常读取；一旦记录包含 `enc:v2:` 密文，删除或配错密钥会导致读取显式报错（不会把密文当明文用于连接数据源）。
- **状态查询与密钥轮换**：
  - 管理员接口 `GET /api/v1/system/encryption-status` 可查看当前是否启用加密、密钥指纹、加密/明文数据源数量以及解密失败条数（`decryptErrorCount`）。
  - 使用 `addax-server rotate-secrets` 子命令可将存量明文升级为密文，或配合 `ADDAX_SECRET_KEY_PREVIOUS` 平滑轮换密钥：

```bash
export ADDAX_SECRET_KEY="<new-secret-key>"
export ADDAX_SECRET_KEY_PREVIOUS="<old-secret-key>"
addax-server rotate-secrets --dsn ./data/addax-server.db
```

## 9. `addax-server` 配置持久化：以 `conf/server.env` 替代 `config/env.sh`

原 Java 版 `addax-admin` 通过 `service.sh` 执行 `config/env.sh` 注入启动参数与数据库配置。Go 版 `addax-server`（`next`）**不再使用可执行 shell 脚本 `env.sh`**，改为统一支持 `ADDAX_*` 环境变量与可选的纯静态 `KEY=VALUE` 文件（兼容 `.env` 与 systemd `EnvironmentFile`）。

- **哪些配置放文件 / 环境变量，哪些放数据库**：
  - **启动期与安全配置**（不能放进 RDBMS）：`ADDAX_DSN`、`ADDAX_LISTEN`、`ADDAX_DATA_DIR`、`ADDAX_SECRET_KEY` / `ADDAX_SECRET_KEY_PREVIOUS`、`ADDAX_JWT_SECRET`、`ADDAX_WORKER_TOKEN`、`ADDAX_AUTH_ENABLED`、`ADDAX_ADMIN_USER` / `ADDAX_ADMIN_PASSWORD`、本地 Worker 与保留策略等。
  - **运行期业务配置与被采集数据源**：继续持久化在控制面数据库（`sys_dicts`/`sys_items`、`datasources.config_json` 等），其中数据源凭据由 `SecretBox` 在存储边界透明加解密。
- **配置优先级**：
  ```text
  CLI 参数 > 进程环境变量 > conf/server.env > 内置默认值
  ```
- **文件发现与解析规则**：
  - 可通过 `--env-file <path>` 显式指定（不存在或语法错误时 Fail-Fast）；未指定时按 `<bin>/../conf/server.env`、`<bin>/conf/server.env`、`./conf/server.env` 顺序自动探测，找不到则跳过（保持 SQLite 零配置启动）。
  - 发布包内仅提供模板 `conf/server.env.example`（复制到 `conf/server.env` 后使用，并执行 `chmod 600 conf/server.env`）。
  - **纯静态解析**：不调用 shell、不做 `$VAR` 展开（避免密码中的 `$` 等字符被误解释），也不会写入子进程 `os.Environ`（避免密钥泄漏到 `addax` 子进程）。
  - 主服务及 `rotate-secrets`、`migrate-from-admin` 子命令共用同一套加载逻辑，配置好 `conf/server.env` 后可直接执行 `addax-server rotate-secrets` 而无需重复传入 `--dsn`。
- **常用配置项**：

| CLI 参数 | 环境变量 | 默认值 | 说明 |
| :--- | :--- | :--- | :--- |
| `--env-file` | — | 自动探测 `conf/server.env` | 显式指定静态 `KEY=VALUE` 文件 |
| `--listen` | `ADDAX_LISTEN` | `:8080` | HTTP 监听地址 |
| `--data-dir` | `ADDAX_DATA_DIR` | `./data` | 默认 SQLite 与本地 Worker 状态目录 |
| `--dsn` | `ADDAX_DSN` | `<data-dir>/addax-server.db` | SQLite 路径或 `postgres://...` 连接串（覆盖 `ADDAX_DATA_DIR`；密码含特殊字符需 URL 编码） |
| `--auth` | `ADDAX_AUTH_ENABLED` | `false` | 启用 JWT 认证与 RBAC |
| `--jwt-secret` | `ADDAX_JWT_SECRET` | — | HS256 JWT 签名密钥 |
| `--secret-key` | `ADDAX_SECRET_KEY` | — | 数据源与告警凭据 AES-256-GCM 主密钥 |
| `--previous-secret-key` | `ADDAX_SECRET_KEY_PREVIOUS` | — | 密钥轮换期旧主密钥 |
| `--worker-token` | `ADDAX_WORKER_TOKEN` | — | Worker 注册共享令牌 |
| `--admin-user` / `--admin-password` | `ADDAX_ADMIN_USER` / `ADDAX_ADMIN_PASSWORD` | `admin` / `admin123` | 首次启用认证且用户表为空时初始化管理员 |
| `--local-worker` | `ADDAX_LOCAL_WORKER` | `true` | 是否启动内置本地 Worker |
| `--local-worker-id` | `ADDAX_LOCAL_WORKER_ID` | `local` | 内置本地 Worker ID |
| `--local-worker-slots` | `ADDAX_LOCAL_WORKER_SLOTS` | `20` | 内置本地 Worker 最大并发槽位 |
| `--local-worker-labels` | `ADDAX_LOCAL_WORKER_LABELS` | `local=true,zone=default` | 内置本地 Worker 标签 |
| `--addax-bin` | `ADDAX_BIN` | 自动探测同目录 `addax` | 内置本地 Worker 调用的 `addax` 路径 |
| `--web-dir` | `ADDAX_WEB_DIR` | — | 外置前端静态目录（覆盖内嵌 UI） |
| `--snapshot-retention-count` | `ADDAX_SNAPSHOT_RETENTION_COUNT` | `30` | 每表/独立任务保留执行快照数 |
| `--log-retention-days` | `ADDAX_LOG_RETENTION_DAYS` | `180` | 执行日志保留天数 |
| `--failure-retention-days` | `ADDAX_FAILURE_RETENTION_DAYS` | `365` | 失败事实保留天数（最小保护 `30`） |
| `--trade-calendar-url` | `ADDAX_TRADE_CALENDAR_URL` | — | 外部交易日历同步地址 |
| `--trade-calendar-timeout-ms` | `ADDAX_TRADE_CALENDAR_TIMEOUT_MS` | `15000` | 外部交易日历请求超时（毫秒） |

- **部署方式**：
  - **裸二进制**：复制 `conf/server.env.example` 为 `conf/server.env`，执行 `chmod 600 conf/server.env` 后直接运行 `./bin/addax-server`。
  - **systemd**：在 unit 文件中配置 `EnvironmentFile=/etc/addax/server.env`（进程环境变量优先级高于自动发现的文件）。
  - **Docker / K8s**：直接通过环境变量 / Secret 注入，无需挂载 `server.env`。
- **安全提示**：避免把含密码的 `postgres://...` DSN 直接写在命令行参数中（会出现在 `ps` 输出与 shell history）。启动日志与迁移输出会对 PostgreSQL DSN 中的密码自动脱敏为 `REDACTED`。

::: tip 持续更新
后续迁移项（如任务 JSON 参数差异、插件变更等）将在本文中持续补充。
:::
