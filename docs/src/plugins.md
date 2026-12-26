# 插件总览

Addax Go 引擎在单一静态二进制中内置 **73 个读写插件**（**37 个 Reader + 36 个 Writer**），分为两类：

- **纯 Go 原生插件（57 个）**：直接以纯 Go 协议直连数据源，零 JVM、零 CGO，开箱即用；
- **共享 JDBC Bridge 插件（16 个）**：透明路由至共享常驻 JVM 守护进程 [addax-jdbc-bridge](jdbc-bridge)，支持按需自动拉起与有界连接池限流。

可通过 `addax --list-plugins` 随时查看当前二进制内置的全部插件。

---

## 关系型数据库（RDBMS）

| 数据源 | 实现方式 | Reader | Writer |
| --- | --- | --- | --- |
| MySQL / MariaDB | 纯 Go 原生 | [mysqlreader](reader/mysqlreader) | [mysqlwriter](writer/mysqlwriter) |
| PostgreSQL | 纯 Go 原生（`pgx/v5` + `COPY`） | [postgresqlreader](reader/postgresqlreader) | [postgresqlwriter](writer/postgresqlwriter) |
| Greenplum | 纯 Go 原生 | [greenplumreader](reader/greenplumreader) | [greenplumwriter](writer/greenplumwriter) |
| Oracle | 纯 Go 原生（`go-ora`） | [oraclereader](reader/oraclereader) | [oraclewriter](writer/oraclewriter) |
| SQL Server | 纯 Go 原生 | [sqlserverreader](reader/sqlserverreader) | [sqlserverwriter](writer/sqlserverwriter) |
| SQLite | 纯 Go 原生 | [sqlitereader](reader/sqlitereader) | [sqlitewriter](writer/sqlitewriter) |
| DBF | 纯 Go 原生 | [dbfreader](reader/dbfreader) | [dbfwriter](writer/dbfwriter) |
| 达梦（DM） | 共享 JDBC Bridge | [dmreader](reader/dmreader) | [dmwriter](writer/dmwriter) |
| 人大金仓（Kingbase） | 共享 JDBC Bridge | [kingbasereader](reader/kingbasereader) | [kingbasewriter](writer/kingbasewriter) |
| OceanBase | 共享 JDBC Bridge | [oceanbasereader](reader/oceanbasereader) | [oceanbasewriter](writer/oceanbasewriter) |
| IBM DB2 | 共享 JDBC Bridge | [db2reader](reader/db2reader) | [db2writer](writer/db2writer) |
| SAP HANA | 共享 JDBC Bridge | [hanareader](reader/hanareader) | [hanawriter](writer/hanawriter) |
| Sybase | 共享 JDBC Bridge | [sybasereader](reader/sybasereader) | [sybasewriter](writer/sybasewriter) |
| 通用 JDBC / RDBMS | 共享 JDBC Bridge | [jdbcbridgereader](reader/jdbcbridgereader) / [rdbmsreader](reader/rdbmsreader) | [jdbcbridgewriter](writer/jdbcbridgewriter) / [rdbmswriter](writer/rdbmswriter) |

---

## 分析型数据库与云数仓（OLAP）

| 数据源 | 实现方式 | Reader | Writer |
| --- | --- | --- | --- |
| ClickHouse | 纯 Go 原生 | [clickhousereader](reader/clickhousereader) | [clickhousewriter](writer/clickhousewriter) |
| Apache Doris | 纯 Go（MySQL 读 + HTTP Stream Load 写） | [dorisreader](reader/dorisreader) | [doriswriter](writer/doriswriter) |
| StarRocks | 纯 Go（MySQL 读 + HTTP Stream Load 写） | [starrocksreader](reader/starrocksreader) | [starrockswriter](writer/starrockswriter) |
| Databend | 纯 Go 原生 | [databendreader](reader/databendreader) | [databendwriter](writer/databendwriter) |
| Google BigQuery | 纯 Go 原生 | [bigqueryreader](reader/bigqueryreader) | [bigquerywriter](writer/bigquerywriter) |

---

## 大数据存储、对象存储与文件

| 数据源 | 实现方式 | Reader | Writer |
| --- | --- | --- | --- |
| HDFS（Text/CSV/Parquet/ORC + Gzip/Snappy/Zstd/LZ4 + Kerberos） | 纯 Go 原生 | [hdfsreader](reader/hdfsreader) | [hdfswriter](writer/hdfswriter) |
| Apache Hive | 纯 Go 原生（`hive-go`） | [hivereader](reader/hivereader) | —（推荐经 `hdfswriter` 写表目录） |
| Amazon S3 / MinIO | 纯 Go 原生 | [s3reader](reader/s3reader) | [s3writer](writer/s3writer) |
| FTP / SFTP | 纯 Go 原生 | [ftpreader](reader/ftpreader) | [ftpwriter](writer/ftpwriter) |
| Excel (`.xlsx`) | 纯 Go 原生 | [excelreader](reader/excelreader) | [excelwriter](writer/excelwriter) |
| JSON 文件 | 纯 Go 原生 | [jsonfilereader](reader/jsonfilereader) | [jsonfilewriter](writer/jsonfilewriter) |
| 文本 / CSV 文件 | 纯 Go 原生 | [txtfilereader](reader/txtfilereader) | [txtfilewriter](writer/txtfilewriter) |
| HTTP / REST | 纯 Go 原生 | [httpreader](reader/httpreader) | [httpwriter](writer/httpwriter) |
| 内存流（压测与调试） | 纯 Go 原生 | [streamreader](reader/streamreader) | [streamwriter](writer/streamwriter) |

---

## NoSQL、搜索引擎、时序与消息队列

| 数据源 | 实现方式 | Reader | Writer |
| --- | --- | --- | --- |
| Elasticsearch / OpenSearch | 纯 Go 原生 | [elasticsearchreader](reader/elasticsearchreader) | [elasticsearchwriter](writer/elasticsearchwriter) |
| MongoDB | 纯 Go 原生 | [mongodbreader](reader/mongodbreader) | [mongodbwriter](writer/mongodbwriter) |
| Redis | 纯 Go 原生 | [redisreader](reader/redisreader) | [rediswriter](writer/rediswriter) |
| Apache Cassandra | 纯 Go 原生 | [cassandrareader](reader/cassandrareader) | [cassandrawriter](writer/cassandrawriter) |
| Apache Kafka | 纯 Go 原生（`franz-go`） | [kafkareader](reader/kafkareader) | [kafkawriter](writer/kafkawriter) |
| TDengine | 纯 Go 原生 | [tdenginereader](reader/tdenginereader) | [tdenginewriter](writer/tdenginewriter) |
| InfluxDB 2 | 纯 Go 原生 | [influxdb2reader](reader/influxdb2reader) | [influxdb2writer](writer/influxdb2writer) |
| Apache IoTDB | 纯 Go 原生 | [iotdbreader](reader/iotdbreader) | [iotdbwriter](writer/iotdbwriter) |
