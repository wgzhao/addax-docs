# Introduction & Architecture

## Positioning & Boundaries

Addax (`next`) is a next-generation **pure-Go offline batch data ingestion engine** purpose-built for **high single-host concurrency** (dozens to hundreds of concurrent jobs on one machine).

Rewritten from the ground up in Go, Addax ships as a single static binary (`CGO_ENABLED=0`) with ~20 MB resident memory per job, millisecond cold startup, and an order-of-magnitude throughput gain over JVM-based batch tools.

### Explicit Non-Goals

To keep the engine fast, predictable, and easy to operate, Addax intentionally draws clear boundaries:

- **No CDC or stream-batch unification**: real-time change capture belongs to dedicated streaming engines such as Flink CDC or SeaTunnel.
- **No schema evolution or orchestration**: DDL sync, catalog management, and scheduling are handled by companion management platforms such as `addax-admin`.
- **No distributed cluster coordinator**: Addax maximizes single-node efficiency and integrates cleanly with external schedulers (Airflow, DolphinScheduler, Cron, `addax-admin`).

---

## High-Level Architecture

Addax uses a **star topology paired with a columnar batch pipeline**. Every data source implements a minimal SPI (`spi.Reader` / `spi.Writer`), reducing N × M point-to-point integrations to N + M.

```mermaid
flowchart LR
    subgraph Sources["Data Sources"]
        S1["MySQL / PostgreSQL / Oracle / SQL Server"]
        S2["ClickHouse / Doris / StarRocks / BigQuery"]
        S3["HDFS / Hive / S3 / FTP / Excel / Text"]
        S4["MongoDB / Redis / ES / Kafka / Time-series"]
        S5["DM / Kingbase / DB2 / HANA / Sybase"]
    end

    subgraph Engine["Addax Go Engine (Single Static Binary)"]
        direction LR
        R["Reader.Plan()"] --> Q["Shared Split Queue"]
        Q --> W["Worker Goroutines"]
        W --> P["BoundedPool (Columnar Batch)"]
        P --> T["Transformer Pipeline"]
        T --> L["SpeedLimiter (Token Bucket)"]
        L --> WR["SplitWriter.WriteBatch()"]
        WR --> C["Atomic Checkpoint"]
    end

    subgraph Bridge["Shared addax-jdbc-bridge (On-Demand Single JVM)"]
        JB["Bounded JDBC Pool + Vendor JARs"]
    end

    S1 --> R
    S2 --> R
    S3 --> R
    S4 --> R
    S5 -.-> JB -.-> R
    WR --> Dest["Any Target (Atomic CommitJob)"]
```

---

## Core Design Principles

### 1. Columnar Batches & Bounded Memory Backpressure

Row-by-row object allocation creates severe heap and GC overhead at high throughput. Addax transfers data exclusively as contiguous columnar batches (`internal/columnar.Batch`):

- Each column stores values in compact typed slices (`[]int64`, `[]float64`, `[]bool`, `[]byte` + offsets + null bitmap).
- Batches are pre-allocated and recycled through `BoundedPool` under the `--max-memory` cap.
- When a writer slows down, pool slots fill up and apply natural **end-to-end backpressure** to reader goroutines, preventing OOM even when 100+ jobs run concurrently on one host.

### 2. Dynamic Split Queue & Idempotent Checkpoint Resume

```mermaid
flowchart TD
    Plan["Reader.Plan(concurrency) produces deterministic Splits"] --> Load["Checkpoint Store loads or initializes state"]
    Load --> Check{"Already jobCommitted?"}
    Check -- "Yes (--resume)" --> Done["Idempotent skip, exit 0"]
    Check -- "No" --> Prep["Writer.Prepare(schema)"]
    Prep --> Queue["Enqueue pending Splits"]
    Queue --> Workers["N Worker goroutines claim splits dynamically"]
    Workers --> Exec["ReadSplit -> Transform -> RateLimit -> WriteBatch -> Split.Commit"]
    Exec --> Mark["Atomically persist Split as COMMITTED"]
    Mark --> Commit["Writer.CommitJob() and mark jobCommitted"]
```

- **Dynamic work stealing**: workers claim splits from a shared channel rather than being statically bound to fixed groups, eliminating straggler skew.
- **Split-level resume**: with `--job-id` and `--state-dir`, every committed split is atomically persisted. Re-running with `--resume` skips completed splits, and resuming an already-committed job exits cleanly without re-truncating outputs.
- **RDBMS `preSql` & idempotency boundary**: resuming an uncommitted job still invokes `writer.Prepare()` and re-executes `preSql`, so avoid combining `--resume` with destructive `preSql` such as `TRUNCATE TABLE @table` or broad `DELETE` (use idempotent `writeMode` or re-run without `--resume`). Matching Java 6.x behavior, Addax intentionally does not synthesize automatic RDBMS idempotency primitives (range `DELETE + INSERT` or staging table `RENAME` / `EXCHANGE PARTITION`).

### 3. Strict Microsecond Temporal Semantics

- All temporal values are stored as `int64` microseconds (`UnixMicro`), covering BC through year 9999 with zero microsecond truncation.
- `TypeDate`, `TypeTimestamp` (naive wall-clock), and `TypeTimestampTZ` (UTC instant) are strictly separated and always read/written in `.UTC()`, independent of host `TZ` / `time.Local`.

### 4. Pure-Static First + Shared `addax-jdbc-bridge`

- **57 native pure-Go plugins** compile directly into one `CGO_ENABLED=0` static binary (MySQL, PostgreSQL, Oracle, SQL Server, ClickHouse, Doris, StarRocks, HDFS with Kerberos/Parquet/ORC+LZ4, S3, Kafka, MongoDB, Redis, Elasticsearch, TDengine, InfluxDB 2, IoTDB, BigQuery, etc.).
- **16 long-tail proprietary JDBC plugins** (DM, Kingbase, OceanBase, DB2, Sybase, SAP HANA, generic JDBC) route transparently to `addax-jdbc-bridge` — a single zero-dependency JVM daemon with per-datasource bounded connection pooling, HTTP `429` throttling, and on-demand auto-start.

### 5. Fail-Fast by Default & Dual Rate Limiting

- Any read, transform, or write error aborts immediately with a non-zero exit code unless `errorLimit.record` / `errorLimit.percentage` is explicitly configured.
- Token-bucket rate limiting supports both `speed.byte` (bytes/s) and `speed.record` (rows/s) to protect production databases.

---

## Architecture Comparison

| Aspect | Legacy JVM Engine (6.x) | Next-Gen Go Engine (`next`) |
| --- | --- | --- |
| Delivery | JDK + hundreds of MB of plugin jars | Single static binary (~28 MB, `CGO_ENABLED=0`) |
| Memory per job | 512 MB – 2 GB (JVM heap) | ~20 MB (`BoundedPool`) |
| 100 concurrent jobs | High OOM & GC pause risk | ~2 GB total RSS |
| Internal data model | Per-row boxed objects | Contiguous columnar `Batch` pool |
| Split scheduling | Static TaskGroup assignment | Shared dynamic split queue |
| Checkpoint resume | None | Atomic split-level `--resume` |
| Config formats | JSON | JSON / JSONC (comments) / YAML |
| Variable expansion | Shell-based | Native Go `${var}` / `${ENV}` + `${enc:...}` |
| Long-tail JDBC | One JVM per job | Shared on-demand `addax-jdbc-bridge` |
