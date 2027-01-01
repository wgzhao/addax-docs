# Migrating from Java to Go (`next`)

This guide tracks breaking changes, configuration updates, and migration steps when moving from Addax Java (6.x / `master`) to Addax Go (`next`).

## 1. Global `conf/core.json` (Breaking Change)

Addax Go (`next`) no longer supports Java Addax's deeply nested `core.json` layout. It uses a flat, self-describing schema instead. Because `conf/core.json` is updated once per deployment, replace it directly with the new layout.

### New `conf/core.json` example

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

### Field mapping

| Java (legacy) | Go (new) | Notes |
| :--- | :--- | :--- |
| `core.container.taskGroup.channel` | `parallelism` | Global default concurrency |
| `core.transport.channel.byteCapacity` (bytes) | `maxMemoryMB` (MB) | Bounded batch pool memory limit, now in MB |
| `core.container.job.reportInterval` | `reportIntervalMs` | Periodic progress report interval in milliseconds |
| `core.server.address` | `server.address` | `addax-admin` statistics reporting URL |
| `core.server.timeout` | `server.timeout` | Reporting request timeout in seconds (default `5`) |
| `core.transport.channel.speed.byte` | `rateLimit.bytesPerSec` | Global byte rate limit (`<= 0` = unlimited); **no longer derives concurrency** |
| `core.transport.channel.speed.record` | `rateLimit.rowsPerSec` | Global row rate limit (`<= 0` = unlimited); **no longer derives concurrency** |
| `common.column.*` | `column.*` | Default datetime/date/time formats, timezone, and encoding |
| `entry.jvm`, `entry.environment`, `flowControlInterval`, `capacity`, `sleepInterval` | Removed | Not applicable to the pure-Go engine |

## 2. Concurrency and rate limits are decoupled

- Concurrency precedence is now: `CLI --parallelism > job.setting.parallelism > core.json parallelism > 1`.
- `job.setting.speed.byte` / `job.setting.speed.record` and `core.json` `rateLimit` only throttle throughput via token buckets; they **never implicitly alter or override concurrency**.

## 3. RDBMS splitting: `splitMode: "sample"` removed

- Full-table `SELECT <pk> ... ORDER BY <pk>` sampling (`splitMode: "sample"`) has been removed to prevent expensive scans and plan timeouts on large tables.
- Only lightweight `MIN/MAX` range splitting (integer and date/timestamp keys) is used.
- Existing job JSON files that still set `"splitMode": "sample"` log a deprecation warning and fall back to `range` splitting instead of failing.
- String `splitPk` keys no longer trigger sampling and fall back to a single split.

## 4. `streamreader` split and output file behavior

In Addax Go (`next`), `streamreader` split planning is aligned with the RDBMS-family readers:

- **Default split count equals `parallelism`** (1:1), replacing the earlier `splitsPerChannel = 4` default and `1024`-row threshold fallback.
- **Total generated rows remain `parallelism * sliceRecordCount`**. When `parallelism` is omitted, `conf/core.json` defaults to `5`, so file writers such as `txtfilewriter` emit **5 files** by default (unlike Java Addax's single-file default).
- **New `reader.parameter.splitCount`**: sets an absolute split count (precedence: `splitCount > splitsPerChannel > 1`) without changing total generated rows. For example, set `"splitCount": 1` to emit a single file.
- Split count is capped at `totalRows` to avoid empty splits.

## 5. Full Migration from `addax-admin` (Java) to `addax-server`

`addax-server` ships with a built-in `migrate-from-admin` subcommand for **full-coverage, streaming, idempotent** migration from a Java `addax-admin` PostgreSQL database into an `addax-server` target store (SQLite or PostgreSQL).

### Two-layer full-table strategy

All large tables (execution logs, statistics, audit events, etc.) are streamed in batches (`--batch-size`, default `1000`) to avoid high memory usage while preserving every table:

1. **Layer A: Native domain tables**

| Legacy `addax-admin` table | Target `addax-server` table | ID mapping / notes |
| :--- | :--- | :--- |
| `etl_source` | `datasources` (`kind = 'reader'`) | `ds-src-<id>`; decrypts `pass` and `connect_config` |
| `etl_target` | `datasources` (`kind = 'writer'`) | `ds-tgt-<id>`; decrypts `connect_config` and sets `target_family` |
| `etl_table` | `collections` + `partition_bindings` | `col-tbl-<id>`; extracts `target_options.hdfs` partition bindings |
| `etl_column_mapping` / `etl_column` | `column_mappings` | Uses `etl_column_mapping` enriched with `etl_column` types and comments |
| `schema_change_log` | `schema_changes` | `sc-adm-<id>` |
| `etl_execution` / `etl_statistic` | `executions` | `exec-adm-<id>` (joined with stats); standalone stat rows become `exec-stat-<id>` |
| `addax_log` | `execution_logs` | Linked to `exec-adm-<execution_id>`; logs without `execution_id` create stub `exec-log-<id>` rows |

2. **Layer B: Full-fidelity preservation (`legacy_<table_name>`)**
   - Automatically discovers all remaining tables in the `public` schema (`etl_statistic`, `etl_jour`, `etl_failure`, `etl_job`, `etl_reconcile`, `alert_*`, `audit_event`, `users`, `authorities`, `sys_dict`, `sys_item`, `risk_log`, etc.) and copies them in streaming batches to `legacy_<table_name>`.
   - Skips `*_bak_*` snapshot tables and `flyway_schema_history` by default; pass `--skip-backups=false` to include them.

::: info Why string IDs are used
`addax-server` stores both reader and writer datasources in a unified `datasources` table across SQLite and PostgreSQL. Deterministic prefixed IDs (`ds-src-<id>`, `ds-tgt-<id>`, `col-tbl-<id>`) prevent primary-key collisions, preserve 1-to-1 traceability back to legacy integer IDs, and make repeated migration runs idempotent.
:::

### Credential decryption

The migrator implements `SecretCipher.java` decryption automatically:

- **`enc:v2:` (AES-256-GCM)**: decrypted with `ADDAX_SECRET_KEY` (and optional `ADDAX_SECRET_KEY_PREVIOUS` for key rotation), covering `etl_source.pass` and nested JSON values in `connect_config`.
- **Legacy alert channel `v1:`**: decrypted with `ALERT_SECRET_KEY` (falling back to `JWT_SECRET`) for `alert_channel.config_ciphertext`.

### Flags and environment variables

| Flag | Default | Environment fallback | Description |
| :--- | :--- | :--- | :--- |
| `--source-pg` | — | `DB_HOST` / `DB_PORT` / `DB_NAME` / `DB_USERNAME` / `DB_PASSWORD` (or `PG*`) | Source `addax-admin` PostgreSQL DSN (env vars auto-URL-encode special characters in passwords) |
| `--target-dsn` | `./data/addax-server.db` | — | Target `addax-server` DSN (SQLite file path or `postgres://...`) |
| `--secret-key` | — | `ADDAX_SECRET_KEY` | Active `enc:v2:` decryption key |
| `--previous-secret-key` | — | `ADDAX_SECRET_KEY_PREVIOUS` | Previous key for rotated `enc:v2:` secrets |
| `--alert-secret-key` | — | `ALERT_SECRET_KEY` | Legacy `v1:` alert channel decryption key |
| `--jwt-secret` | — | `JWT_SECRET` | Fallback key for legacy `v1:` alert channels |
| `--batch-size` | `1000` | — | Rows per streaming batch for large tables |
| `--dry-run` | `false` | — | Read-only inventory of source tables and row counts |
| `--skip-backups` | `true` | — | Skip `*_bak_*` tables and `flyway_schema_history` |

### Usage

Pass credentials via environment variables rather than CLI arguments:

```bash
export DB_HOST="127.0.0.1"
export DB_PORT="5432"
export DB_NAME="addax_admin"
export DB_USERNAME="addax_admin"
export DB_PASSWORD="<password>"
export ADDAX_SECRET_KEY="<addax-secret-key>"
export ALERT_SECRET_KEY="<alert-secret-key>"

# 1. Inspect all source tables and row counts (read-only)
addax-server migrate-from-admin --dry-run

# 2. Run the full migration (SQLite path or postgres://...)
addax-server migrate-from-admin \
  --target-dsn ./data/addax-server.db \
  --batch-size 2000
```

Upon completion, the command prints a JSON report summarizing migrated row counts, `decryptedSecrets` / `undecryptedSecrets`, and any warnings. Re-running the command after supplying missing keys safely updates records in place.

## 6. `addax-server` node concurrency: `CONCURRENT_LIMIT` removed

In Go `addax-server` (`next`), the **`CONCURRENT_LIMIT` entry in system dict `1000` has been removed**:

- **Per-node physical concurrency**: Now controlled directly by the Worker startup flag `--max-slots` (or `--local-worker-slots` for the built-in local worker in `addax-server`). The default value has been raised from `4` to **`20`** to match `addax-admin`'s previous default `CONCURRENT_LIMIT = 20`.
- **Dynamic concurrency weights**: `NODE_WEIGHTS` (hostname / Worker ID → `0.0 ~ 1.0`) scales each node's effective slot capacity in real time without restarting workers:
  ```text
  effectiveSlots = max(1, floor(maxSlots * weight))
  ```
- **Scheduling**: The scheduler skips workers that have reached `effectiveSlots` and dispatches to the least-loaded candidate by `activeSlots / effectiveSlots`.
- **Migration note**: Legacy `CONCURRENT_LIMIT` rows migrated from `addax-admin` are ignored and hidden from the settings UI. To configure a physical cap other than `20` for a node, pass `--max-slots=<N>` when starting that worker.

## 7. `addax-server` datasource credential encryption at rest (`ADDAX_SECRET_KEY`)

Go `addax-server` uses the same `enc:v2:` (AES-256-GCM) envelope format as `addax-admin` to protect sensitive keys (`password`, `passwd`, `secret`, `token`, `apiKey`, `privateKey`, `authorization`, `pass`) stored in `datasources.config_json`:

- **Opt-in (passthrough by default)**:
  - When `ADDAX_SECRET_KEY` (or `--secret-key`) is unset, `addax-server` runs in passthrough mode without encrypting credentials, preserving the zero-config local experience.
  - When configured, datasource create/update operations and `migrate-from-admin` transparently encrypt sensitive fields before persisting them and decrypt them on read at the store boundary (API responses remain masked as `******`).
- **Legacy plaintext compatibility & fail-fast reads**:
  - Existing plaintext datasource rows remain readable after enabling encryption. Once rows contain `enc:v2:` ciphertext, removing or mismatching `ADDAX_SECRET_KEY` fails fast on read instead of passing ciphertext as a database password.
- **Status & key rotation**:
  - Admins can inspect encryption state via `GET /api/v1/system/encryption-status` (`enabled`, `activeKeyFingerprint`, `encryptedDataSources`, `plaintextDataSources`, `decryptErrorCount`).
  - Use `addax-server rotate-secrets` to encrypt legacy plaintext rows or rotate keys with `ADDAX_SECRET_KEY_PREVIOUS`:

```bash
export ADDAX_SECRET_KEY="<new-secret-key>"
export ADDAX_SECRET_KEY_PREVIOUS="<old-secret-key>"
addax-server rotate-secrets --dsn ./data/addax-server.db
```

::: tip Living document
Additional migration notes (job parameters, plugin differences, etc.) will be added here as the Go engine evolves.
:::
