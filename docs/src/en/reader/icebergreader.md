# Iceberg Reader

The Iceberg Reader plugin reads [Apache Iceberg](https://iceberg.apache.org/) tables directly without going through HiveServer2. It supports the `hadoop` and `hive` catalogs, column projection, snapshot time-travel across schema evolution, append-only incremental reads, and V2 delete files on snapshot reads.

## Example

The following configuration reads the `test.test1` table from a Hadoop catalog and prints it to the terminal:

<<<@/public/assets/jobs/icebergreader.json

Save the above configuration file as `job/iceberg2stream.json`

### Execute Collection Command

Execute the following command for data collection

```bash
bin/addax.sh job/iceberg2stream.json
```

## Parameters

| Configuration          | Required | Type           | Default Value    | Description                                                                                                   |
| :--------------------- | :------: | -------------- | ---------------- | ------------------------------------------------------------------------------------------------------------- |
| tableName              |   Yes    | string         | None             | Iceberg table to read, namespace separated by dots, for example `test.test1`                                  |
| catalogType            |   Yes    | string         | None             | Catalog type, currently `hadoop` or `hive`                                                                    |
| warehouse              |   Yes    | string         | None             | Warehouse location, for example `file:///tmp/iceberg`, `hdfs:///warehouse` or `s3a://bucket/warehouse`        |
| uri                    |    No    | string         | None             | Hive Metastore URI, required when `catalogType` is `hive`, for example `thrift://metastore:9083`              |
| column                 |    No    | `list<string>` | all columns      | Top-level columns to read; `["*"]` or omitted means all columns, see "Column Projection" below                |
| snapshotId             |    No    | long           | None             | Read a specific snapshot using its historical schema and applying V2 delete files, see "Snapshot Reads" below |
| startSnapshotId        |    No    | long           | None             | Start snapshot for an incremental read (exclusive); cannot be combined with `snapshotId`                      |
| endSnapshotId          |    No    | long           | current snapshot | End snapshot for an incremental read (inclusive); requires `startSnapshotId`                                  |
| hadoopConfig           |    No    | json           | `{}`             | Advanced Hadoop/catalog settings such as HA, Kerberos, or S3A parameters                                      |
| kerberosKeytabFilePath |    No    | string         | None             | Kerberos keytab file path, required when Kerberos authentication is enabled                                   |
| kerberosPrincipal      |    No    | string         | None             | Kerberos principal, for example `addax/node1@EXAMPLE.COM`, required when Kerberos authentication is enabled   |

### Catalog Configuration

With `catalogType: "hadoop"`, `warehouse` is used as the HadoopCatalog warehouse location. With `catalogType: "hive"`, `uri` connects to the Hive Metastore and `warehouse` is used as the table warehouse location:

```json
{
  "catalogType": "hive",
  "warehouse": "hdfs://namenode/warehouse",
  "uri": "thrift://metastore:9083",
  "tableName": "test.test1"
}
```

Entries in `hadoopConfig` are copied into the Hadoop `Configuration`, which is typically used for HDFS HA, S3A and similar settings. The plugin bundles `hadoop-aws` and the AWS SDK v1 modules, so an `s3a://` warehouse can be configured directly:

```json
"hadoopConfig": {
  "fs.s3a.endpoint": "http://minio:9000",
  "fs.s3a.access.key": "<access-key>",
  "fs.s3a.secret.key": "<secret-key>",
  "fs.s3a.path.style.access": "true",
  "fs.s3a.connection.ssl.enabled": "false"
}
```

If `hadoopConfig` sets `"hadoop.security.authentication": "kerberos"`, the plugin logs in with `kerberosPrincipal` and `kerberosKeytabFilePath`; missing either setting fails during job initialization.

### Column Projection

- `column` may be `["*"]`, omitted, or a list of top-level column names; explicit columns are emitted in the configured order.
- Column names are validated against the target schema: the current table schema for default reads, or the corresponding snapshot schema when `snapshotId` / `endSnapshotId` is specified.
- Nested column paths (such as `s.a`) are not supported and fail during job initialization. A whole `list` / `map` column is read as a JSON string.
- Default reads project against the current table schema, so a column added by a schema-only change (for example `ALTER TABLE ADD COLUMN`) is visible immediately as `null` even before a new data snapshot exists.

### Snapshot Reads

When neither `snapshotId` nor `startSnapshotId` is configured, the job pins the current snapshot at initialization so all tasks observe consistent data.

Set `snapshotId` to read a historical snapshot:

```json
{
  "snapshotId": "1234567890123456789"
}
```

A snapshot read uses that snapshot's historical schema (so the column layout from before schema evolution is preserved) and applies V2 position/equality delete files from the snapshot. When a snapshot predates a newly added column, the output follows the older snapshot schema.

### Incremental Reads

Set `startSnapshotId` and optionally `endSnapshotId` for an append-only incremental read:

```json
{
  "startSnapshotId": "1111111111111111111",
  "endSnapshotId": "2222222222222222222"
}
```

- `startSnapshotId` is exclusive and `endSnapshotId` is inclusive.
- If `endSnapshotId` is omitted, the job pins the current snapshot at initialization as the end snapshot.
- This mode uses Iceberg's `appendsBetween` / `appendsAfter` scan, which collects appended data files only and **does not apply V2 delete files**. A row appended and then deleted inside the interval can still appear; use a normal read or `snapshotId` when you need the latest snapshot view with deletes applied.
- `snapshotId` cannot be combined with `startSnapshotId` / `endSnapshotId`.

### Empty Tables and Concurrency

- An empty table (no snapshot) completes normally and emits 0 rows.
- Because `IcebergGenerics` scans the whole configured TableScan, `Job.split` currently always emits one task. A larger `speed.channel` logs a notice but still runs a single task, avoiding duplicate rows across channels.

## Data Type Mapping

| Iceberg Data Type          | Addax Type | Notes                                                            |
| -------------------------- | ---------- | ---------------------------------------------------------------- |
| BOOLEAN                    | Boolean    |                                                                  |
| INTEGER / LONG             | Long       |                                                                  |
| FLOAT / DOUBLE             | Double     |                                                                  |
| DECIMAL                    | Double     | read from a BigDecimal text value, keeping the declared scale    |
| DATE                       | Date       |                                                                  |
| TIME                       | Date       | nanoseconds are retained for writers that support that precision |
| TIMESTAMP / TIMESTAMP_NANO | Timestamp  | microsecond/nanosecond precision is preserved                    |
| STRING / UUID              | String     |                                                                  |
| FIXED / BINARY             | Bytes      |                                                                  |
| LIST / MAP                 | String     | converted to JSON text                                           |
| STRUCT                     | String     | Iceberg record text representation                               |
| Other unlisted types       | String     | text representation of the value                                 |
