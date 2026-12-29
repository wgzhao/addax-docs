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

::: tip Living document
Additional migration notes (job parameters, plugin differences, etc.) will be added here as the Go engine evolves.
:::
