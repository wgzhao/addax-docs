# 插件总览

Addax 内置 **38 个读取插件（Reader）** 与 **36 个写入插件（Writer）**，覆盖关系型数据库、分析型 OLAP、数据湖、NoSQL、文件系统与时序/消息流。任意 Reader 与 Writer 可通过一份 JSON 自由组合。

::: tip 通用 JDBC 与对象存储说明
- **DB2、达梦、人大金仓等标准 JDBC 数据库**可直接使用 [RDBMS Reader](reader/rdbmsreader) / [RDBMS Writer](writer/rdbmswriter)。
- **MinIO、阿里云 OSS、腾讯云 COS 等 S3 兼容对象存储**可直接使用 [S3 Reader](reader/s3reader) / [S3 Writer](writer/s3writer)。
:::

## 关系型数据库（RDBMS）

| 数据源 | 读取插件（Reader） | 写入插件（Writer） | 说明 |
| --- | --- | --- | --- |
| MySQL | [MySQL Reader](reader/mysqlreader) | [MySQL Writer](writer/mysqlwriter) | 内置 Connector/J 8.x，支持替换 5.1 驱动 |
| PostgreSQL | [PostgreSQL Reader](reader/postgresqlreader) | [PostgreSQL Writer](writer/postgresqlwriter) | 支持标准 JDBC 与高效写入 |
| Oracle | [Oracle Reader](reader/oraclereader) | [Oracle Writer](writer/oraclewriter) | 支持 Service Name / SID |
| SQL Server | [SQL Server Reader](reader/sqlserverreader) | [SQL Server Writer](writer/sqlserverwriter) | 支持主流版本 |
| SAP HANA | [HANA Reader](reader/hanareader) | [HANA Writer](writer/hanawriter) | 需按文档放置 JDBC 驱动 |
| Greenplum | — | [Greenplum Writer](writer/greenplumwriter) | 读取可使用 PostgreSQL Reader |
| Sybase | [Sybase Reader](reader/sybasereader) | [Sybase Writer](writer/sybasewriter) | 支持 jTDS / JDBC 连接 |
| SQLite | [SQLite Reader](reader/sqlitereader) | [SQLite Writer](writer/sqlitewriter) | 本地嵌入式数据库 |
| Microsoft Access | [Access Reader](reader/accessreader) | [Access Writer](writer/accesswriter) | 支持 `.mdb` / `.accdb` |
| DBF | [DBF Reader](reader/dbfreader) | [DBF Writer](writer/dbfwriter) | 支持 dBase / FoxPro 文件 |
| 通用 RDBMS | [RDBMS Reader](reader/rdbmsreader) | [RDBMS Writer](writer/rdbmswriter) | 适用于 DB2、国产数据库等任意 JDBC 源 |

## 分析型数据库（OLAP）

| 数据源 | 读取插件（Reader） | 写入插件（Writer） | 说明 |
| --- | --- | --- | --- |
| Google BigQuery | [BigQuery Reader](reader/bigqueryreader) | [BigQuery Writer](writer/bigquerywriter) | 云原生数仓，支持 REST Query API 读取与 NDJSON Load Job 写入 |
| ClickHouse | [ClickHouse Reader](reader/clickhousereader) | [ClickHouse Writer](writer/clickhousewriter) | 面向高吞吐分析同步 |
| Apache Doris | [Doris Reader](reader/dorisreader) | [Doris Writer](writer/doriswriter) | 写入支持 Stream Load |
| StarRocks | — | [StarRocks Writer](writer/starrockswriter) | 写入支持 Stream Load，读取可用 MySQL Reader |
| Databend | [Databend Reader](reader/databendreader) | [Databend Writer](writer/databendwriter) | 云原生数仓 |
| DuckDB | [DuckDB Reader](reader/duckdbreader) | [DuckDB Writer](writer/duckdbwriter) | 本地分析引擎，支持 Parquet 等扩展 |

## 数据湖与文件存储

| 数据源 | 读取插件（Reader） | 写入插件（Writer） | 说明 |
| --- | --- | --- | --- |
| Apache Iceberg | [Iceberg Reader](reader/icebergreader) | [Iceberg Writer](writer/icebergwriter) | 支持 Hadoop / Hive Catalog、快照与增量读取 |
| Delta Lake | [Delta Lake Reader](reader/deltalakereader) | [Delta Lake Writer](writer/deltalakewriter) | 基于 Delta Kernel Java，支持表路径直连、Time Travel、Schema 演进与删除向量 |
| Apache Paimon | [Paimon Reader](reader/paimonreader) | [Paimon Writer](writer/paimonwriter) | 湖仓一体表格式，支持并行分片、快照/Tag 与增量读取 |
| Apache Hive | [Hive Reader](reader/hivereader) | — | 写入 HDFS 分区目录可用 HDFS Writer |
| Apache Kudu | [Kudu Reader](reader/kudureader) | [Kudu Writer](writer/kuduwriter) | 支持高并发扫描与写入 |
| HDFS | [HDFS Reader](reader/hdfsreader) | [HDFS Writer](writer/hdfswriter) | 支持 Text / ORC / Parquet 与 Kerberos |
| Amazon S3 | [S3 Reader](reader/s3reader) | [S3 Writer](writer/s3writer) | 兼容 MinIO 及各类 S3 协议对象存储 |
| Excel | [Excel Reader](reader/excelreader) | [Excel Writer](writer/excelwriter) | 支持 `.xls` / `.xlsx` |
| FTP / SFTP | [FTP Reader](reader/ftpreader) | [FTP Writer](writer/ftpwriter) | 远程文件采集与导出 |
| Text / CSV | [Text File Reader](reader/txtfilereader) | [Text File Writer](writer/txtfilewriter) | 本地文本与分隔符文件 |
| JSON File | [JSON File Reader](reader/jsonfilereader) | — | 支持结构化 JSON 文件抽取 |
| HTTP / REST | [HTTP Reader](reader/httpreader) | — | 支持 REST API 分页与认证采集 |

## NoSQL 与搜索引擎

| 数据源 | 读取插件（Reader） | 写入插件（Writer） | 说明 |
| --- | --- | --- | --- |
| Elasticsearch | [Elasticsearch Reader](reader/elasticsearchreader) | [Elasticsearch Writer](writer/elasticsearchwriter) | 支持 Bulk 写入与 Scroll 查询 |
| MongoDB | [MongoDB Reader](reader/mongodbreader) | [MongoDB Writer](writer/mongodbwriter) | 支持嵌套文档与聚合筛选 |
| Redis | [Redis Reader](reader/redisreader) | [Redis Writer](writer/rediswriter) | 支持常见数据结构与批量写入 |
| Cassandra | [Cassandra Reader](reader/cassandrareader) | [Cassandra Writer](writer/cassandrawriter) | 分布式宽列存储 |
| HBase 2.0+ | [HBase 2.0.x Reader](reader/hbase20xreader) | — | 原生 API 读取 |
| HBase 2.0+ SQL (Phoenix) | [HBase 2.0.x SQL Reader](reader/hbase20xsqlreader) | [HBase 2.0.x SQL Writer](writer/hbase20xsqlwriter) | 通过 Phoenix Thin/Thick 客户端读写 |

## 时序、消息流与测试工具

| 数据源 | 读取插件（Reader） | 写入插件（Writer） | 说明 |
| --- | --- | --- | --- |
| Apache Kafka | [Kafka Reader](reader/kafkareader) | [Kafka Writer](writer/kafkawriter) | 支持按 Offset / 时间范围批量同步 |
| TDengine | [TDengine Reader](reader/tdenginereader) | [TDengine Writer](writer/tdenginewriter) | 物联网时序数据库 |
| InfluxDB 2 | [InfluxDB 2 Reader](reader/influxdb2reader) | [InfluxDB 2 Writer](writer/influxdb2writer) | 支持 Flux 查询与 Line Protocol 写入 |
| Apache IoTDB | [IoTDB Reader](reader/iotdbreader) | [IoTDB Writer](writer/iotdbwriter) | 工业物联网时序数据库 |
| Stream（内存/终端） | [Stream Reader](reader/streamreader) | [Stream Writer](writer/streamwriter) | 造数、压测与本地调试 |
