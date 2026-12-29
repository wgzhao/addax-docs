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

| 退出码 | 含义 |
| --- | --- |
| `0` | 作业或子命令执行成功 |
| `1` | 运行期错误（配置解析失败、插件初始化失败、读写/校验错误） |
| `2` | 命令行参数错误（未知 Flag、缺少作业路径、非法 `-L` 日志级别等） |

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
