# BigQuery Reader

The BigQuery Reader plugin reads tables and query results from Google BigQuery via the BigQuery REST Query API. It supports both table mode (`table` / `column` / `where`) and custom `querySql` mode (including parallel execution of multiple SQL queries), and works with Service Account credentials, Application Default Credentials (ADC), or a custom `endpoint` (such as a local BigQuery emulator).

## Example

The following configuration reads rows matching `active = TRUE` from `my-gcp-project.my_dataset.users` and prints them to the terminal:

<<<@/public/assets/jobs/bigqueryreader.json

Save the above configuration file as `job/bigquery2stream.json`

### Execute Collection Command

Execute the following command for data collection

```bash
bin/addax.sh job/bigquery2stream.json
```

## Parameters

| Configuration      |  Required   | Type                    | Default Value | Description                                                                                                                         |
| :----------------- | :---------: | ----------------------- | ------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| projectId          |     Yes     | string                  | None          | GCP project ID that owns and bills the BigQuery Query Job                                                                           |
| dataset            | Conditional | string                  | None          | Default dataset name; **required** when `querySql` is not set; optional default dataset when `querySql` is set                      |
| table              | Conditional | string                  | None          | Source table name; **required** when `querySql` is not set                                                                          |
| column             |     No      | `list<string>`          | `["*"]`       | Columns to select in table mode; `["*"]` or omitted reads all columns; supports plain column names or SQL expressions               |
| where              |     No      | string                  | None          | Filter predicate without the `WHERE` keyword (table mode only)                                                                      |
| querySql           |     No      | string / `list<string>` | None          | Custom SQL query or list of SQL queries; overrides `table`, `column`, and `where`; each SQL statement runs as its own parallel task |
| location           |     No      | string                  | None          | BigQuery processing location, such as `US`, `EU`, or `asia-east1` (should match the dataset location)                               |
| credentialsFile    |     No      | string                  | None          | Path to a GCP Service Account JSON key file; mutually exclusive with `credentialsJson`                                              |
| credentialsJson    |     No      | string                  | None          | Inline GCP Service Account JSON key string; mutually exclusive with `credentialsFile`                                               |
| endpoint           |     No      | string                  | None          | Custom BigQuery API endpoint (e.g. `127.0.0.1:9050` for a local emulator); defaults to `http` when no scheme is provided            |
| pageSize           |     No      | long                    | `10000`       | Number of rows fetched per REST result page; must be positive                                                                       |
| useLegacySql       |     No      | boolean                 | `false`       | Whether to run queries in Legacy SQL dialect instead of Standard SQL                                                                |
| maximumBytesBilled |     No      | long                    | None          | Upper bound in bytes billed per query job to guard against unexpectedly expensive queries                                           |

### Authentication and Custom Endpoint

Credentials are resolved in the following order:

1. `credentialsFile`: loads a Service Account JSON key from the given file path.
2. `credentialsJson`: parses an inline Service Account JSON key string.
3. Neither is set, but `endpoint` is configured: uses `NoCredentials` automatically (useful for local emulators such as `goccy/bigquery-emulator`).
4. None of the above is set: falls back to Google Application Default Credentials (ADC), such as `GOOGLE_APPLICATION_CREDENTIALS` or the GCE/GKE metadata server.

`credentialsFile` and `credentialsJson` cannot be specified together.

### Query Modes and Concurrency

- **Table mode**: set `dataset` and `table` (with optional `column` and `where`). The plugin generates `SELECT ... FROM \`projectId.dataset.table\` [WHERE ...]` and runs as a single task.
- **Custom SQL mode**: set `querySql` to a single SQL string or an array of SQL statements. When an array is provided, `Job.split()` creates one parallel task per statement:

```json
"querySql": [
  "SELECT id, name FROM `my-gcp-project.my_dataset.users` WHERE id < 100000",
  "SELECT id, name FROM `my-gcp-project.my_dataset.users` WHERE id >= 100000"
]
```

### Timezone and Precision

`DATE`, `TIME`, and `DATETIME` values use Addax's configured `common.column.timeZone` (which can also be overridden inside the plugin configuration). `TIME`, `DATETIME`, and `TIMESTAMP` preserve microsecond precision.

## Data Type Mapping

| BigQuery Data Type        | Addax Type | Notes                                                                               |
| ------------------------- | ---------- | ----------------------------------------------------------------------------------- |
| BOOL / BOOLEAN            | Boolean    |                                                                                     |
| INT64 / INTEGER           | Long       |                                                                                     |
| FLOAT64 / FLOAT           | Double     |                                                                                     |
| NUMERIC / BIGNUMERIC      | Double     | Read as `BigDecimal`                                                                |
| BYTES                     | Bytes      |                                                                                     |
| DATE                      | Date       | Interpreted in Addax's column timezone                                              |
| TIME                      | Date       | Interpreted in Addax's column timezone, preserving nanosecond/microsecond precision |
| DATETIME                  | Date       | Interpreted in Addax's column timezone, preserving microsecond precision            |
| TIMESTAMP                 | Timestamp  | Preserves microsecond precision as a UTC instant                                    |
| STRING / JSON / GEOGRAPHY | String     |                                                                                     |
| ARRAY / STRUCT (RECORD)   | String     | Serialized as JSON text (`ARRAY` as JSON array, `STRUCT` as JSON object)            |
