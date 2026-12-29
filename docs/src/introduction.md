# Addax 简介与架构设计

## 定位与边界

Addax 是面向**纯离线批量采集**与**单机高并发（数十至上百并发任务）**场景的新一代纯 Go 数据同步引擎。

与上一代基于 JVM 的实现相比，`next` 分支采用 Go 语言从零重构，以单一静态二进制（`CGO_ENABLED=0`）交付，将单任务常驻内存压缩至 ~20 MB 级别、冷启动缩短至毫秒级，并在吞吐与稳定性上实现数量级提升。

### 明确的非目标（Non-Goals）

为了保持架构极致简洁、稳定与高效，Addax 明确划定边界：

- **不做 CDC / 流批一体**：实时变更捕获与流计算交由 Flink CDC / SeaTunnel 等专职引擎。
- **不做 Schema 演进与作业编排**：表结构探测、DDL 同步与任务编排交由配套管理平台 `addax-admin` 完成。
- **不做分布式集群调度**：专注单机极速执行，通过外部调度器（Airflow、DolphinScheduler、Cron、`addax-admin` 等）完成多机编排。

---

## 总体架构

Addax 采用**星型连接 + 列式批处理流水线**架构：所有数据源通过统一的 SPI 接口（`spi.Reader` / `spi.Writer`）接入核心引擎，任意源端与目的端均可自由组合，将 N × M 网状同步链路简化为 N + M。

```mermaid
flowchart LR
    subgraph Sources["数据源"]
        S1["MySQL / PostgreSQL / Oracle / SQL Server"]
        S2["ClickHouse / Doris / StarRocks / BigQuery"]
        S3["HDFS / Hive / S3 / FTP / Excel / Text"]
        S4["MongoDB / Redis / ES / Kafka / 时序库"]
        S5["达梦 / 金仓 / DB2 / HANA / Sybase"]
    end

    subgraph Engine["Addax Go Engine (单静态二进制)"]
        direction LR
        R["Reader.Plan()"] --> Q["共享 Split 队列"]
        Q --> W["Worker 协程池"]
        W --> P["BoundedPool (列式 Batch)"]
        P --> T["Transformer 流水线"]
        T --> L["SpeedLimiter (令牌桶)"]
        L --> WR["SplitWriter.WriteBatch()"]
        WR --> C["Checkpoint 原子落盘"]
    end

    subgraph Bridge["共享 addax-jdbc-bridge (按需单 JVM)"]
        JB["有界连接池 + 厂商 JDBC JAR"]
    end

    S1 --> R
    S2 --> R
    S3 --> R
    S4 --> R
    S5 -.-> JB -.-> R
    WR --> Dest["任意目标端 (CommitJob 原子提交)"]
```

---

## 核心设计原理

### 1. 列式批处理与有界内存池（`columnar.Batch` + `BoundedPool`）

传统逐行 `Record` / `Column` 对象模型在热路径上会产生海量小对象堆分配与 GC 压力。Addax 在 `internal/columnar` 中以**连续内存列式批（`Batch`）**作为内部唯一数据载体：

- 每列以紧凑类型切片（`[]int64`、`[]float64`、`[]bool`、`[]byte` + `Offsets` + `Nulls` 位图）连续存储；
- 所有 `Batch` 由 `BoundedPool` 按 `--max-memory` 上限预分配与复用；
- 当下游写入变慢时，池槽耗尽自然形成**端到端背压**，上游读取协程自动阻塞，彻底杜绝单机多任务场景下的 OOM。

### 2. 动态分片队列与分片级断点续传

```mermaid
flowchart TD
    Plan["Reader.Plan(concurrency) 产出确定性 Split 列表"] --> Load["Checkpoint Store 加载或初始化状态"]
    Load --> Check{"是否已 jobCommitted?"}
    Check -- "是 (--resume)" --> Done["幂等跳过，直接返回成功"]
    Check -- "否" --> Prep["Writer.Prepare(schema)"]
    Prep --> Queue["待执行 Split 放入共享通道"]
    Queue --> Workers["N 个 Worker 协程动态抢占消费"]
    Workers --> Exec["ReadSplit -> Transform -> RateLimit -> WriteBatch -> Split.Commit"]
    Exec --> Mark["原子持久化该 Split 为 COMMITTED"]
    Mark --> Commit["全部完成后 Writer.CommitJob() 并标记 jobCommitted"]
```

- **动态抢占，消除长尾倾斜**：不再将任务静态平均绑定给固定线程组，所有 Worker 协程从共享 `Split` 队列动态拉取，快协程自动分担更多分片。
- **分片级幂等续传**：开启 `--job-id` 与 `--state-dir` 后，每个分片提交完成即原子持久化状态；作业因网络抖动或进程被杀中断后，追加 `--resume` 即可跳过已完成分片，对已完成作业二次 `--resume` 也能安全幂等退出。
- **RDBMS `preSql` 与幂等边界**：作业尚未完成 `CommitJob()` 前执行 `--resume` 仍会调用 `writer.Prepare()` 并重跑 `preSql`，因此不要将 `--resume` 与 `TRUNCATE TABLE @table`、大范围 `DELETE` 等破坏性 `preSql` 混用（建议改用幂等 `writeMode` 或去掉 `--resume` 重跑）。与 Java 6.x 一致，Addax 刻意不自动合成 RDBMS 幂等原语（如范围 `DELETE + INSERT` 或临时表 `RENAME` / `EXCHANGE PARTITION`）。

### 3. 统一微秒级时间与时区语义

- 所有时间类型在列式 `Batch` 中统一以 `int64` 微秒（`UnixMicro`）存储，支持公元前至 9999 年且无微秒截断。
- 严格区分三种时间语义：`TypeDate`（日期零点微秒）、`TypeTimestamp`（无时区墙钟微秒）与 `TypeTimestampTZ`（UTC Instant 微秒），统一以 `.UTC()` 读写，完全不依赖宿主机 `TZ` / `time.Local`。

### 4. 纯静态优先 + 共享 `addax-jdbc-bridge`

- **57 个主流插件纯 Go 原生内置**：MySQL、PostgreSQL、Oracle、SQL Server、ClickHouse、Doris、StarRocks、HDFS（含纯 Go Kerberos、Parquet、ORC+LZ4/Snappy/Zstd）、S3、Kafka、MongoDB、Redis、Elasticsearch、TDengine、InfluxDB 2、IoTDB、BigQuery 等全部编译进单一静态二进制（`CGO_ENABLED=0`）。
- **16 个长尾厂商插件走共享 JDBC Bridge**：达梦（DM）、人大金仓（Kingbase）、OceanBase、DB2、Sybase、SAP HANA 与通用 JDBC 数据源，通过零依赖常驻守护进程 `addax-jdbc-bridge` 复用单个 JVM（支持按需自动拉起、分库有界连接池限流与空闲自动退出），避免单机并发任务拉起上百个 JVM。

### 5. 默认 Fail-Fast 与精确流控

- **默认 Fail-Fast**：任何读取、转换或写入错误默认立即终止并以非 0 退出码暴露，禁止静默吞错退出 0；如需容忍少量脏数据，可显式配置 `errorLimit.record` 或 `errorLimit.percentage`。
- **双维度令牌桶限速**：支持 `speed.byte`（字节/秒）与 `speed.record`（行/秒）实时限流，保护生产库不被采集打满。

---

## 架构演进对比

| 维度 | 旧版 JVM 架构（6.x） | 新一代 Go 架构（`next`） |
| --- | --- | --- |
| 交付形态 | JDK + 数百 MB 插件目录 | 单一静态二进制（~28 MB，`CGO_ENABLED=0`） |
| 单任务常驻内存 | 512 MB – 2 GB（受限于 JVM 堆） | ~20 MB（`BoundedPool` 有界内存） |
| 单机 100 并发任务 | 极易内存耗尽或频繁 Full GC | 总内存 ~2 GB，平稳运行 |
| 内部数据模型 | 逐行 `Record` / `Column` 堆对象 | 连续列式 `columnar.Batch` 复用池 |
| 分片调度 | 静态分配至 TaskGroup | 共享队列多协程动态抢占 |
| 断点续传 | 无 | 分片级原子 Checkpoint + `--resume` 幂等续传 |
| 作业配置格式 | JSON | JSON / JSONC（带注释）/ YAML |
| 变量与密码 | 经 Shell 传递，易转义出错 | Go 原生 `${var}` / `${ENV}` 替换 + `${enc:...}` |
| 长尾 JDBC 源 | 每作业起独立 JVM | 共享单 JVM `addax-jdbc-bridge`（按需拉起 + 连接池限流） |
