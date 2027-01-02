# 命令行参考

## 基本语法

```bash
addax [flags] <job.(json|jsonc|yaml|yml)>
```

所有 Flag 既可以放在作业文件路径之前，也可以放在作业文件路径之后。

::: tip 关于单横线 `-` 与双横线 `--`
Addax Go 引擎使用 Go 标准库 `flag` 解析参数，所有长参数同时支持 `--` 和 `-` 前缀（例如 `--parallelism 4` 与 `-parallelism 4` 等价）。直接执行 `addax -h` 时，帮助信息按 Go 标准库默认格式统一显示为单 `-` 前缀，两种写法均可正常使用。
:::

---

## 完整参数列表

### 信息与辅助子命令

| 参数 | 说明 |
| --- | --- |
| `-v`, `--version` | 打印 Addax 版本号、Git Commit、构建时间与 Go 平台信息后退出 |
| `--list-plugins` | 列出全部内置 Reader 与 Writer 插件名称后退出 |
| `--check` | 静态校验作业文件解析、变量替换、Transformer 与插件初始化，不读写数据 |
| `--dry-run` | 执行 `Reader.Plan()` 预览分片列表与推导出的列 Schema，不写入任何数据 |
| `--encrypt <text>` | 将明文密码加密为 `${enc:...}` 格式并输出后退出 |

### 变量与配置覆盖

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `-p`, `--params <str>` | — | 作业变量参数，支持 `-p "-Dk1=v1 -Dk2=v2"`、`-p k=v` 及附着写法 `-p"-Dk=v"`（可重复） |
| `-D <k=v>` | — | 定义单个作业变量，支持 `-D k=v` 与 `-Dk=v`（可重复，优先级高于 `-p`） |
| `--core-config <path>` | 自动发现 | 显式指定 `conf/core.json` 路径 |
| `--parallelism <n>` | 作业配置 | 覆盖作业并发度（`> 0` 时生效） |
| `--batch-size <n>` | `4096` | 每个列式 `Batch` 包含的最大行数 |
| `--max-memory <MB>` | `64` | `BoundedPool` 有界内存上限（MB），覆盖 `conf/core.json` 中的 `byteCapacity` |
| `--speed-byte <n>` | 作业配置 | 覆盖字节/秒限速（`> 0` 时生效） |
| `--speed-record <n>` | 作业配置 | 覆盖记录/秒限速（`> 0` 时生效） |
| `--report-interval <ms>` | `10000` | 周期性进度汇报间隔（毫秒）；`-1` 关闭周期汇报，`0` 使用配置默认值 |

### 断点续传（Checkpoint）

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `--job-id <id>` | 自动生成 | 指定确定性作业 ID（与 `--state-dir` 配合启用分片级 Checkpoint） |
| `--state-dir <dir>` | 空（禁用） | 分片状态持久化目录 |
| `--resume` | `false` | 从已有状态文件恢复执行，跳过已完成分片；已提交作业幂等跳过 |

::: warning 注意
作业未完成 `CommitJob()` 前执行 `--resume` 仍会调用 `writer.Prepare()` 并重新执行 `preSql`。对于 RDBMS 目标端，请勿将 `--resume` 与 `TRUNCATE TABLE @table` 或大范围 `DELETE` 等破坏性 `preSql` 混用；建议改用幂等 `writeMode`（`replace` / `update` / `upsert`）或去掉 `--resume` 全量重跑。详见 [作业配置 — 断点续传配置](job-setup#_5-断点续传配置)。
:::

### 日志与诊断

| 参数 | 默认值 | 说明 |
| --- | --- | --- |
| `-L`, `--log-level <lvl>` | `info` | 日志级别：`debug`、`info`、`warn`、`error`、`off`（也支持环境变量 `ADDAX_LOG_LEVEL`） |
| `--log-dir <dir>` | 自动发现 | 作业日志落盘目录（默认 `<addax_home>/log` 或 `./log`；设为 `none` 关闭；也支持 `ADDAX_LOG_DIR`） |
| `--no-log-file` | `false` | 仅输出到终端，不生成日志文件 |

---

## 常用示例

```bash
# 加密数据库密码
addax --encrypt 'MySecret#2026'

# 校验配置并预览分片
addax --check job/orders.json -D biz_date=2026-12-26
addax --dry-run job/orders.json -D biz_date=2026-12-26

# 8 并发 + 128 MB 内存上限 + 50 MB/s 限速执行
addax job/orders.json --parallelism 8 --max-memory 128 --speed-byte 52428800

# 开启 DEBUG 日志排查分片与 Schema 问题
addax job/orders.json -L debug

# 开启分片级断点续传
addax job/orders.json --job-id daily_orders_20261226 --state-dir /var/lib/addax/state --resume
```

---

## 退出码规范

Addax 使用按十位分段的退出码，便于脚本、调度器与外部控制面直接判断失败原因：

- 明确原因码（`20` 认证、`21` 网络、`22` 超时、`42` 数据）优先于通用阶段码（`30`/`31`/`32`/`43`）。
- 未命中具体规则的错误统一返回 `1`，保持向后兼容。

| 退出码 | 名称 | 含义 / 典型场景 | 建议自动重试 |
| ---: | --- | --- | --- |
| `0` | `OK` | 作业或子命令执行成功 | — |
| `1` | `GENERAL_ERROR` | 未分类错误 / 兜底 | 否 |
| `2` | `CLI_USAGE` | 命令行参数错误（未知 Flag、缺少作业路径、非法 `-L` 日志级别等） | 否 |
| `10` | `CONFIG_ERROR` | 作业文件不存在、JSON/YAML 语法错误、必填项缺失、变量未定义 | 否 |
| `11` | `PLUGIN_NOT_FOUND` | 指定的 reader / writer 插件不存在 | 否 |
| `12` | `SECRET_ERROR` | 密码 / 密文 `${enc:...}` 解密失败 | 否 |
| `20` | `AUTH_FAILED` | 认证失败、密码错误、Kerberos / 权限不足、`Access denied` | 否 |
| `21` | `NETWORK_ERROR` | 连接拒绝、DNS 失败、断连、`broken pipe`、`connection reset` | 是 |
| `22` | `TIMEOUT` | 连接超时、查询超时、任务整体超时（`DeadlineExceeded`） | 是 |
| `30` | `SOURCE_SCHEMA_ERROR` | 源表不存在、源字段不存在、元数据探测失败 | 否 |
| `31` | `TARGET_SCHEMA_ERROR` | 目标表不存在、目标字段不存在、DDL / Schema 不匹配 | 否 |
| `32` | `PARTITION_ERROR` | `Reader.Plan()` 分片规划失败或超时 | 视情况 |
| `40` | `EXECUTION_ERROR` | Reader / Writer 初始化、读写、提交阶段通用失败 | 否 |
| `42` | `DATA_ERROR` | 脏数据超阈值、类型转换 / 解析失败、溢出、主键 / 唯一约束冲突 | 否 |
| `43` | `CHECKPOINT_ERROR` | `--resume` 断点文件损坏、状态读写失败 | 否 |
| `50` | `SYSTEM_RESOURCE` | 内存上限、磁盘满、临时目录不可写、日志文件创建失败 | 否 |
| `51` | `EXTERNAL_PROC_ERROR` | 外部插件 / JDBC Bridge 进程启动失败或异常退出 | 否 |
| `130` | `INTERRUPTED_SIGINT` | 收到 `SIGINT`（`128 + 2`） | 否 |
| `143` | `INTERRUPTED_SIGTERM` | 收到 `SIGTERM` / 被取消（`128 + 15`） | 否 |

---

## `bin/addax.sh` 兼容映射表

| 旧版 `addax.sh` 参数 | Go `addax` 行为 |
| --- | --- |
| `-p` / `--params <args>` | 直接透传为 `addax -p`（不经 Shell `eval`） |
| `-v` / `--version` | 转发为 `addax --version` |
| `-l` / `--logdir <dir>` | 转发为 `addax --log-dir <dir>` |
| `-L` / `--loglevel <lvl>` | 转发为 `addax -L <lvl>` |
| `-d` / `--debug` | 转发为 `addax -L debug` |
| `-j` / `--jvm <opts>` | 静默忽略（Go 引擎无 JVM） |
| `http(s)://...` 远程作业 URL | 自动用 `curl` 下载至临时文件后执行并在退出时清理 |
| `gen -l` | 映射为 `addax --list-plugins` |
