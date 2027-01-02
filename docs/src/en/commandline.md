# Command Line Reference

## Usage

```bash
addax [flags] <job.(json|jsonc|yaml|yml)>
```

Flags may appear before or after the job file path.

::: tip Single `-` vs. double `--` prefix
Addax Go parses CLI flags with Go's standard library `flag` package, so every long option accepts both `--` and `-` prefixes (for example, `--parallelism 4` and `-parallelism 4` are equivalent). Running `addax -h` prints flags with a single `-` prefix by default per Go's `flag` package convention; both forms work identically.
:::

---

## Flags

### Inspection & Utilities

| Flag | Description |
| --- | --- |
| `-v`, `--version` | Print version, commit, build date, and Go platform info |
| `--list-plugins` | List all built-in reader and writer plugins |
| `--check` | Validate job parsing, variable expansion, transformers, and plugin init |
| `--dry-run` | Run `Reader.Plan()` and print inferred schema and splits without writing |
| `--encrypt <text>` | Encrypt a plaintext secret into `${enc:...}` format |

### Runtime & Overrides

| Flag | Default | Description |
| --- | --- | --- |
| `-p`, `--params <str>` | — | Job variables: `-p "-Dk1=v1 -Dk2=v2"`, `-p k=v`, or attached `-p"-Dk=v"` |
| `-D <k=v>` | — | Define a single variable (`-D k=v` or `-Dk=v`, repeatable, overrides `-p`) |
| `--core-config <path>` | Auto-discovered | Explicit path to `conf/core.json` |
| `--parallelism <n>` | From config | Override job parallelism when `> 0` |
| `--batch-size <n>` | `4096` | Rows per columnar `Batch` |
| `--max-memory <MB>` | `64` | `BoundedPool` memory cap in MB |
| `--speed-byte <n>` | From config | Override byte/s rate limit when `> 0` |
| `--speed-record <n>` | From config | Override record/s rate limit when `> 0` |
| `--report-interval <ms>` | `10000` | Periodic progress report interval in ms (`-1` disables) |

### Checkpoint & Resume

| Flag | Default | Description |
| --- | --- | --- |
| `--job-id <id>` | Auto-generated | Deterministic job ID for checkpointing |
| `--state-dir <dir>` | Disabled | Directory for split-level state files |
| `--resume` | `false` | Resume from existing checkpoint state for `--job-id` |

::: warning Caveat
When resuming an interrupted job before `CommitJob()` completes, Addax still calls `writer.Prepare()`, which re-executes `preSql`. Do not combine `--resume` with destructive RDBMS `preSql` (such as `TRUNCATE TABLE @table` or broad `DELETE`); use an idempotent `writeMode` (`replace` / `update` / `upsert`) or re-run the full job without `--resume`. See [Job Configuration — Checkpoint & Idempotent Resume](job-setup#_4-checkpoint-idempotent-resume).
:::

### Logging

| Flag | Default | Description |
| --- | --- | --- |
| `-L`, `--log-level <lvl>` | `info` | Log verbosity: `debug`, `info`, `warn`, `error`, `off` (or `ADDAX_LOG_LEVEL`) |
| `--log-dir <dir>` | Auto-discovered | Directory for per-run log files (`none` disables; or `ADDAX_LOG_DIR`) |
| `--no-log-file` | `false` | Write logs to stderr only |

---

## Exit Codes

| Code | Meaning |
| --- | --- |
| `0` | Success |
| `1` | Runtime error (config, plugin init, read/write, or validation failure) |
| `2` | Invalid CLI arguments or unknown log level |

---

## Exit Codes

Addax uses exit codes grouped by tens so scripts, schedulers, and external control planes can distinguish failure causes directly:

- Specific cause codes (`20` auth, `21` network, `22` timeout, `42` data) take precedence over generic stage codes (`30`/`31`/`32`/`43`).
- Unclassified failures still return `1` for backward compatibility.

| Exit Code | Name | Meaning / Typical Scenario | Suggested Auto-Retry |
| ---: | --- | --- | --- |
| `0` | `OK` | Job or subcommand completed successfully | — |
| `1` | `GENERAL_ERROR` | Unclassified error / fallback | No |
| `2` | `CLI_USAGE` | Invalid CLI flag, missing job path, invalid `-L` log level | No |
| `10` | `CONFIG_ERROR` | Job file missing, JSON/YAML syntax error, missing required field, undefined variable | No |
| `11` | `PLUGIN_NOT_FOUND` | Specified reader or writer plugin does not exist | No |
| `12` | `SECRET_ERROR` | Failed to decrypt `${enc:...}` secret | No |
| `20` | `AUTH_FAILED` | Authentication failure, bad password, Kerberos / permission denied, `Access denied` | No |
| `21` | `NETWORK_ERROR` | Connection refused, DNS failure, disconnect, `broken pipe`, `connection reset` | Yes |
| `22` | `TIMEOUT` | Connection timeout, query timeout, job deadline exceeded (`DeadlineExceeded`) | Yes |
| `30` | `SOURCE_SCHEMA_ERROR` | Source table or column not found, metadata introspection failure | No |
| `31` | `TARGET_SCHEMA_ERROR` | Target table or column not found, DDL / schema mismatch | No |
| `32` | `PARTITION_ERROR` | `Reader.Plan()` split planning failure or timeout | Depends |
| `40` | `EXECUTION_ERROR` | Generic failure during reader / writer init, read, write, or commit | No |
| `42` | `DATA_ERROR` | Dirty record limit exceeded, type conversion / parse error, overflow, primary key / unique constraint violation | No |
| `43` | `CHECKPOINT_ERROR` | Corrupt `--resume` checkpoint file or state I/O failure | No |
| `50` | `SYSTEM_RESOURCE` | Memory cap, disk full, unwritable temp/log directory | No |
| `51` | `EXTERNAL_PROC_ERROR` | External plugin / JDBC Bridge failed to start or exited abnormally | No |
| `130` | `INTERRUPTED_SIGINT` | Terminated by `SIGINT` (`128 + 2`) | No |
| `143` | `INTERRUPTED_SIGTERM` | Terminated by `SIGTERM` / cancelled (`128 + 15`) | No |

---

## `bin/addax.sh` Compatibility Mapping

| Legacy `addax.sh` Flag | Mapped Go `addax` Behavior |
| --- | --- |
| `-p` / `--params <args>` | Forwarded to `addax -p` without shell `eval` |
| `-v` / `--version` | Forwarded to `addax --version` |
| `-l` / `--logdir <dir>` | Forwarded to `addax --log-dir <dir>` |
| `-L` / `--loglevel <lvl>` | Forwarded to `addax -L <lvl>` |
| `-d` / `--debug` | Forwarded to `addax -L debug` |
| `-j` / `--jvm <opts>` | Ignored (no JVM) |
| `http(s)://...` job URL | Downloaded via `curl` to a temp file and cleaned up on exit |
| `gen -l` | Mapped to `addax --list-plugins` |
