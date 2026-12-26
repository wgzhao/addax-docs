# Quick Start

Addax Go Engine ships as a single static binary with no JVM required.

## 1. Install Addax

### Option 1: Pre-built Release Archive (Recommended)

Download the tarball for your platform from [GitHub Releases](https://github.com/wgzhao/Addax/releases) and extract it:

```bash
tar -xzf addax-<version>-linux-amd64.tar.gz
cd addax-<version>
```

Extracted layout:

```text
addax-<version>/
├── bin/
│   ├── addax          # Static binary with all 73 built-in plugins
│   └── addax.sh       # Thin wrapper for legacy scheduler compatibility
├── conf/
│   └── core.json      # Optional global defaults (zero-config if omitted)
├── job/
│   └── job.json       # Sample job
├── log/               # Per-run job logs
├── LICENSE
└── README.md
```

### Option 2: Build from Source

Requires Go 1.24+:

```bash
git clone -b next https://github.com/wgzhao/Addax.git
cd Addax

# Build native binary into bin/addax
make build

# Cross-compile static Linux amd64 binary into bin/addax-linux
make build-linux

# Install to /opt/app/addax (preserves existing conf/core.json)
make install
# Or customize destination
make install PREFIX=/usr/local/addax
```

---

## 2. Verify Installation

```bash
./bin/addax --version
./bin/addax --list-plugins
```

---

## 3. Run Your First Job

Use the bundled `job/job.json` (`streamreader` -> `streamwriter`, zero external dependencies):

```bash
# 1. Static validation (no data read/write)
./bin/addax --check job/job.json

# 2. Preview splits and inferred schema
./bin/addax --dry-run job/job.json

# 3. Execute
./bin/addax job/job.json
```

Logs and summary stats are written simultaneously to stderr and `log/addax_job_<timestamp>_<pid>.log`:

```text
Splits                    :   1 (exec=1 skip=0)
Memory (heap/sys)         : 4.30MB/18.35MB (gc=1)
Job start  at             : 2026-12-26 16:41:10
Job end    at             : 2026-12-26 16:41:10
Job took secs             :              0.002s
Total   bytes             :                 348
Average   bps             :            0.17MB/s
Average   rps             :           5000rec/s
Number of rec             :                  10
Failed record             :                   0
```

---

## 4. Legacy Scheduler Compatibility (`bin/addax.sh`)

Existing schedulers (such as `addax-admin`, DolphinScheduler, or Airflow) that invoke `bin/addax.sh` work without changes:

```bash
./bin/addax.sh -p "-Dbiz_date=20261226" -L info job/orders.json
./bin/addax.sh -j "-Xmx2G" -l /var/log/addax -L debug job/orders.json
```

---

## Next Steps

- [Job Configuration](job-setup) — JSON/JSONC/YAML, `conf/core.json` precedence, and variables
- [Command Line](commandline) — `--resume`, rate limits, and log levels
- [Plugins Overview](plugins) — all 73 built-in reader and writer plugins
