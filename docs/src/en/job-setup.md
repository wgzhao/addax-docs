# Job Configuration

Addax accepts **JSON**, **JSONC** (`//` and `/* ... */` comments), and **YAML** (`.yaml` / `.yml`) job definitions while preserving compatibility with existing Addax job schemas.

## 1. Configuration Precedence

```text
CLI Flags  >  Job File  >  conf/core.json  >  Built-in Defaults
```

- `conf/core.json` auto-discovery order: `--core-config` -> `<bin>/../conf/core.json` -> `<bin>/conf/core.json` -> `./conf/core.json`.
- Missing `conf/core.json` silently falls back to built-in defaults (zero-config ready).
- Active keys loaded from `conf/core.json`: `common.column.*`, `core.transport.channel.speed`, `core.transport.channel.byteCapacity`, `core.container.job.reportInterval`, `core.container.taskGroup.channel`, `core.server`. Deprecated JVM and legacy polling parameters are ignored.

---

## 2. Job Structure

```jsonc
{
  "job": {
    "setting": {
      "parallelism": 4,          // Worker concurrency (default: 1)
      "rateLimit": {
        "bytesPerSec": 10485760, // Optional byte/s rate limit (<= 0 disables)
        "rowsPerSec": 50000      // Optional record/s rate limit (<= 0 disables)
      },
      "errorLimit": {
        "record": 0,         // Max dirty records allowed (default: 0, Fail-Fast)
        "percentage": 0.0    // Max dirty ratio (0.0 ~ 1.0)
      }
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
            "table": ["orders"]
          }
        }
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
            "table": ["orders"]
          }
        }
      },
      "transformer": [
        {
          "name": "dx_trim",
          "parameter": { "columnIndex": 1 }
        }
      ]
    }
  }
}
```

::: tip Compatibility
Both object and array forms are accepted for `job.content` and `connection`; `jdbcUrl` accepts either a single string or an array of URLs for multi-database concurrent reads.
:::

---

## 3. Native Variable Expansion

`${var}` and `${ENV}` placeholders are expanded directly in Go with **no shell evaluation**, preventing quoting bugs and command injection.

```bash
# Individual -D flags
addax job/orders.json -D biz_date=2026-12-26 -D channel=8

# Attached -D flags
addax job/orders.json -Dbiz_date=2026-12-26 -Dchannel=8

# Legacy -p syntax
addax job/orders.json -p "-Dbiz_date=2026-12-26 -Dchannel=8"
```

Resolution order: CLI `-D` / `-p` > process environment variables (`os.Getenv`). `${enc:...}` placeholders are preserved for built-in credential decryption.

---

## 4. Checkpoint & Idempotent Resume

Enable split-level checkpointing without changing the job file:

```bash
# Initial run
addax job/orders.json --job-id ods_orders_20261226 --state-dir /var/lib/addax/state

# Resume after interruption (skips committed splits)
addax job/orders.json --job-id ods_orders_20261226 --state-dir /var/lib/addax/state --resume
```

Each committed split atomically updates `<state-dir>/<job-id>.state.json`. Once `CommitJob()` finishes, `jobCommitted: true` is persisted so subsequent `--resume` invocations exit cleanly without re-truncating committed outputs.

::: warning Caveat: do not combine `--resume` with destructive `preSql`
When resuming an interrupted job whose `CommitJob()` has not completed yet, Addax still calls `writer.Prepare()`, which re-executes `preSql`. If a job configures destructive `preSql` such as `TRUNCATE TABLE @table` or a broad `DELETE`, running `--resume` will wipe rows written by previously `COMMITTED` splits.

For RDBMS targets, do not combine `--resume` with destructive `preSql`: either use an idempotent `writeMode` (`replace` / `update` / `upsert`) without truncating on resume, or re-run the full job without `--resume`. Matching Java 6.x behavior, Addax intentionally does not synthesize automatic RDBMS idempotency primitives (such as range `DELETE + INSERT` or staging table `RENAME` / `EXCHANGE PARTITION`).
:::
