# Logging & Stats Report

Every Addax job writes structured logs simultaneously to **stderr** and a per-run file under **`log/`**.

## 1. Per-Run Log Files

- **Default directory**: `<addax_home>/log/` when invoked from an installed `bin/addax` layout, otherwise `./log/`.
- **Override or disable**: `--log-dir <dir>` (or `ADDAX_LOG_DIR`); disable with `--no-log-file` or `--log-dir=none`.
- **Naming**: `addax_<jobName>_<YYYYMMDD_HHMMSS>_<pid>.log`, preventing collisions across 100+ concurrent jobs on one host.

## 2. Log Levels (`-L` / `--log-level`)

| Level | Output |
| --- | --- |
| `debug` | Full diagnostics: column schema details, split IDs & payloads, pool sizing, writer prepare latency, per-split rows/bytes/duration |
| `info` | **Default**. Banner, redacted job JSON, startup summary, plan counts, periodic progress, and final stats table |
| `warn` | Warnings and errors only |
| `error` | Errors only |
| `off` | Suppresses routine runtime logs |

## 3. Summary Table

```text
2026-12-26 16:41:10.640 INFO  summary    - 
Splits                    :  16 (exec=16 skip=0)
Memory (heap/sys)         : 10.08MB/21.96MB (gc=3)
Job start  at             : 2026-12-26 16:41:10
Job end    at             : 2026-12-26 16:41:10
Job took secs             :              0.052s
Total   bytes             :            79995904
Average   bps             :         1480.01MB/s
Average   rps             :       19399364rec/s
Number of rec             :             1000000
Failed record             :                   0
```
