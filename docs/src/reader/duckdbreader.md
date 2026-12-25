# DuckDB Reader

DuckDB Reader 插件用于读取 [DuckDB](https://duckdb.org/) 数据库文件中的数据，它继承于 [RDBMS Reader](rdbmsreader)。

DuckDB 是嵌入式数据库，没有服务端进程，`jdbcUrl` 直接指向一个数据库文件。

## 示例

我们先用 DuckDB 创建一个示例数据库（也可以用 Python 的 `duckdb` 模块或 `duckdb` 命令行）：

```sql
$ duckdb /tmp/test.duckdb
D CREATE TABLE test(id INTEGER, name VARCHAR, salary DECIMAL(10,2));
D INSERT INTO test VALUES (1, 'foo', 12.13), (2, 'bar', 202.22);
D .quit
```

下面的配置是读取该表到终端的作业:

<<<@/public/assets/jobs/duckdbreader.json

将上述配置文件保存为 `job/duckdb2stream.json`

### 执行采集命令

执行以下命令进行数据采集

```bash
bin/addax.sh job/duckdb2stream.json
```

## 参数说明

该插件基于 [RDBMS Reader](rdbmsreader) 实现，因此可以参考 RDBMS Reader 的所有配置项。因为 DuckDB 连接无需账号密码，因此其他数据库读取插件需要配置的 `username`，`password` 在这里不需要。

### 配置结构

<!--@include: ../_partials/reader/rdbms-structure.md#base-no-credentials -->

上图只表示配置层级，并已省略 `username` 和 `password`；其余参数的必填、类型和默认值见 [RDBMS Reader](rdbmsreader) 的参数说明。驱动类名写在 `connection.driver` 下；顶层 `driver` 是已弃用的旧写法，仍兼容但会打印弃用警告。

除了 `table` 之外，也可以用 `querySql` 指定任意 SQL 来读取，例如直接读取文件：

```
"querySql": [
  "SELECT * FROM read_parquet('/data/*.parquet')",
  "SELECT * FROM read_csv_auto('/data/*.csv')"
]
```

由于 DuckDB 支持 `read_parquet`、`read_csv`、`read_json` 以及 `httpfs`、S3 等扩展，可以用这种方式直接读取这些文件，而不需要专门的读取插件。

## 连接配置

DuckDB 的连接选项以 `;` 分隔追加在 `jdbcUrl` 后面（注意不是 `?` 和 `&`）：

```
jdbc:duckdb:/data/test.duckdb;threads=4;memory_limit=4GB;temp_directory=/tmp
```

常用选项：

| 选项                  | 说明                                               |
| --------------------- | -------------------------------------------------- |
| `threads`             | 并行线程数，默认等于 CPU 核数                      |
| `memory_limit`        | 内存上限，例如 `4GB`                               |
| `temp_directory`      | 溢写临时目录，超出 `memory_limit` 的数据会落到这里 |
| `access_mode`         | `READ_ONLY` / `READ_WRITE` / `AUTOMATIC`           |
| `jdbc_stream_results` | 结果集流式返回，插件已默认开启（见下）             |

### 同一文件的多个连接必须配置一致

DuckDB 驱动按文件的绝对路径缓存数据库实例（instance cache 默认开启），同一个 JVM 里指向同一个文件的连接会复用这一个实例。
而数据库级别的配置只由**第一个**建立实例的连接决定，后续连接如果要求不同的配置会直接报错：

```
Can't open a connection to same database file with a different configuration than existing connections
```

因此如果一个作业的 reader 和 writer 都指向同一个文件，两边的 `jdbcUrl` 选项必须写成完全一样。插件已经统一在两端追加了相同的 `jdbc_stream_results=true`，你自己追加的选项也要保持一致。

### 关于 channel

建议显式设置 `channel: 1`。DuckDB 没有 `splitPk` 分片能力，`channel` 大于 1 只会让同一个查询重复执行多遍；查询本身的并行度由 `threads` 选项控制，而不是靠增加连接数。

### 关于 BIGINT UNSIGNED、HUGEINT、DECIMAL 的精度

DuckDB 的 `HUGEINT`/`UHUGEINT` 是 128 位整数，`DECIMAL` 最高支持 38 位有效数字，这些值用 double 承载会丢失精度。本插件把它们按**字符串**读取，可以无损传递；如果要写回数值列，写入插件会再解析回数值类型。

### 关于 1582-10-05 ~ 1582-10-14 历史日期的驱动限制

::: note
`DATE` 与 `TIME` 作为无时区民事类型直接输出，不再受 `common.column.timeZone` 与 JVM 时区差异影响。

但当前使用的 `duckdb_jdbc` 驱动在通过 `getObject(LocalDate.class)` 读取格里高利历切换空洞区间（`1582-10-05` 至 `1582-10-14`）的 `DATE` 值时会发生偏移（例如库中存储的 `1582-10-10` 会被驱动返回为 `1582-10-20`）。该问题属于 DuckDB JDBC 驱动自身行为，非切换空洞内的历史日期（如 `1500-02-28`、`0001-01-01`）不受影响；待上游驱动修复后升级依赖即可解决。
:::

## 平台支持

发行版里的 `duckdb_jdbc` 只包含 **Linux x86_64** 的原生库，其余平台需要换成对应平台的驱动 jar，否则作业启动时会因为找不到原生库而失败。

| 平台                | 驱动 jar                                  |
| ------------------- | ----------------------------------------- |
| macOS Apple Silicon | `duckdb_jdbc-<version>-macos_arm64.jar`   |
| macOS Intel         | `duckdb_jdbc-<version>-macos_amd64.jar`   |
| Windows x64         | `duckdb_jdbc-<version>-windows_amd64.jar` |
| Windows ARM64       | `duckdb_jdbc-<version>-windows_arm64.jar` |
| Linux ARM64         | `duckdb_jdbc-<version>-linux_arm64.jar`   |

`<version>` 是发行版当前使用的驱动版本，从 `libs/` 下的原文件名即可看到；下载地址为
`https://repo1.maven.org/maven2/org/duckdb/duckdb_jdbc/<version>/`。

把下载的 jar 放进 reader 和 writer 两个插件各自的 `libs/` 目录，并删掉原来的 Linux 驱动：

```
plugin/reader/duckdbreader/libs/duckdb_jdbc-<version>-linux_amd64.jar
plugin/writer/duckdbwriter/libs/duckdb_jdbc-<version>-linux_amd64.jar
```

官方 tar.gz 中的这两个文件是 `shared/duckdb_jdbc-<version>-linux_amd64.jar` 的软链接，因此直接覆盖 `shared/` 下该文件的内容也可以（文件名不需要改）；Windows 的解压工具通常不会还原软链接，按上面的方法替换 `libs/` 里的文件更稳妥。

也可以在有 Maven 和网络的环境里执行 `bin/install_plugins.sh -f duckdbreader duckdbwriter`，它会从 Maven Central 拉取当前平台对应的驱动。

从源码构建时不需要手工替换：构建会按当前机器的系统和架构自动选择，交叉打包时指定 `-Dduckdb.jdbc.classifier=macos_arm64` 等；Alpine 等 musl 环境使用 `linux_amd64_musl` / `linux_arm64_musl`。

## 类型转换

| DuckDB 数据类型                     | Addax 内部类型 | 说明                                   |
| ----------------------------------- | -------------- | -------------------------------------- |
| BOOLEAN                             | Boolean        |                                        |
| TINYINT / SMALLINT / INTEGER        | Long           |                                        |
| BIGINT                              | Long           |                                        |
| UTINYINT / USMALLINT / UINTEGER     | Long           |                                        |
| UBIGINT                             | Long / String  | 超出 `Long` 范围时按字符串保留完整精度 |
| HUGEINT / UHUGEINT                  | String         | 128 位整数，按字符串保证精度           |
| FLOAT / DOUBLE                      | Double         |                                        |
| DECIMAL                             | String         | 按字符串保证精度                       |
| VARCHAR / ENUM                      | String         |                                        |
| BLOB                                | Bytes          |                                        |
| DATE                                | Date           |                                        |
| TIME / TIME_NS                      | Date           |                                        |
| TIMESTAMP(\_S/\_MS/\_NS)            | Timestamp      |                                        |
| TIMESTAMP WITH TIME ZONE            | Timestamp      | 转换为对应的时间点                     |
| UUID / JSON / INTERVAL              | String         | 驱动的文本表示                         |
| BIT                                 | String         | 任意长度的位串，按 `0`/`1` 文本读取    |
| LIST / ARRAY / STRUCT / MAP / UNION | String         | 递归转换为 JSON 文本                   |

`LIST`、`STRUCT`、`MAP` 会转换成 JSON，例如 `[1,2,3]`、`{"a":1,"b":"x"}`、`{"p":1,"q":2}`。
