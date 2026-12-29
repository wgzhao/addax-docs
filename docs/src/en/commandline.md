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
