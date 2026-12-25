# DuckDB Writer

DuckDB Writer 插件实现了写入数据到 [DuckDB](https://duckdb.org/) 数据库文件的功能。

DuckDB 是嵌入式数据库，没有服务端进程，`jdbcUrl` 直接指向一个数据库文件。

## 示例

假定要写入的表如下：

```sql
CREATE TABLE addax_tbl
(
    col1 VARCHAR,
    col2 INTEGER,
    col3 TIMESTAMP,
    col4 BOOLEAN,
    col5 BLOB
);
```

这里使用一份从内存产生到 DuckDB 的数据。

<<<@/public/assets/jobs/duckdbwriter.json

将上述配置文件保存为 `job/stream2duckdb.json`

### 执行采集命令

执行以下命令进行数据采集

```bash
bin/addax.sh job/stream2duckdb.json
```

## 参数说明

该插件基于 [RDBMS Writer](rdbmswriter) 实现，因此可以参考 RDBMS Writer 的所有配置项。因为 DuckDB 连接无需账号密码，因此其他数据库写入插件需要配置的 `username`，`password` 在这里不需要。

### 配置结构

<!--@include: ../_partials/writer/rdbms-structure.md#base-no-credentials -->

上图只表示配置层级，并已省略 `username` 和 `password`；其余参数的必填、类型和默认值见 [RDBMS Writer](rdbmswriter) 的参数说明。驱动类名写在 `connection.driver` 下；顶层 `driver` 是已弃用的旧写法，仍兼容但会打印弃用警告。

`writeMode` 不在通用结构中，是本插件额外支持的参数。

目标表必须**预先存在**，插件不会建表。注意 `preSql` 是在任务阶段才执行的，建表语句写在这里来不及——作业初始化时就要读取表的列元数据。

## 批量写入

DuckDB 提供了绕过 SQL 层的 `Appender` 接口，是官方推荐的批量载入方式。本插件在满足以下全部条件时自动使用它：

- `writeMode` 为 `insert`；
- 配置的 `column` 与表的物理列顺序完全一致；
- 所有目标列都是标量类型。

否则会自动退回普通的 `INSERT` 批量写入，并在日志中说明原因，例如：

```
Falling back to the prepared statement, the configured columns [name, id, qty] do not match the physical order [id, name, qty]
```

之所以要求列顺序一致，是因为 Appender 只能按表的物理顺序写入全部列，无法指定列子集或改变顺序；如果不做校验，顺序不一致时会**静默写错列**。

## 连接配置

DuckDB 的连接选项以 `;` 分隔追加在 `jdbcUrl` 后面（注意不是 `?` 和 `&`）：

```
jdbc:duckdb:/data/test.duckdb;threads=4;memory_limit=4GB;temp_directory=/tmp
```

### 同一文件的多个连接必须配置一致

DuckDB 驱动按文件的绝对路径缓存数据库实例，同一个 JVM 里指向同一个文件的连接会复用这一个实例，而数据库级别的配置只由**第一个**建立实例的连接决定。后续连接要求不同配置时会直接报错：

```
Can't open a connection to same database file with a different configuration than existing connections
```

因此如果一个作业的 reader 和 writer 都指向同一个文件，两边的 `jdbcUrl` 选项必须写成完全一样。

### 关于 channel

建议显式设置 `channel: 1`。DuckDB 对同一个文件同一时刻只允许一个写事务，多 channel 并发写入只会增加写冲突，并不会提升吞吐。

## writeMode

- `insert` 表示采用 `insert into`；
- `replace` 表示采用 `insert or replace into`，需要目标表有主键或唯一约束；
- `update(col1,col2...)` 表示采用 `insert ... on conflict (col1,col2...) do update set ...`。

`replace` 和 `update` 都不使用 Appender，走普通的批量写入。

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

| Addax 内部类型         | DuckDB 数据类型                              |
| ---------------------- | -------------------------------------------- |
| Long                   | TINYINT / SMALLINT / INTEGER / BIGINT        |
| Double                 | FLOAT / DOUBLE                               |
| String                 | VARCHAR / 以及能被 DuckDB 隐式转换的其它类型 |
| String / Double / Long | DECIMAL                                      |
| Date                   | DATE / TIME / TIMESTAMP                      |
| Boolean                | BOOLEAN                                      |
| Bytes                  | BLOB                                         |

Appender 按**目标列的 DuckDB 类型**分派取值：整数列走 `asLong()`、浮点列走 `asDouble()`、DECIMAL 列走 `asBigDecimal()`、文本列走 `asString()`，因此 DECIMAL 目标列不管来源是文本还是数值都能精确落库。

`LIST`、`STRUCT`、`MAP`、`UNION` 等嵌套类型以及 `GEOMETRY` 暂不支持作为写入目标列，遇到时会报错。

::: note 1582-10-05 ~ 1582-10-14 历史日期驱动限制
Addax 写入 DuckDB 时已直接传递无时区的 `LocalDate` / `LocalDateTime`，但当前 `duckdb_jdbc` 驱动在写入 `TIMESTAMP` 列（`Appender#append(LocalDateTime)` 与 `PreparedStatement#setObject(LocalDateTime)`）时，会将格里高利历切换空洞区间（`1582-10-05` 至 `1582-10-14`）的日期偏移 10 天（例如 `1582-10-10 12:30:45` 会被写入为 `1582-10-20 12:30:45`）。`DATE` 列写入以及非空洞历史日期（如 `1500-02-28`、`0001-01-01`）不受影响；该行为属于上游驱动限制，待 `duckdb_jdbc` 修复后升级依赖即可。
:::
