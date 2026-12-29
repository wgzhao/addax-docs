# Doris Writer

Doris Writer plugin writes data into [Apache Doris](https://doris.apache.org) through its native HTTP [Stream Load](https://doris.apache.org/docs/data-operate/import/import-way/stream-load-manual) interface (FE http_port, default 8030). Compared with `insert into` it is considerably faster and is the officially recommended way to load data in production.

Doris is MySQL protocol compatible, so it can be read with [MySQL Reader](../reader/mysqlreader).

## Example

Assume the target table is created as follows:

```sql
CREATE DATABASE example_db;
CREATE TABLE example_db.table1
(
  siteid INT DEFAULT '10',
  citycode SMALLINT,
  username VARCHAR(32) DEFAULT '',
  pv BIGINT SUM DEFAULT '0'
) AGGREGATE KEY(siteid, citycode, username)
DISTRIBUTED BY HASH(siteid) BUCKETS 10
PROPERTIES("replication_num" = "1");
```

The following configuration reads from memory and writes into the Doris table:

<<<@/public/assets/jobs/doriswriter.json

Save the configuration file as `job/stream2doris.json` and run it:

```bash
bin/addax.sh job/stream2doris.json
```

The output looks like:

:::details
<<<@/public/assets/output/doriswriter.txt
:::

## Parameters

| Item                     | Required | Type   | Default | Description                                                                            |
| :----------------------- | :------: | ------ | ------- | -------------------------------------------------------------------------------------- |
| loadUrl                  |   yes    | string | none    | Stream Load connection target                                                          |
| username                 |   yes    | string | none    | User name used to access the Doris database                                            |
| password                 |    no    | string | none    | Password used to access the Doris database                                             |
| flushInterval            |    no    | int    | 3000    | How often buffered data is written to the target table, in milliseconds                |
| flushQueueLength         |    no    | int    | 1       | Length of the queue holding the batches waiting to be uploaded                         |
| table                    |   yes    | List   | none    | The tables to be synchronized                                                          |
| column                   |   yes    | list   | none    | Columns to synchronize, see [RBDMS Writer][1] for details                              |
| batchSize                |    no    | int    | 2048    | Max rows of one batch; the batch is written as soon as this many rows are buffered     |
| batchByteSize            |    no    | long   | 33554432 | Max buffered bytes of one batch (32MB by default); the batch is written as soon as this byte count is reached, whichever limit comes first |
| connectTimeout           |    no    | int    | 5000    | Connection timeout in milliseconds                                                     |
| socketTimeout            |    no    | int    | 600000  | Response timeout in milliseconds; must cover the time a full sized batch takes to load |
| connectionRequestTimeout |    no    | int    | 5000    | Timeout for leasing a connection from the pool, in milliseconds                        |
| hostCooldownMs           |    no    | int    | 30000   | How long a `loadUrl` is skipped after a failed load, in milliseconds                   |
| maxRetries               |    no    | int    | 3       | How many times a failed batch is sent again, must not be negative; `0` sends every batch exactly once, see [maxRetries](#maxretries) |
| loadProps                |    no    | map    | `csv`   | Stream Load request parameters, see the [StreamLoad page][2]                           |
| strictLoadResult         |    no    | boolean | false  | Whether a batch counts as written only when Doris confirms every row of it as loaded and visible, see [strictLoadResult](#strictloadresult) |
| labelPrefix              |    no    | string | `addax_doris_writer_` | Prefix of the load labels, see [labelPrefix and sequentialLabels](#labelprefix-and-sequentiallabels) |
| sequentialLabels         |    no    | boolean | false  | Whether to number the labels, requires `strictLoadResult` and `labelPrefix`, see [labelPrefix and sequentialLabels](#labelprefix-and-sequentiallabels) |
| preSql                   |    no    | list   |         | SQL statements to execute before writing data into the target table                    |
| postSql                  |    no    | list   |         | SQL statements to execute after all data has been written                              |

[1]: ./rdbmswriter
[2]: https://github.com/apache/doris-streamloader/tree/master

## loadUrl

The Stream Load connection target, in the form `ip:port`, where the IP is a FE node and the port is its http_port. Entries prefixed with `http://` or `https://` are accepted as well.

Multiple entries may be configured. The plugin then picks FE nodes in round-robin order; a node that failed a load is skipped for `hostCooldownMs` (30 seconds by default) so that later batches do not keep hitting a broken node. When every node is cooling down the plugin still issues the request against the round-robin candidate and lets the batch level retry move to another node, instead of failing right away.

## column

Setting it to `["*"]` makes the plugin read the column list from the Doris table and assemble the records accordingly.

## loadProps

Stream Load request parameters, see [Stream load - Apache Doris](https://doris.apache.org/docs/data-operate/import/import-way/stream-load-manual) for the full list. This is also where the import format (`format`) is selected: `csv` is the default, `json` is supported as well.

## maxRetries

How many times a batch is sent again after a failed load. The default of 3 means a batch is sent at most 4 times; with `0` every batch is sent exactly once, for example when an external scheduler decides whether to rerun the job. The writer waits 1 second before the first retry, 2 before the second and so on, up to 10 seconds. With several `loadUrl` entries a retry may go to another FE node.

When a batch still fails after the last retry, the task fails and the batches that have not been sent yet are no longer loaded. Batches that were loaded before the failure are not rolled back.

::: tip Ignored before 6.5.1
Versions before 6.5.1 always retry 3 times, whatever the configured value. Use 6.5.1 or later to change the number of retries.
:::

## Type Conversion

All values are converted to strings by default and joined with `\t` as the column separator and `\n` as the line delimiter, producing the CSV file uploaded by Stream Load.

To change the delimiters, configure `loadProps`:

```json
{
  "loadProps": {
    "column_separator": "\\x01",
    "line_delimiter": "\\x02"
  }
}
```

To import JSON instead, configure `loadProps`:

```json
{
  "loadProps": {
    "format": "json",
    "strip_outer_array": true
  }
}
```

::: caution CSV mode does not escape fields
In CSV mode the plugin does not escape field content, so a field containing the column separator (`\t` by default) or a newline breaks the row. Use `format: json` for such data, or replace the special characters upstream.
:::

## strictLoadResult

By default every Stream Load status except `Fail` counts as success and the row counts in the response are not checked. A job therefore succeeds even if `max_filter_ratio` or `where` in `loadProps` dropped some of its rows.

With `true` a batch counts as written only when the response carries the label that was sent, the total and loaded rows both equal the rows of the batch, and no row was filtered or unselected. Otherwise the job fails, and the message contains the full response. The statuses are handled as follows:

| Status | Handling |
| :----- | :------- |
| `Success` | The row counts are checked |
| `Publish Timeout` | The rows are committed but not visible yet. The row counts are checked, then the state of the label is polled until it is `VISIBLE`, for at most 5 minutes. After that the job fails, but the rows are committed and normally become visible later, so check the state of the label before running the job again |
| `Label Already Exists` | The label has been used before. The response has no row counts to check, so the job fails. Apart from a rerun, this happens when a batch was loaded but the response got lost |
| `Fail` | Same as by default: the job fails if the retries fail as well |

Apart from `Fail`, a rejected batch is not sent again: Doris has already decided on that label, and a retry could only end in `Label Already Exists`.

::: caution Row counts only
The values are not checked. Without `strict_mode`, for example, an invalid number in a CSV load into a nullable numeric column becomes `NULL` and counts as loaded, which `strictLoadResult` does not notice. Set `"strict_mode": "true"` in `loadProps` to reject such rows.
:::

## labelPrefix and sequentialLabels

Every batch has a label, and Doris rejects a label that has already been used in the same database. By default the label is `labelPrefix` plus a random UUID, so Doris cannot recognise the batches of a job that is run again. `labelPrefix` may contain letters, digits, `-`, `_` and `:` and be at most 90 characters long.

With `sequentialLabels` set to `true` the labels are `<labelPrefix><taskId>_<n>`, where `n` counts the batches of the task from 1. All labels of a run are then known in advance and can be looked up in Doris, and if the same run is started twice Doris rejects the batches it has already loaded instead of loading them again:

```json
{
  "strictLoadResult": true,
  "labelPrefix": "orders_20260101_",
  "sequentialLabels": true
}
```

Note that:

- `strictLoadResult: true` and `labelPrefix` are both required, otherwise the job fails at init.
- Every run that is meant to load data needs a different `labelPrefix`.
- A rerun with the same prefix fails on the first batch that is already loaded. It does **not** skip that batch and resume with the remaining ones.
- Doris does not keep labels forever: labels of stream loads are removed after 12 hours by default (FE config `streaming_label_keep_max_second`), and the oldest ones earlier than that once a database has more than 2000 finished loads (FE config `label_num_threshold`). A rerun with the same prefix after that loads the rows again.

::: tip Version
`strictLoadResult`, `labelPrefix` and `sequentialLabels` are available in versions after 6.5.1. Version 6.5.1 and earlier ignore them.
:::

## Performance tuning

Every Stream Load request creates one import transaction in Doris, so small batches produce a large number of small transactions, which adds version and compaction pressure. `batchSize` defaults to 2048 rows (the same default as the other writers in this project); raise it for jobs that write a lot of data.

Batch memory is bounded by both `batchSize` (rows) and `batchByteSize` (bytes): the batch is written as soon as either limit is reached. A single row may be arbitrarily large, so the row count alone cannot bound the batch size; the plugin therefore also caps the buffered bytes, flushing every 32MB by default.

Recommendations:

- Raising `batchSize` (50000 to 200000 rows for example) cuts the number of import transactions substantially. Keep in mind that it counts **rows**: for wide tables with large rows, look at `batchByteSize` as well so a single batch does not take up too much memory.
- `batchByteSize` caps the bytes buffered for one batch; the actual batch may slightly exceed it because the last record is buffered whole. Lower it when memory is tight, but keep it above the size of a single row, otherwise every row becomes its own batch.
- `flushInterval` is the longest time a record waits to be batched. Lower it when the write rate is low and latency matters; when the write rate is high the row limit triggers first, so raise `batchSize` instead to get bigger batches.
- `flushQueueLength` is the number of batches waiting to be uploaded and therefore also bounds the memory usage (roughly (queue length + 1) × bytes per batch, where the bytes per batch are capped by `batchByteSize`). Keep the default of 1 when memory is tight.
- Every task reuses one HTTP connection pool, connections are no longer re-established per batch. On a low latency network `connectTimeout` can be lowered, while `socketTimeout` has to cover the load time of the largest batch or a big batch will be reported as timed out.
- While a job runs, the `rows[]` and `bytes[]` values in the log show the actual batch sizes.
- Note that measured end to end, the batch size only shifts the wall clock time as far as the Doris cluster and the network allow; on a slow load path the difference is small. The main benefit of a larger `batchSize` is fewer transactions and less compaction pressure.
