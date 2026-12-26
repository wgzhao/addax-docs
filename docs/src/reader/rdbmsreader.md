# RDBMS Reader

RDBMS Reader 插件支持从传统 RDBMS 读取数据。这是一个通用关系数据库读取插件，可以通过注册数据库驱动等方式支持更多关系数据库读取。

同时 RDBMS Reader 又是其他关系型数据库读取插件的基础类。以下读取插件均依赖该插件

- [Oracle Reader](oraclereader)
- [MySQL Reader](mysqlreader)
- [PostgreSQL Reader](postgresqlreader)
- [ClickHouse Reader](clickhousereader)
- [SQLServer Reader](sqlserverreader)
- [Databend Reader](databendreader)
- [HANA Reader](hanareader)
- [Sybase Reader](sybasereader)
- [SQLite Reader](sqlitereader)
- [DM Reader](dmreader)
- [Kingbase Reader](kingbasereader)
- [DB2 Reader](db2reader)
- [OceanBase Reader](oceanbasereader)

::: warning 优先使用专用插件
如果已经提供了纯 Go 原生插件，请优先使用专用插件；`rdbmsreader` 在 Go 引擎中通过共享 [addax-jdbc-bridge](../jdbc-bridge) 接入任意厂商 JDBC 驱动，需将驱动 JAR 放入 `bridge/jdbc-bridge/drivers/` 目录。
:::

## 配置驱动

假定你需要读取 IBM DB2 的数据，因为没有提供专门的读取插件，所以我们可以使用该插件来实现，在使用之前，需要下载对应的 JDBC 驱动，并拷贝到 `plugin/reader/rdbmsreader/libs` 目录。
如果你的驱动类名比较特殊，则需要在任务配置文件的 `reader.parameter.connection.driver` 中填写正确的 JDBC 驱动名，比如 DB2 的驱动名为 `com.ibm.db2.jcc.DB2Driver`。旧写法 `reader.parameter.driver` 仍然兼容，但会打印弃用警告。如果不填写，则插件会自动猜测驱动名。

以下列出常见的数据库以及对应的驱动名称

- [Apache Impala](http://impala.apache.org/): `com.cloudera.impala.jdbc41.Driver`
- [Enterprise DB](https://www.enterprisedb.com/): `com.edb.Driver`
- [PrestoDB](https://prestodb.io/): `com.facebook.presto.jdbc.PrestoDriver`
- [IBM DB2](https://www.ibm.com/analytics/db2): `com.ibm.db2.jcc.DB2Driver`
- [MySQL](https://www.mysql.com): `com.mysql.cj.jdbc.Driver`
- [Sybase Server](https://www.sap.com/products/sybase-ase.html): `com.sybase.jdbc3.jdbc.SybDriver`
- [TDengine](https://www.taosdata.com/cn/): `com.taosdata.jdbc.TSDBDriver`
- [达梦数据库](https://www.dameng.com/): `dm.jdbc.driver.DmDriver`
- [星环Inceptor](http://transwarp.io/): `io.transwarp.jdbc.InceptorDriver`
- [TrinoDB](https://trino.io): `io.trino.jdbc.TrinoDriver`
- [PrestoSQL](https://trino.io): `io.prestosql.jdbc.PrestoDriver`
- [Oracle DB](https://www.oracle.com/database/): `oracle.jdbc.OracleDriver`
- [PostgreSQL](https://postgresql.org): `org.postgresql.Driver`

## 配置说明

以下配置展示了如何从 Presto 数据库读取数据到终端

<<<@/public/assets/jobs/rdbmsreader.json

## 参数说明

下表中的配置路径以 `reader.parameter` 为根。`connection` 既可以写成对象，也可以写成只包含一个元素的数组；写成多元素数组时只有第一个元素生效。

### 配置结构

<!--@include: ../_partials/reader/rdbms-structure.md#base -->

上图只表示配置层级，是否必填、数据类型和默认值见下表。

| 配置路径            |   是否必须   | 数据类型 | 默认值 | 描述                                                                                                                                                      |
| :------------------ | :----------: | -------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| connection          |      是      | object   | 无     | 连接信息，子项见下；可写成对象，也可写成只包含一个元素的数组                                                                                              |
| connection.jdbcUrl  |      是      | string   | 无     | 对端数据库的 JDBC 连接信息，jdbcUrl 按照 RDBMS 官方规范，并可填写连接附加控制信息                                                                       |
| connection.table    | 是（表模式） | list     | 无     | 所选取的需要同步的表名，使用 JSON 数组格式；配置为多张表时，用户需自行保证多张表是同一表结构，与 `connection.querySql` 互斥                               |
| connection.querySql |      否      | list     | 无     | 使用自定义的 SQL 而不是指定表来获取数据，与 `connection.table` 互斥；配置后忽略 `column` 配置项                                                           |
| connection.driver   |      否      | string   | 无     | 自定义驱动类名；未配置时根据 `connection.jdbcUrl` 猜测。顶层 `driver` 是已弃用的旧写法，仍兼容但会打印弃用警告；两者同时配置时以 `connection.driver` 为准 |
| username            |      是      | string   | 无     | 数据源的用户名                                                                                                                                            |
| password            |      否      | string   | 无     | 数据源指定用户名的密码                                                                                                                                    |
| column              | 是（表模式） | list     | 无     | 所配置的表中需要同步的列名集合；配置 `connection.querySql` 时不需要，详细描述见后                                                                         |
| excludeColumn       |      否      | list     | 无     | 需要排除的列名字段，仅在 `column` 配置为 `*` 时有效                                                                                                       |
| splitPk             |      否      | string   | 无     | 使用 splitPk 代表的字段进行数据分片，这样可以大大提高数据同步的效能，注意事项见后                                                                         |
| autoPk              |      否      | boolean  | false  | 是否自动猜测分片主键，`3.2.6` 版本引入，详见后面描述                                                                                                      |
| where               |      否      | string   | 无     | 针对表的筛选条件                                                                                                                                          |
| session             |      否      | list     | 无     | 针对本地连接，修改会话配置，详见下文                                                                                                                      |
| fetchSize           |      否      | int      | 1024   | 定义了插件和数据库服务器端每次批量数据获取条数，调高该值可能导致 Addax 出现 OOM                                                                           |

### connection.jdbcUrl

`jdbcUrl` 除了配置必要的信息外，我们还可以增加每种驱动的特定配置属性，这里特别提到我们可以利用配置属性对代理的支持从而实现通过代理访问数据库的功能。比如对于 PrestoSQL 数据库的 JDBC 驱动而言，支持 `socksProxy` 参数，于是上述配置的 `jdbcUrl` 可以修改为

`jdbc:presto://127.0.0.1:8080/hive?socksProxy=192.168.1.101:1081`

大部分关系型数据库的 JDBC 驱动支持 `socksProxyHost,socksProxyPort` 参数来支持代理访问。也有一些特别的情况。

以下是各类数据库 JDBC 驱动所支持的代理类型以及配置方式

| 数据库 | 代理类型 | 代理配置                      | 例子                                               |
| ------ | -------- | ----------------------------- | -------------------------------------------------- |
| MySQL  | socks    | socksProxyHost,socksProxyPort | `socksProxyHost=192.168.1.101&socksProxyPort=1081` |
| Presto | socks    | socksProxy                    | `socksProxy=192.168.1.101:1081`                    |
| Presto | http     | httpProxy                     | `httpProxy=192.168.1.101:3128`                     |

### connection.table

所选取的需要同步的表名，当配置为多张表时，用户自己需保证多张表是同一表结构。多个表可以使用正则表达式来配置，比如 `["t1", "t2", "t3"]` 或者 `["t[1-3]"]` 都表示选择 `t1`, `t2`, `t3` 三张表。也可以两者混合配置，比如:

```json
{
  "connection": {
    "table": ["t1", "tbl[2-3]"]
  }
}
```

上述配置会选择 `t1`, `tbl2`, `tbl3` 三张表进行同步。

### connection.driver

大部分情况下，一个数据库的 JDBC 驱动是固定的，但有些因为版本的不同，所建议的驱动类名不同，比如 MySQL。新的 MySQL JDBC 驱动类型推荐使用 `com.mysql.cj.jdbc.Driver` 而不是以前的 `com.mysql.jdbc.Driver`。如果想要使用旧的驱动名称，则配置 `connection.driver`。顶层 `driver` 是已弃用的旧写法，仍兼容但会打印弃用警告；两者同时配置时以 `connection.driver` 为准。否则插件会自动依据 `connection.jdbcUrl` 中的字符串来猜测驱动名称。

### column

所配置的表中需要同步的列名集合，使用JSON的数组描述字段信息。用户使用 `*` 代表默认使用所有列配置，例如 `["*"]`。

支持列裁剪，即列可以挑选部分列进行导出。

支持列换序，即列可以不按照表schema信息进行导出。

支持常量配置，用户需要按照JSON格式:

``["id", "`table`", "1", "'bazhen.csy'", "null", "to_char(a + 1)", "2.3" , "true"]``

- `id` 为普通列名
- `` `table` `` 为包含保留字的列名，
- `1` 为整型数字常量，
- `'bazhen.csy'`为字符串常量
- `null` 为空值，注意，这里的 `null` 必须以字符串形式出现，即用双引号引用
- `to_char(a + 1)`为表达式，
- `2.3` 为浮点数，
- `true` 为布尔值，同样的，这里的布尔值也必须用双引号引用

::: important
`column` 必须显式填写，不允许为空。
:::

### excludeColumn

存在这样的一种情况，我们需要读取绝大部分表的字段，如果表字段特别多的情况下，配置 `column` 显然是一件耗时的事情。
特别的，一般我们把业务数据采集到大数据平台时，会增加一些包括分区字段，采集信息的额外字段，当我们需要回写业务数据表时，这些字段我们需要排除。
在这种考虑下，我们引入了 `excludeColumn` 配置项，当 `column` 配置为 `*` 时，`excludeColumn` 配置项生效，用于排除部分字段。

比如:

```json
{
  "column": ["*"],
  "excludeColumn": ["etl_time", "etl_source", "dt"]
}
```

### splitPk

如果指定 `splitPk`，表示用户希望使用 `splitPk` 代表的字段进行数据分片，因此会启动并发任务进行数据同步，这样可以大大提高数据同步的效能。

推荐 `splitPk` 用户使用表主键，因为表主键通常情况下比较均匀，因此切分出来的分片也不容易出现数据热点。

目前 `splitPk` 仅支持整型、字符串型数据(ASCII类型) 切分，不支持浮点、日期等其他类型。如果用户指定其他非支持类型，RDBMSReader 将报错！

`splitPk` 如果不填写，将视作用户不对单表进行切分，而使用单通道同步全量数据。

### autoPk

从 `3.2.6` 版本开始，支持自动获取表主键或唯一索引，如果设置为 `true`，程序将猜测可用于拆分表的字段，它通过查询数据库的元数据信息，获取指定表中具有主键或单字段唯一索引的字段，
如果有多个字段符合要求，则优先使用数字类型的字段，其次使用字符类型的字段。如果没有符合要求的字段，则不切分表。
如果配置了 `autoPk`，则任务执行时，有类似如下的日志输出:

```
2025-04-13 23:17:11.036 [ job-0] INFO CommonRdbmsReader$Job - The split key is not configured, try to guess the split key.
2025-04-13 23:17:11.059 [       job-0] INFO  CommonRdbmsReader$Job - Take the field id as split key
```

该特性目前支持的数据库有：

- ClickHouse
- MySQL
- Oracle
- PostgreSQL
- SQL Server
- SQLite
- Sybase ASE

::: warning
注意，如果同时配置了 `splitPk` 和 `autoPk`，则 `splitPk` 优先级更高，`autoPk` 将被忽略。
:::

### session

控制写入数据的时间格式，时区等的配置，目前仅对 `MySQL`, `Oracle`, `SQLServer` 有效。下面是一个针对 Oracle 数据库配置 `session` 的例子。

```json
{
  "session": [
    "alter session set NLS_DATE_FORMAT='yyyy-mm-dd hh24:mi:ss'",
    "alter session set NLS_TIMESTAMP_FORMAT='yyyy-mm-dd hh24:mi:ss'",
    "alter session set NLS_TIMESTAMP_TZ_FORMAT='yyyy-mm-dd hh24:mi:ss'",
    "alter session set TIME_ZONE='Asia/Chongqing'"
  ]
}
```

注意 `&quot;`是 `"` 的转义字符串

### connection.querySql

如果配置了 `querySql`，则使用自定义的 SQL 而不是指定表来获取数据。同时，`querySql` 还支持从外部读取 SQL 文件，这也可以减少复杂 SQL 在写入 `json` 文件中的难度。
假定 `/tmp/t.sql` 文件有如下内容:

```sql
select * from t where id < 10
```

那么可以配置如下:

```json
{
  "connection": {
    "querySql": ["@/tmp/t.sql"]
  }
}
```

## 类型转换

| Addax 内部类型 | RDBMS 数据类型                                                |
| -------------- | ------------------------------------------------------------- |
| Long           | int, tinyint, smallint, mediumint, int, bigint                |
| Double         | float, double, decimal                                        |
| String         | varchar, char, tinytext, text, mediumtext, longtext, year,xml |
| Date           | date, datetime, timestamp, time                               |
| Boolean        | bit, bool                                                     |
| Bytes          | tinyblob, mediumblob, blob, longblob, varbinary               |
