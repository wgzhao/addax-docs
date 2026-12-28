# Paimon Reader

The Paimon Reader plugin reads [Apache Paimon](https://paimon.apache.org/) tables directly. It shares the same catalog configuration style as [Paimon Writer](../writer/paimonwriter) and supports parallel split reading across channels, configured-order column projection, snapshot time-travel (`snapshotId`), tag reads (`tagName`), snapshot-range incremental reads (`startSnapshotId` / `endSnapshotId`), and arbitrary dynamic Paimon read options (`scanOptions`).

## Example

The following configuration reads the `test.test1` table from a local filesystem catalog and prints it to the terminal:

<<<@/public/assets/jobs/paimonreader.json

Save the above configuration file as `job/paimon2stream.json`

### Execute Collection Command

Execute the following command for data collection

```bash
bin/addax.sh job/paimon2stream.json
```

## Parameters

| Configuration       | Required | Type           | Default Value   | Description                                                                                                          |
| :------------------ | :------: | -------------- | --------------- | -------------------------------------------------------------------------------------------------------------------- |
| dbName              |   Yes    | string         | None            | Paimon database name                                                                                                 |
| tableName           |   Yes    | string         | None            | Paimon table name to read                                                                                            |
| paimonConfig        |   Yes    | json           | None            | Paimon catalog options; must include `warehouse`, and may include `metastore`, Hadoop, and Kerberos settings         |
| column              |    No    | `list<string>` | all columns     | Columns to read; `["*"]` or omitted reads all columns, see "Column Projection" below                                 |
| snapshotId          |    No    | long           | None            | Read a specific snapshot; mutually exclusive with `tagName` and `startSnapshotId`/`endSnapshotId`                    |
| tagName             |    No    | string         | None            | Read a specific tag; mutually exclusive with `snapshotId` and `startSnapshotId`/`endSnapshotId`                      |
| startSnapshotId     |    No    | long           | None            | Start snapshot for an incremental read (exclusive); mutually exclusive with `snapshotId` and `tagName`               |
| endSnapshotId       |    No    | long           | latest snapshot | End snapshot for an incremental read (inclusive); requires `startSnapshotId`                                         |
| incrementalScanMode |    No    | string         | `delta`         | Incremental scan mode; batch reads only support `delta`; requires `startSnapshotId`                                  |
| scanOptions         |    No    | json           | `{}`            | Dynamic Paimon read options passed via `table.copy`, for example `scan.timestamp-millis`                             |

### Catalog and Authentication

Entries in `paimonConfig` are passed directly into Paimon `Options`. Whenever `warehouse` uses a non-`file:` scheme (such as `hdfs://`, `s3a://`, or `oss://`), `metastore` is `hive`, or Kerberos is enabled, those entries are also populated into the Hadoop `Configuration`.

Example with HDFS and Kerberos authentication:

```json
"paimonConfig": {
  "warehouse": "hdfs:///warehouse/paimon",
  "metastore": "filesystem",
  "fs.defaultFS": "hdfs://namenode:8020",
  "hadoop.security.authentication": "kerberos",
  "kerberosPrincipal": "addax/node1@EXAMPLE.COM",
  "kerberosKeytabFilePath": "/etc/security/keytabs/addax.keytab"
}
```

When `hadoop.security.authentication` is set to `kerberos`, both `kerberosPrincipal` and `kerberosKeytabFilePath` are required; missing either fails during initialization.

### Column Projection

- `column` may be `["*"]`, omitted, or an explicit list of column names; explicit columns are emitted in the exact configured order.
- Column lookup matches exact case first and falls back to case-insensitive matching; unknown column names fail during job initialization.
- Complex types (`ARRAY`, `MAP`, `MULTISET`, `ROW`) are serialized as JSON strings with `null` map values and `ROW` fields preserved; non-string map keys are serialized as JSON string keys.

### Snapshot and Tag Reads

Without time-travel or incremental parameters, the plugin reads the latest state of the table (primary-key tables merge LSM levels and apply deletes automatically).

Read a historical snapshot by ID:

```json
{
  "snapshotId": "1"
}
```

Read a named tag:

```json
{
  "tagName": "tag-2026-12-01"
}
```

### Incremental Reads

Set `startSnapshotId` and optionally `endSnapshotId` to read incremental changes between snapshots:

```json
{
  "startSnapshotId": "1",
  "endSnapshotId": "5",
  "incrementalScanMode": "delta"
}
```

- `startSnapshotId` is exclusive and `endSnapshotId` is inclusive.
- When `endSnapshotId` is omitted, the latest snapshot is pinned at job initialization: `startSnapshotId == latest` completes normally with 0 rows, while `startSnapshotId` or `endSnapshotId` exceeding the latest snapshot (or an empty table) fails with a configuration error.
- Because Addax batch records do not carry retraction semantics, incremental reads always use Paimon's `delta` scan mode (reading newly added data files in the range without merging multiple updates of the same key or reflecting deletes). Any retraction rows (`UPDATE_BEFORE` / `DELETE`) produced by custom `scanOptions` are skipped with a warning log. Use a normal read or `snapshotId` when you need merged latest state with deletes applied.
- `snapshotId`, `tagName`, and `startSnapshotId`/`endSnapshotId` are mutually exclusive.

### Empty Tables and Parallel Splits

- An empty table (0 splits) or empty incremental range completes normally and emits 0 rows.
- `Job.split` plans splits once via `ReadBuilder.newScan().plan().splits()` and distributes disjoint split subsets round-robin across up to `min(speed.channel, splits.size())` tasks. Every task reads in parallel from the same planned snapshot with no duplicate rows.

## Data Type Mapping

| Paimon Data Type                  | Addax Type | Notes                                                            |
| --------------------------------- | ---------- | ---------------------------------------------------------------- |
| BOOLEAN                           | Boolean    |                                                                  |
| TINYINT / SMALLINT / INT / BIGINT | Long       |                                                                  |
| FLOAT / DOUBLE                    | Double     |                                                                  |
| DECIMAL                           | Double     | read from a BigDecimal text value, keeping the declared scale    |
| CHAR / VARCHAR / STRING           | String     |                                                                  |
| BINARY / VARBINARY                | Bytes      |                                                                  |
| DATE                              | Date       |                                                                  |
| TIME                              | Date       | nanoseconds are retained for writers that support that precision |
| TIMESTAMP / TIMESTAMP_LTZ         | Timestamp  | microsecond/nanosecond precision is preserved                    |
| ARRAY / MAP / MULTISET / ROW      | String     | converted to JSON text                                           |
| Other unlisted types (e.g. BLOB, VARIANT, GEOMETRY) | Unsupported | fails with a configuration error (`CONFIG_ERROR`) |
