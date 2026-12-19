# Delta Lake Writer

The Delta Lake Writer plugin writes data directly to [Delta Lake](https://delta.io/) table directories via [Delta Kernel Java](https://docs.delta.io/delta-kernel-java/) without requiring Spark or an external catalog. It supports automatic table creation, `append` and `overwrite`/`truncate` modes, partitioned tables, top-level nullable column schema evolution (`mergeSchema`), and multi-channel parallel Parquet writes with a single atomic commit in `Job.post()`.

## Example

The following configuration reads a CSV file and writes it into a partitioned local Delta table at `file:///tmp/delta/users`:

<<<@/public/assets/jobs/deltalakewriter.json

Save the above configuration file as `job/txt2deltalake.json`

### Execute Collection Command

Execute the following command for data collection

```bash
bin/addax.sh job/txt2deltalake.json
```

## Parameters

| Configuration          | Required    | Type           | Default Value         | Description                                                                                                                               |
| :--------------------- | :---------: | -------------- | --------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| path                   |     Yes     | string         | None                  | Target Delta table path, for example `file:///tmp/delta/users`, `hdfs://namenode/delta/users`, or `s3a://bucket/users`                    |
| column                 | Conditional | `list<object>` | existing table schema | Column definitions with `name` and `type`; **required** when creating a new table, see "Column Definitions" below                         |
| writeMode              |     No      | string         | `append`              | Write mode: `append`, or `overwrite` / `truncate` (replaces all active data in the table)                                                 |
| partitionColumn        |     No      | `list<string>` | `[]`                  | Partition column names; must exist in `column` when creating a table; if set on an existing table, must match its existing partition spec |
| mergeSchema            |     No      | boolean        | `false`               | Allow appending new nullable top-level columns to an existing Delta table, see "Schema Evolution" below                                   |
| batchSize              |     No      | int            | `4096`                | Number of rows buffered per partition before flushing a Parquet batch                                                                     |
| hdfsSitePath           |     No      | string         | None                  | Path to an external `hdfs-site.xml` loaded into Hadoop `Configuration` before `hadoopConfig` (useful for HDFS HA clusters)                |
| hadoopConfig           |     No      | json           | `{}`                  | Key-value entries passed to Hadoop `Configuration` (overrides `hdfsSitePath`; e.g. HDFS HA, S3A, Kerberos)                                |
| kerberosKeytabFilePath |     No      | string         | None                  | Kerberos keytab file path, required when Kerberos authentication is enabled                                                               |
| kerberosPrincipal      |     No      | string         | None                  | Kerberos principal, for example `addax/node1@EXAMPLE.COM`, required when Kerberos authentication is enabled                               |

### Write Modes and Atomic Commits

- `append` (default): writes new Parquet files and commits a new Delta version on top of the current snapshot.
- `overwrite` / `truncate`: generates `remove` actions for all currently active files in the table alongside the newly written files in one atomic commit (historical versions remain readable via Time Travel).
- When running with multiple channels (`speed.channel > 1`), writer tasks write Parquet files in parallel and `Job.post()` commits all collected `add` / `remove` actions in a single atomic Delta transaction.

### Schema Evolution (`mergeSchema`)

When writing to an existing Delta table with `column` configured:

- With `mergeSchema: false` (default), any column in `column` that is not in the table schema fails during job preparation; existing columns must match the table's data types.
- With `mergeSchema: true`, new top-level columns in `column` are added to the table schema as nullable fields.
- If column mapping is not yet enabled on the target table, the plugin automatically commits a metadata-only upgrade transaction setting `delta.columnMapping.mode=name` before committing the schema-evolved data write.

### Validation Rules and Limitations

- **Strict column count matching**: each incoming record must have the exact same number of columns as the target write schema. Mismatched records are routed to Addax's dirty-record handler (`TaskPluginCollector`) rather than silently padded with `null` or truncated.
- **Partition column consistency**: if `partitionColumn` is specified when writing to an existing Delta table, it must match the table's existing partition columns; otherwise the job fails fast during preparation. Omit `partitionColumn` to inherit the existing table's partition spec.
- **Scalar types only**: writing complex nested types (`ARRAY`, `MAP`, `STRUCT`) is not currently supported and is rejected during preparation.

### Column Definitions and Data Type Mapping

Each item in `column` specifies `name` and `type` (case-insensitive):

| Configured `type` (aliases)   | Delta Lake Data Type | Notes                                                                                     |
| ----------------------------- | -------------------- | ----------------------------------------------------------------------------------------- |
| `boolean` / `bool`            | BOOLEAN              |                                                                                           |
| `byte` / `tinyint`            | BYTE                 |                                                                                           |
| `short` / `smallint`          | SHORT                |                                                                                           |
| `int` / `integer`             | INTEGER              |                                                                                           |
| `long` / `bigint`             | LONG                 |                                                                                           |
| `float`                       | FLOAT                |                                                                                           |
| `double`                      | DOUBLE               |                                                                                           |
| `decimal` / `decimal(p, s)`   | DECIMAL(p, s)        | defaults to `decimal(38, 18)` when precision/scale are omitted                            |
| `string` / `varchar` / `char` | STRING               |                                                                                           |
| `binary` / `bytes`            | BINARY               |                                                                                           |
| `date`                        | DATE                 |                                                                                           |
| `timestamp`                   | TIMESTAMP            | microsecond precision; unzoned strings parsed in UTC (1–9 fractional second digits)       |
| `timestamp_ntz`               | TIMESTAMP_NTZ        | timezone-naive microsecond timestamp; `DateColumn` preserves local wall-clock time intact |

### Storage and Authentication

The current release connects directly to the Delta table directory path (Hive Metastore and Unity Catalog are not used yet). The plugin bundles lightweight `hadoop-aws` dependencies so `s3a://` paths work out of the box with AWS S3, MinIO, and S3-compatible object stores without extra JARs. Use `hdfsSitePath`, `hadoopConfig`, `kerberosPrincipal`, and `kerberosKeytabFilePath` in the same way as [Delta Lake Reader](../reader/deltalakereader).
