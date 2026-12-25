# Delta Lake Reader

The Delta Lake Reader plugin reads [Delta Lake](https://delta.io/) tables directly via [Delta Kernel Java](https://docs.delta.io/delta-kernel-java/) without requiring Spark, HiveServer2, or an external catalog. It connects directly by table path (`file://`, `hdfs://`, `s3a://`) and supports column projection, multi-channel parallel file splits, Time Travel by version or timestamp, schema evolution reads, and transparent Deletion Vectors filtering.

## Example

The following configuration reads a Delta table at `file:///tmp/delta/users` and prints records to the terminal:

<<<@/public/assets/jobs/deltalakereader.json

Save the above configuration file as `job/deltalake2stream.json`

### Execute Collection Command

Execute the following command for data collection

```bash
bin/addax.sh job/deltalake2stream.json
```

## Parameters

| Configuration          | Required | Type           | Default Value | Description                                                                                                                |
| :--------------------- | :------: | -------------- | ------------- | -------------------------------------------------------------------------------------------------------------------------- |
| path                   |   Yes    | string         | None          | Delta table path, for example `file:///tmp/delta/users`, `hdfs://namenode/delta/users`, or `s3a://bucket/users`            |
| column                 |    No    | `list<string>` | all columns   | Top-level column names to read; `["*"]` or omitted reads all columns in schema order                                       |
| version                |    No    | long           | None          | Time Travel table version (starting from `0`); mutually exclusive with `timestamp`                                         |
| timestamp              |    No    | string / long  | None          | Time Travel timestamp; mutually exclusive with `version`, see "Time Travel" below                                          |
| hdfsSitePath           |    No    | string         | None          | Path to an external `hdfs-site.xml` loaded into Hadoop `Configuration` before `hadoopConfig` (useful for HDFS HA clusters) |
| hadoopConfig           |    No    | json           | `{}`          | Key-value entries passed to Hadoop `Configuration` (overrides `hdfsSitePath`; e.g. HDFS HA, S3A, Kerberos)                 |
| kerberosKeytabFilePath |    No    | string         | None          | Kerberos keytab file path, required when Kerberos authentication is enabled                                                |
| kerberosPrincipal      |    No    | string         | None          | Kerberos principal, for example `addax/node1@EXAMPLE.COM`, required when Kerberos authentication is enabled                |

### Storage and Authentication

The current release connects directly to the Delta table directory path (Hive Metastore and Unity Catalog are not used yet). The plugin bundles lightweight `hadoop-aws` dependencies so `s3a://` paths work out of the box with AWS S3, MinIO, and S3-compatible object stores without extra JARs. `hdfsSitePath` is loaded first if configured, and entries in `hadoopConfig` are copied into Hadoop `Configuration` on top:

```json
"hadoopConfig": {
  "fs.s3a.endpoint": "http://minio:9000",
  "fs.s3a.access.key": "<access-key>",
  "fs.s3a.secret.key": "<secret-key>",
  "fs.s3a.path.style.access": "true",
  "fs.s3a.connection.ssl.enabled": "false"
}
```

When `hadoopConfig` (or `hdfs-site.xml`) sets `"hadoop.security.authentication": "kerberos"`, the plugin authenticates using `kerberosPrincipal` and `kerberosKeytabFilePath` and fails fast during initialization if either is missing.

### Column Projection and Schema Evolution

- `column` accepts `["*"]`, omitted, or an explicit list of top-level column names; explicit columns are emitted in the configured order.
- Column names are validated against the resolved snapshot schema (latest schema for normal reads, or the historical schema when `version` / `timestamp` is set).
- When reading tables after schema evolution, columns missing in older Parquet files are automatically returned as `null`.
- Nested column paths (such as `s.a`) are not supported; `ARRAY`, `MAP`, and `STRUCT` columns are serialized as JSON strings.

### Time Travel

When neither `version` nor `timestamp` is specified, `Job.init()` pins the table's latest version so all parallel tasks read the exact same snapshot.

- **By version**:

```json
{
  "path": "file:///tmp/delta/users",
  "version": 0
}
```

- **By timestamp**: accepts epoch milliseconds (`long` or numeric string), ISO-8601 instants/offsets (such as `2025-01-01T12:00:00Z`), `yyyy-MM-dd HH:mm:ss` with optional 1–9 fractional second digits (such as `2025-01-01 12:00:00.123456`), or `yyyy-MM-dd` (interpreted in UTC when no timezone is given):

```json
{
  "path": "file:///tmp/delta/users",
  "timestamp": "2025-01-01 12:00:00"
}
```

`version` and `timestamp` cannot be specified together.

### Deletion Vectors, Empty Tables, and Concurrency

- **Deletion Vectors**: handled transparently through Delta Kernel's `Scan.transformPhysicalData` selection vector; deleted rows are filtered out automatically without extra configuration.
- **Empty tables**: a Delta table with 0 active data files completes normally and emits 0 rows.
- **Parallel reads**: `Job.split()` distributes active Parquet files round-robin across up to `speed.channel` tasks.

## Data Type Mapping

| Delta Lake Data Type      | Addax Type | Notes                                                              |
| ------------------------- | ---------- | ------------------------------------------------------------------ |
| BOOLEAN                   | Boolean    |                                                                    |
| BYTE / SHORT / INT / LONG | Long       |                                                                    |
| FLOAT / DOUBLE            | Double     |                                                                    |
| DECIMAL                   | Double     | read as `BigDecimal`, preserving declared scale                    |
| DATE                      | Date       |                                                                    |
| TIMESTAMP                 | Timestamp  | preserves microsecond precision (UTC instant)                      |
| TIMESTAMP_NTZ             | Timestamp  | preserves microsecond precision and wall-clock time across locales |
| STRING                    | String     |                                                                    |
| BINARY                    | Bytes      |                                                                    |
| ARRAY / MAP / STRUCT      | String     | serialized as JSON text (preserving `null` entries)                |
