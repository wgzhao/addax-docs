# ElasticSearchReader

ElasticSearchReader plugin reads data from [Elasticsearch](https://www.elastic.co/elasticsearch/) (7.x/8.x/9.x) and [OpenSearch](https://opensearch.org/) (including AWS OpenSearch) via standard HTTP REST APIs (default port 9200).

## Example

Assume the index content to be retrieved is as follows

<<<@/public/assets/sql/es.json
Configure a task to read data from Elasticsearch and print to terminal

<<<@/public/assets/jobs/esreader.json

Save the above content as `job/es2stream.json`

Execute the following command for collection

```bash
bin/addax.sh job/es2stream.json
```

The output result is similar to the following (output records are reduced):

<<<@/public/assets/output/esreader.txt

## Parameters

| Configuration      | Required | Type    | Default Value          | Description                                                                                                |
| :----------------- | :------: | ------- | ---------------------- | ---------------------------------------------------------------------------------------------------------- |
| endpoint           |   Yes    | string  | None                   | Elasticsearch / OpenSearch endpoint(s), comma-separated, supports `http://` & `https://` (embedded URL `user:pass@` is rejected; use `username`/`password`) |
| username           |    No    | string  | `""`                   | HTTP Basic auth username (legacy alias: `accessId`)                                                        |
| password           |    No    | string  | `""`                   | HTTP Basic auth password (legacy alias: `accessKey`)                                                       |
| accessId           |    No    | string  | `""`                   | Legacy alias for `username`                                                                                |
| accessKey          |    No    | string  | `""`                   | Legacy alias for `password`                                                                                |
| apiKey             |    No    | string  | `""`                   | Elasticsearch API Key (either raw `id:api_key` or base64-encoded)                                          |
| bearerToken        |    No    | string  | `""`                   | Bearer token (alias: `token`, for OIDC / JWT / proxy auth)                                                 |
| index              |   Yes    | string  | None                   | Index name (supports wildcards and comma-separated index names)                                            |
| search             |   Yes    | list    | `[]`                   | List of JSON search request bodies (one task per entry)                                                    |
| column             |   Yes    | list    | None                   | Fields to read                                                                                             |
| timeout            |    No    | int     | 60                     | Request read timeout (seconds)                                                                             |
| connectTimeout     |    No    | int     | 30                     | HTTP connect timeout (seconds)                                                                             |
| discovery          |    No    | boolean | false                  | Enable `/_nodes/http` node discovery (for direct same-network clusters only — keep `false` behind Docker port mapping, NAT, or SLB; retains seed endpoints on 403/empty) |
| compression        |    No    | boolean | true                   | Enable HTTP request/response GZIP compression                                                              |
| multiThread        |    No    | boolean | true                   | Enable background scroll page prefetching                                                                  |
| sslVerify          |    No    | boolean | true                   | Verify TLS certificates and hostnames for HTTPS endpoints                                                  |
| caCert             |    No    | string  | `""`                   | Path to a PEM CA certificate file (e.g. ES 8 `http_ca.crt`)                                                |
| truststorePath     |    No    | string  | `""`                   | Path to a Java truststore file (mutually exclusive with `caCert`)                                          |
| truststorePassword |    No    | string  | `""`                   | Password for `truststorePath`                                                                              |
| truststoreType     |    No    | string  | Auto-detected          | Truststore type (e.g. `PKCS12`, `JKS`)                                                                     |
| searchType         |    No    | string  | `dfs_query_then_fetch` | Search type: `dfs_query_then_fetch` or `query_then_fetch`                                                  |
| headers            |    No    | map     | `{}`                   | Custom HTTP headers sent on every request                                                                  |
| scroll             |    No    | string  | `""`                   | Scroll keep-alive duration (e.g. `3m`); mutually exclusive with `pit`                                      |
| pit                |    No    | string  | `""`                   | Point-in-Time (`search_after`) keep-alive (e.g. `1m`); requires Elasticsearch 7.10+ or OpenSearch 2.4+ (auto-supports `/_pit` and `/_search/point_in_time`) |
| batchSize          |    No    | int     | 1000                   | Documents per scroll/PIT page when `search` does not set `size`                                            |
| filter             |    No    | string  | `""`                   | OGNL expression selecting the documents to read                                                            |

### scroll / pit, page size, and sort stability

Elasticsearch and OpenSearch answer with 10 documents per page when the search body carries no
`size`. Together with `scroll` or `pit` that is one round trip per 10 documents, so a paged search
without a `size` in the body pages with `batchSize` (1000 by default) instead. A `size`
in the body always wins. Without `scroll` or `pit` the body is left untouched -- reading the
first documents of an index in one request is a legitimate use -- and the job logs a
warning when it is about to read only 10 of them.

When `pit` (Point-in-Time + `search_after`) is enabled:

- **Version requirements**: Requires **Elasticsearch 7.10+** (earlier versions such as 7.8 do not support PIT and return an error) or **OpenSearch 2.4+**. The reader automatically supports both Elasticsearch (`/_pit`) and OpenSearch (`/_search/point_in_time`). `pit` and `scroll` cannot be set together.
- User-provided `sort` (string, single object, or array) is normalized to an array. On clusters supporting `_shard_doc` (Elasticsearch 7.12+/8/9 and OpenSearch 3.3+), the reader automatically appends `{"_shard_doc": "asc"}` as a deterministic tiebreaker if `_shard_doc` is not already present (and upgrades `_doc` to a trailing `_shard_doc` to avoid conflicts/redundancy).
- On clusters that support PIT without `_shard_doc` (**Elasticsearch 7.10–7.11** and **OpenSearch 2.4–3.2**), the reader detects the HTTP 400 `_shard_doc` rejection on page 1 and falls back automatically for all pages. When sorting on a non-unique field on those versions, include a unique tiebreaker field in `sort` for strict ordering stability.

### filter

`filter` is an [OGNL](https://commons.apache.org/proper/commons-ognl/language-guide.html)
expression evaluated against every document, and only the documents it accepts are
written. `qty > 0 and active == true` keeps the documents that have a positive `qty` and
are active; a document whose `qty` is missing evaluates to null and is dropped.

The expression is evaluated against the fields the reader has read, so it can only use
the columns listed in `column`. It must evaluate to a boolean, and a document for which
it cannot be evaluated is kept.

### search

The search configuration item allows configuration of content that meets Elasticsearch API query requirements, like this:

```json
{
  "query": {
    "match": {
      "message": "myProduct"
    }
  },
  "aggregations": {
    "top_10_states": {
      "terms": {
        "field": "state",
        "size": 10
      }
    }
  }
}
```

### searchType

Elasticsearch 7+ and OpenSearch support the following search types:

- `dfs_query_then_fetch` (default)
- `query_then_fetch`
