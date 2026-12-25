# DuckDB Reader

The DuckDB Reader plugin reads data from a [DuckDB](https://duckdb.org/) database file. It is based on the [RDBMS Reader](rdbmsreader).

DuckDB is an embedded database with no server process, so the `jdbcUrl` points straight at a database file.

## Example

Create a sample database with the DuckDB CLI (the Python `duckdb` module or the `duckdb` command line both work):

```sql
$ duckdb /tmp/test.duckdb
D CREATE TABLE test(id INTEGER, name VARCHAR, salary DECIMAL(10,2));
D INSERT INTO test VALUES (1, 'foo', 12.13), (2, 'bar', 202.22);
D .quit
```

The following configuration reads that table to the terminal:

<<<@/public/assets/jobs/duckdbreader.json

Save the above configuration file as `job/duckdb2stream.json`

### Execute Collection Command

Execute the following command for data collection

```bash
bin/addax.sh job/duckdb2stream.json
```

## Parameters

This plugin is based on [RDBMS Reader](rdbmsreader), so you can refer to all parameters of RDBMS Reader. A DuckDB connection needs no credentials, so the `username` and `password` every other reader requires are not needed here.

### Configuration Structure

<!--@include: ../../_partials/reader/rdbms-structure.md#base-no-credentials -->

The tree shows the hierarchy only and omits `username` and `password`; see the [RDBMS Reader](rdbmsreader) parameter table for required flags, types and default values. The driver class name goes under `connection.driver`; the top-level `driver` is a deprecated legacy form that still works but logs a warning.

Besides `table` you can read with an arbitrary statement through `querySql`, for example to read a file directly:

```
"querySql": [
  "SELECT * FROM read_parquet('/data/*.parquet')",
  "SELECT * FROM read_csv_auto('/data/*.csv')"
]
```

DuckDB supports `read_parquet`, `read_csv` and `read_json` as well as the `httpfs` and S3 extensions, so `querySql` reaches those files without a dedicated reader plugin.

## Connection Configuration

DuckDB connection options are appended to the `jdbcUrl` separated by `;` (not by `?` and `&`):

```
jdbc:duckdb:/data/test.duckdb;threads=4;memory_limit=4GB;temp_directory=/tmp
```

The options you are most likely to need:

| Option                | Description                                                         |
| --------------------- | ------------------------------------------------------------------- |
| `threads`             | number of parallel threads, defaults to the CPU count               |
| `memory_limit`        | memory ceiling, for example `4GB`                                   |
| `temp_directory`      | spill directory for the data that exceeds `memory_limit`            |
| `access_mode`         | `READ_ONLY` / `READ_WRITE` / `AUTOMATIC`                            |
| `jdbc_stream_results` | stream the result set; the plugin enables it by default (see below) |

### Connections to the same file must share one configuration

The driver caches database instances by the absolute path of the file (the instance cache is on by default), so connections to the same file inside one JVM reuse a single instance. The database level configuration is decided by the **first** connection that creates the instance, and a later connection asking for a different one fails outright:

```
Can't open a connection to same database file with a different configuration than existing connections
```

So when the reader and the writer of a job point at the same file, both `jdbcUrl` values must carry exactly the same options. The plugin already appends the same `jdbc_stream_results=true` on both sides; anything you add yourself has to match as well.

### About channel

Set `channel: 1` explicitly. DuckDB has no `splitPk` sharding, so a `channel` above 1 only runs the same query several times; the parallelism of the query itself comes from the `threads` option, not from more connections.

### About the precision of BIGINT UNSIGNED, HUGEINT and DECIMAL

`HUGEINT`/`UHUGEINT` are 128 bit integers and `DECIMAL` carries up to 38 significant digits, values a double cannot hold without losing precision. This plugin reads them as **strings**, which transfers them losslessly; the writer parses them back into a numeric type when the target column calls for one.

### Driver limitation on historical dates (1582-10-05 to 1582-10-14)

::: note
`DATE` and `TIME` values are rendered directly as timezone-free civil values without being shifted by differences between `common.column.timeZone` and the JVM timezone.

However, the current `duckdb_jdbc` driver shifts `DATE` values that fall in the Gregorian cutover gap (`1582-10-05` through `1582-10-14`) when read via `getObject(LocalDate.class)` (for example, a stored `1582-10-10` is returned as `1582-10-20`). This is an upstream DuckDB JDBC driver limitation; non-gap historical dates such as `1500-02-28` and `0001-01-01` are unaffected, and upgrading `duckdb_jdbc` once fixed upstream will resolve it.
:::

## Platform Support

The `duckdb_jdbc` shipped with the distribution carries the native library for **Linux x86_64** only. On any other platform the job fails at startup because the driver cannot find its native library; replace the driver jar with the one built for your platform.

| Platform            | Driver jar                                |
| ------------------- | ----------------------------------------- |
| macOS Apple Silicon | `duckdb_jdbc-<version>-macos_arm64.jar`   |
| macOS Intel         | `duckdb_jdbc-<version>-macos_amd64.jar`   |
| Windows x64         | `duckdb_jdbc-<version>-windows_amd64.jar` |
| Windows ARM64       | `duckdb_jdbc-<version>-windows_arm64.jar` |
| Linux ARM64         | `duckdb_jdbc-<version>-linux_arm64.jar`   |

`<version>` is the driver version the distribution already uses, shown by the original file name under `libs/`; the artifacts live at
`https://repo1.maven.org/maven2/org/duckdb/duckdb_jdbc/<version>/`.

Put the downloaded jar into the `libs/` directory of both the reader and the writer plugin, and delete the original Linux driver:

```
plugin/reader/duckdbreader/libs/duckdb_jdbc-<version>-linux_amd64.jar
plugin/writer/duckdbwriter/libs/duckdb_jdbc-<version>-linux_amd64.jar
```

In the official tar.gz those two files are symlinks to `shared/duckdb_jdbc-<version>-linux_amd64.jar`, so overwriting the contents of that file works as well and the name can stay. Windows extraction tools usually do not recreate symlinks, so replacing the files under `libs/` is the safer route there.

Alternatively, `bin/install_plugins.sh -f duckdbreader duckdbwriter` (needs Maven and network) downloads the driver matching the current platform from Maven Central.

A build from source needs no manual step: the build picks the jar for the host OS and architecture, and a cross-build can pass `-Dduckdb.jdbc.classifier=macos_arm64`. Use `linux_amd64_musl` / `linux_arm64_musl` on musl systems such as Alpine.

## Data Type Mapping

| DuckDB Type                         | Addax Type    | Notes                                                     |
| ----------------------------------- | ------------- | --------------------------------------------------------- |
| BOOLEAN                             | Boolean       |                                                           |
| TINYINT / SMALLINT / INTEGER        | Long          |                                                           |
| BIGINT                              | Long          |                                                           |
| UTINYINT / USMALLINT / UINTEGER     | Long          |                                                           |
| UBIGINT                             | Long / String | kept as a string, with full precision, above `Long`       |
| HUGEINT / UHUGEINT                  | String        | 128 bit integers, transferred as text to keep every digit |
| FLOAT / DOUBLE                      | Double        |                                                           |
| DECIMAL                             | String        | transferred as text to keep every digit                   |
| VARCHAR / ENUM                      | String        |                                                           |
| BLOB                                | Bytes         |                                                           |
| DATE                                | Date          |                                                           |
| TIME / TIME_NS                      | Date          |                                                           |
| TIMESTAMP(\_S/\_MS/\_NS)            | Timestamp     |                                                           |
| TIMESTAMP WITH TIME ZONE            | Timestamp     | converted to the instant it stands for                    |
| UUID / JSON / INTERVAL              | String        | the text form the driver returns                          |
| BIT                                 | String        | a bit string of any width, read as `0`/`1` text           |
| LIST / ARRAY / STRUCT / MAP / UNION | String        | converted to JSON text, recursively                       |

`LIST`, `STRUCT` and `MAP` become JSON, for example `[1,2,3]`, `{"a":1,"b":"x"}` and `{"p":1,"q":2}`.
