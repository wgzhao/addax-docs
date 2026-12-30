# Shared JDBC Bridge

The main `addax` binary stays purely static (`CGO_ENABLED=0`). For proprietary databases that rely on vendor-specific JDBC drivers (DM, Kingbase, OceanBase proprietary features, IBM DB2, Sybase, SAP HANA, etc.), Addax provides **`addax-jdbc-bridge`** — a zero-dependency shared JVM daemon.

## Why a Shared Single-JVM Daemon?

Spawning one JVM per concurrent job exhausts host memory at high concurrency. With `addax-jdbc-bridge`:

- **One resident JVM per host** serves dozens of concurrent Go `addax` processes over local HTTP/TCP.
- **Per-datasource bounded connection pooling & throttling**: fair semaphores enforce per-datasource (`--max-pool-size`, default `16`) and global (`--max-total-conns`, default `64`) limits, returning HTTP `429` when exhausted while Go clients automatically retry with exponential backoff.
- **On-demand auto-start & idle exit**: for localhost endpoints, `addax` coordinates via a cross-process lock file to launch a single daemon on demand and shuts it down automatically after `--idle-exit-sec` (default `600s`).

```mermaid
flowchart LR
    G1["addax (DM Job 1)"] --> B
    G2["addax (Kingbase Job 2)"] --> B
    G3["addax (DB2 Job N)"] --> B
    subgraph B["addax-jdbc-bridge (Single JVM, JDK 17+)"]
        P1["Bounded Pool (DM)"]
        P2["Bounded Pool (Kingbase)"]
        P3["Bounded Pool (DB2)"]
    end
    P1 --> DM["DM"]
    P2 --> KB["Kingbase"]
    P3 --> DB2["IBM DB2"]
```

## Routed Plugin Aliases

| Database | Reader | Writer |
| --- | --- | --- |
| Generic JDBC | `jdbcbridgereader` / `rdbmsreader` | `jdbcbridgewriter` / `rdbmswriter` |
| DM | `dmreader` | `dmwriter` |
| Kingbase | `kingbasereader` | `kingbasewriter` |
| OceanBase | `oceanbasereader` | `oceanbasewriter` |
| IBM DB2 | `db2reader` | `db2writer` |
| SAP HANA | `hanareader` | `hanawriter` |
| Sybase | `sybasereader` | `sybasewriter` |

## Quick Setup

1. Drop vendor JDBC driver JARs into `bridge/jdbc-bridge/drivers/` (or set `ADDAX_JDBC_DRIVERS_DIR`).
2. Either let `addax` auto-start the local daemon on demand, or start it explicitly (JDK 17+):

```bash
cd bridge/jdbc-bridge
nohup java -jar addax-jdbc-bridge.jar \
  --host 127.0.0.1 \
  --port 17654 \
  --drivers-dir ./drivers \
  --max-pool-size 16 \
  --max-total-conns 64 \
  --acquire-timeout-ms 30000 \
  --idle-timeout-sec 300 \
  --idle-exit-sec 0 \
  >/tmp/addax-jdbc-bridge.log 2>&1 </dev/null &
```

Inspect pool metrics anytime via `GET /health`:

```bash
curl http://127.0.0.1:17654/health
# {"status":"ok","activeConns":2,"idleConns":4,"pools":2,"maxPoolSize":16,"maxTotalConns":64}
```

## Environment Variables

| Variable | Default | Description |
| --- | --- | --- |
| `ADDAX_JDBC_BRIDGE` | `http://127.0.0.1:17654` | Default bridge endpoint (`http://host:port`) |
| `ADDAX_JDBC_BRIDGE_AUTOSTART` | `1` | Set `0` or `false` to disable on-demand auto-start |
| `ADDAX_JDBC_BRIDGE_DIR` | Auto-discovered | Directory containing `AddaxJdbcBridge` (`.jar`/`.class`/`.java`) |
| `ADDAX_JDBC_DRIVERS_DIR` | `<bridge_dir>/drivers` | Directory containing vendor JDBC JARs |
| `ADDAX_JDBC_BRIDGE_MAX_POOL_SIZE` | `16` | Max concurrent connections per datasource |
| `ADDAX_JDBC_BRIDGE_MAX_TOTAL_CONNS` | `64` | Global max concurrent connections across all datasources |
| `ADDAX_JDBC_BRIDGE_IDLE_EXIT_SEC` | `600` | Idle auto-shutdown timeout (seconds) when auto-started |
