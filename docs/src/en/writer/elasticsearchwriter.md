# ElasticSearch Writer

ElasticSearch Writer plugin writes data in batches to [Elasticsearch](https://www.elastic.co/elastic-stack/) (7.x/8.x/9.x) and [OpenSearch](https://opensearch.org/) (including AWS OpenSearch) through standard HTTP Bulk REST APIs.

## Requirements

Elasticsearch 7.0 or later, or OpenSearch 1.x / 2.x / 3.x. Mapping types were removed in
Elasticsearch 7.0: the index is created with its settings and typeless mappings in one
request, and existing index mappings are updated via `/{index}/_mapping`. The legacy
`type` parameter is ignored with a deprecation warning if still present in old jobs.

## Configuration Example

<<<@/public/assets/jobs/eswriter.json

## Parameters

| Configuration      | Required | Data Type   | Default Value | Description                                                                                                |
| :----------------- | :------: | ----------- | ------------- | ---------------------------------------------------------------------------------------------------------- |
| endpoint           |   Yes    | string      | None          | Elasticsearch / OpenSearch endpoint(s), comma-separated, supports `http://` & `https://` (embedded URL `user:pass@` is rejected; use `username`/`password`) |
| username           |    No    | string      | Empty         | HTTP Basic auth username (legacy alias: `accessId`)                                                        |
| password           |    No    | string      | Empty         | HTTP Basic auth password (legacy alias: `accessKey`)                                                       |
| accessId           |    No    | string      | Empty         | Legacy alias for `username`                                                                                |
| accessKey          |    No    | string      | Empty         | Legacy alias for `password`                                                                                |
| apiKey             |    No    | string      | Empty         | Elasticsearch API Key (either raw `id:api_key` or base64-encoded)                                          |
| bearerToken        |    No    | string      | Empty         | Bearer token (alias: `token`, for OIDC / JWT / proxy auth)                                                 |
| headers            |    No    | map         | `{}`          | Custom HTTP headers sent on every request                                                                  |
| index              |   Yes    | string      | None          | Index name                                                                                                 |
| cleanup            |    No    | boolean     | false         | Whether to delete an existing index before writing                                                         |
| batchSize          |    No    | int         | 1000          | Number of records in each bulk batch                                                                       |
| parallelBulk       |    No    | int         | 1             | Number of bulk requests a single task keeps in flight at the same time                                     |
| trySize            |    No    | int         | 30            | Max retry attempts for retryable failures (429/5xx/IO); partial failures retry only failed items           |
| retryIntervalMs    |    No    | long        | 1000          | Initial exponential backoff interval between retries (ms)                                                  |
| timeout            |    No    | int         | 600000        | Request read timeout in milliseconds (ms)                                                                  |
| connectTimeout     |    No    | int         | 30000         | HTTP connect timeout in milliseconds (ms)                                                                  |
| discovery          |    No    | boolean     | false         | Enable `/_nodes/http` node discovery (for direct same-network clusters only — keep `false` behind Docker port mapping, NAT, or SLB; retains seed endpoints on 403/empty) |
| compression        |    No    | boolean     | true          | Whether to enable HTTP request/response GZIP compression                                                   |
| multiThread        |    No    | boolean     | true          | Whether to allow concurrent bulk requests (`false` serializes `parallelBulk`)                              |
| sslVerify          |    No    | boolean     | true          | Verify TLS certificates and hostnames for HTTPS endpoints                                                  |
| caCert             |    No    | string      | Empty         | Path to a PEM CA certificate file (e.g. ES 8 `http_ca.crt`)                                                |
| truststorePath     |    No    | string      | Empty         | Path to a Java truststore file (mutually exclusive with `caCert`)                                          |
| truststorePassword |    No    | string      | Empty         | Password for `truststorePath`                                                                              |
| truststoreType     |    No    | string      | Auto-detected | Truststore type (e.g. `PKCS12`, `JKS`)                                                                     |
| ignoreWriteError   |    No    | boolean     | false         | A batch that fails after every retry is skipped with a warning when `true`, and fails the job otherwise    |
| ignoreParseError   |    No    | boolean     | true          | Collect per-document HTTP 400 parse errors as dirty records (`false` fails fast without retrying)          |
| alias              |    No    | string      | None          | Alias to point at the target index after writing completes                                                 |
| aliasMode          |    No    | string      | append        | Alias update mode: `append` (keep existing indices) or `exclusive` (atomically point only at this index)   |
| settings           |    No    | map         | None          | Index settings when creating an index                                                                      |
| splitter           |    No    | string      | `,`           | Delimiter used to split string values when `array: true`                                                   |
| column             |   Yes    | `list<map>` | None          | Fields of the document, see below                                                                          |
| dynamic            |    No    | boolean     | false         | Skip Addax mappings and rely on cluster dynamic mapping                                                    |

### column

One entry per field of the document, matched to the columns of the reader by position: the
two lists must have the same number of entries.

| Key                             | Meaning                                                                                                                                                                                |
| :------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| name                            | The field name. A field named `pk` is the document id instead of a field (see the constraints below)                                                                                   |
| type                            | The field type: `keyword`, `text`, `long`, `integer`, `short`, `byte`, `double`, `float`, `date`, `boolean`, `binary`, `ip`, `object`, `nested`, `flattened`, `geo_point`, `geo_shape` |
| array                           | `true` when the column holds the elements of an array in one string, split by `splitter`                                                                                               |
| format, timezone                | A `date`: how the incoming text is read, and in which zone to interpret it. The value is written to elasticsearch as ISO-8601                                                          |
| analyzer, norms, index_options  | A `text`: elasticsearch's own parameters, `index_options` being `docs`, `freqs`, `positions` or `offsets`                                                                              |
| doc_values, index, ignore_above | As elasticsearch defines them                                                                                                                                                          |
| eager_global_ordinals           | A `keyword`                                                                                                                                                                            |

`tree` and `precision` of a `geo_shape` were part of the quadtree implementation that
elasticsearch 6 replaced with a BKD tree: they are ignored, with a warning.

### batchSize

The number of documents in one bulk request. It is the knob with the most effect on how
long a job takes: 200 000 documents of 250 bytes written to a single node took 12 seconds
with the default of 1000 and 6 seconds with 5000 (both at one channel), because a bulk
request costs a round trip whatever its size. Elasticsearch recommends keeping a bulk
between 5 and 15 MB, so a wider document wants a smaller batch.

### parallelBulk

The number of bulk requests one task keeps in flight. A task writes a batch and waits for
its answer, and that wait is what a single task spends its time on: against a cluster
answering a bulk of 100 documents in 30 ms, 20 000 documents took 7.5 seconds with
parallelBulk=1, 3.7 with 2 and 1.8 with 4 (one channel, batchSize 100). Raise it when a job
cannot be split into more tasks -- the number of tasks comes from the reader -- since
several tasks reach the same throughput without it.

The batches are applied in the order they were read only while parallelBulk is 1: two
records carrying the same primary key value in different batches may reach the index in
either order. Each batch in flight holds up to `batchSize` records in memory.

## Constraints

- When an `id` (`pk`) column is configured, retries and re-runs overwrite the same document id idempotently, guaranteeing data consistency
- When no `id` is configured (cluster auto-generates `_id`), partial bulk failures retry only the failed items to avoid re-indexing confirmed items, but **transport-level failover or network retries** (e.g. timeouts/connection resets) still provide **at-least-once** delivery and may create duplicate documents. Always configure an `id` column when idempotent writes are required
- A record whose `pk` value is empty is written without an id: elasticsearch generates one, and the job logs a warning. It used to be written as the document id `null`, which put every such record on that one id
- The alias is set after the documents are written, and a job fails when it cannot be set: it used to be logged and the job reported success, leaving a reader of the alias on the previous index
