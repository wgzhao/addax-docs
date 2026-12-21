# BigQuery Writer

The BigQuery Writer plugin loads data into an existing Google BigQuery table via batched NDJSON (Newline-Delimited JSON) Load Jobs using `TableDataWriteChannel`. It supports `append`, `truncate`, and `empty` write modes, `preSql` / `postSql` hooks, row-count and byte-size batch flushing, and both client-side and server-side dirty record collection.

## Example

The following configuration reads a CSV file and appends rows into `my-gcp-project.my_dataset.users`:

<<<@/public/assets/jobs/bigquerywriter.json

Save the above configuration file as `job/txt2bigquery.json`

### Execute Collection Command

Execute the following command for data collection

```bash
bin/addax.sh job/txt2bigquery.json
```

## Parameters

| Configuration       | Required | Type           | Default Value | Description                                                                                                                                                         |
| :------------------ | :------: | -------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| projectId           |   Yes    | string         | None          | GCP project ID                                                                                                                                                      |
| dataset             |   Yes    | string         | None          | Target dataset name                                                                                                                                                 |
| table               |   Yes    | string         | None          | Target table name (the table must already exist with a defined schema)                                                                                              |
| column              |   Yes    | `list<string>` | None          | Target column names; `["*"]` writes all columns in the target table's schema order; explicit names match table fields case-insensitively                            |
| location            |    No    | string         | None          | BigQuery processing location, such as `US`, `EU`, or `asia-east1`                                                                                                   |
| credentialsFile     |    No    | string         | None          | Path to a GCP Service Account JSON key file; mutually exclusive with `credentialsJson`                                                                              |
| credentialsJson     |    No    | string         | None          | Inline GCP Service Account JSON key string; mutually exclusive with `credentialsFile`                                                                               |
| endpoint            |    No    | string         | None          | Custom BigQuery API endpoint (e.g. `127.0.0.1:9050` for a local emulator); defaults to `http` when no scheme is provided                                            |
| writeMode           |    No    | string         | `append`      | Write mode: `append` (`write_append`), `truncate` (`overwrite` / `write_truncate`), or `empty` (`write_empty`)                                                      |
| preSql              |    No    | `list<string>` | `[]`          | Standard SQL statements executed sequentially in `Job.prepare()` before `truncate` / `empty` handling                                                               |
| postSql             |    No    | `list<string>` | `[]`          | Standard SQL statements executed sequentially in `Job.post()` after all writer tasks finish                                                                         |
| batchSize           |    No    | int            | `10000`       | Maximum number of rows buffered per Load Job batch; flushes when either `batchSize` or `batchByteSize` is reached; must be positive                                 |
| batchByteSize       |    No    | long           | `33554432`    | Maximum buffered payload size in bytes per Load Job batch (default 32 MiB); must be positive                                                                        |
| maxBadRecords       |    No    | int            | `0`           | Maximum number of bad records BigQuery may skip in a Load Job; when `> 0`, skipped rows reported in `status.errors` are also sent to Addax's dirty record collector |
| ignoreUnknownValues |    No    | boolean        | `false`       | Whether BigQuery Load Jobs should ignore extra JSON properties not present in the target table schema                                                               |

### Write Modes and Pre/Post SQL

- `append` / `write_append` (default): loads each batch using `WRITE_APPEND`.
- `truncate` / `overwrite` / `write_truncate`: executes `TRUNCATE TABLE \`projectId.dataset.table\`` once in `Job.prepare()`, after which parallel task channels append batches without overwriting one another.
- `empty` / `write_empty`: runs `SELECT 1 FROM \`projectId.dataset.table\` LIMIT 1` once in `Job.prepare()` and aborts if the table already contains rows (even when the upstream reader produces 0 rows), preventing race conditions across concurrent channels.
- `preSql` runs first in `Job.prepare()` (before `truncate` / `empty`), and `postSql` runs in `Job.post()` after all channels flush. Both run as Standard SQL with the target `dataset` as the default dataset.

### Authentication and Custom Endpoint

Authentication works identically to [BigQuery Reader](../reader/bigqueryreader): `credentialsFile` or `credentialsJson` (mutually exclusive), `NoCredentials` automatically when `endpoint` is set without credentials, or Google Application Default Credentials (ADC) otherwise. When a custom `endpoint` is configured, wildcard upload hosts returned by local emulators (such as `0.0.0.0`) are rewritten to the configured endpoint host and port.

### Validation and Dirty Records

- **Existing table required**: the plugin fetches the target table's schema during task initialization and does not auto-create tables. All configured `column` entries must exist in the target table.
- **Strict column count**: every incoming record must have the exact same column count as the configured `column` list; mismatches fail fast with a configuration error.
- **Dirty record handling**: per-row conversion or serialization failures are sent to Addax's `TaskPluginCollector` and skipped. When `maxBadRecords > 0`, any server-side row errors returned in BigQuery's `status.errors` are also forwarded to `TaskPluginCollector` so `setting.errorLimit` tracks them consistently.

## Data Type Mapping

| Target BigQuery Data Type | NDJSON Serialization and Notes                                                              |
| ------------------------- | ------------------------------------------------------------------------------------------- |
| BOOL / BOOLEAN            | Serialized as JSON boolean                                                                  |
| INT64 / INTEGER           | Serialized as JSON integer                                                                  |
| FLOAT64 / FLOAT           | Serialized as JSON floating-point number                                                    |
| NUMERIC / BIGNUMERIC      | Serialized via `BigDecimal.toPlainString()` to preserve exact precision                     |
| BYTES                     | Base64-encoded JSON string                                                                  |
| DATE                      | Formatted as `yyyy-MM-dd` in Addax's column timezone (string inputs pass through)           |
| TIME                      | Formatted as `HH:mm:ss.SSSSSS` in Addax's column timezone (microsecond precision)           |
| DATETIME                  | Formatted as `yyyy-MM-dd HH:mm:ss.SSSSSS` in Addax's column timezone (microsecond precision) |
| TIMESTAMP                 | Formatted as ISO-8601 UTC timestamp (`Instant.toString()`)                                  |
| STRING / JSON / GEOGRAPHY | Serialized as JSON string                                                                   |
| ARRAY / STRUCT (RECORD)   | Parses the incoming JSON string into a JSON array or object                                 |
