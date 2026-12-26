# Plugins Overview

Addax ships **73 built-in reader and writer plugins** (**37 Readers + 36 Writers**) inside a single static binary:

- **57 Native Pure-Go Plugins**: zero JVM, zero CGO, direct protocol support.
- **16 Shared JDBC Bridge Plugins**: transparently routed through [addax-jdbc-bridge](jdbc-bridge) with on-demand startup and bounded connection pooling.

Run `addax --list-plugins` to inspect all plugins compiled into your binary.

## RDBMS

| Data Source | Mode | Reader | Writer |
| --- | --- | --- | --- |
| MySQL / MariaDB | Native Go | [mysqlreader](reader/mysqlreader) | [mysqlwriter](writer/mysqlwriter) |
| PostgreSQL | Native Go (`pgx/v5` + `COPY`) | [postgresqlreader](reader/postgresqlreader) | [postgresqlwriter](writer/postgresqlwriter) |
| Greenplum | Native Go | [greenplumreader](reader/greenplumreader) | [greenplumwriter](writer/greenplumwriter) |
| Oracle | Native Go (`go-ora`) | [oraclereader](reader/oraclereader) | [oraclewriter](writer/oraclewriter) |
| SQL Server | Native Go | [sqlserverreader](reader/sqlserverreader) | [sqlserverwriter](writer/sqlserverwriter) |
| SQLite | Native Go | [sqlitereader](reader/sqlitereader) | [sqlitewriter](writer/sqlitewriter) |
| DBF | Native Go | [dbfreader](reader/dbfreader) | [dbfwriter](writer/dbfwriter) |
| DM | JDBC Bridge | [dmreader](reader/dmreader) | [dmwriter](writer/dmwriter) |
| Kingbase | JDBC Bridge | [kingbasereader](reader/kingbasereader) | [kingbasewriter](writer/kingbasewriter) |
| OceanBase | JDBC Bridge | [oceanbasereader](reader/oceanbasereader) | [oceanbasewriter](writer/oceanbasewriter) |
| IBM DB2 | JDBC Bridge | [db2reader](reader/db2reader) | [db2writer](writer/db2writer) |
| SAP HANA | JDBC Bridge | [hanareader](reader/hanareader) | [hanawriter](writer/hanawriter) |
| Sybase | JDBC Bridge | [sybasereader](reader/sybasereader) | [sybasewriter](writer/sybasewriter) |
| Generic JDBC / RDBMS | JDBC Bridge | [jdbcbridgereader](reader/jdbcbridgereader) / [rdbmsreader](reader/rdbmsreader) | [jdbcbridgewriter](writer/jdbcbridgewriter) / [rdbmswriter](writer/rdbmswriter) |

## OLAP & Cloud Data Warehouses

| Data Source | Mode | Reader | Writer |
| --- | --- | --- | --- |
| ClickHouse | Native Go | [clickhousereader](reader/clickhousereader) | [clickhousewriter](writer/clickhousewriter) |
| Apache Doris | Native Go (MySQL + Stream Load) | [dorisreader](reader/dorisreader) | [doriswriter](writer/doriswriter) |
| StarRocks | Native Go (MySQL + Stream Load) | [starrocksreader](reader/starrocksreader) | [starrockswriter](writer/starrockswriter) |
| Databend | Native Go | [databendreader](reader/databendreader) | [databendwriter](writer/databendwriter) |
| Google BigQuery | Native Go | [bigqueryreader](reader/bigqueryreader) | [bigquerywriter](writer/bigquerywriter) |

## Data Lake, Object Storage & Files

| Data Source | Mode | Reader | Writer |
| --- | --- | --- | --- |
| HDFS (Text/CSV/Parquet/ORC + Gzip/Snappy/Zstd/LZ4 + Kerberos) | Native Go | [hdfsreader](reader/hdfsreader) | [hdfswriter](writer/hdfswriter) |
| Apache Hive | Native Go (`hive-go`) | [hivereader](reader/hivereader) | — (write via `hdfswriter`) |
| Amazon S3 / MinIO | Native Go | [s3reader](reader/s3reader) | [s3writer](writer/s3writer) |
| FTP / SFTP | Native Go | [ftpreader](reader/ftpreader) | [ftpwriter](writer/ftpwriter) |
| Excel (`.xlsx`) | Native Go | [excelreader](reader/excelreader) | [excelwriter](writer/excelwriter) |
| JSON File | Native Go | [jsonfilereader](reader/jsonfilereader) | [jsonfilewriter](writer/jsonfilewriter) |
| Text / CSV | Native Go | [txtfilereader](reader/txtfilereader) | [txtfilewriter](writer/txtfilewriter) |
| HTTP / REST | Native Go | [httpreader](reader/httpreader) | [httpwriter](writer/httpwriter) |
| Memory Stream | Native Go | [streamreader](reader/streamreader) | [streamwriter](writer/streamwriter) |

## NoSQL, Search, Time-Series & Messaging

| Data Source | Mode | Reader | Writer |
| --- | --- | --- | --- |
| Elasticsearch / OpenSearch | Native Go | [elasticsearchreader](reader/elasticsearchreader) | [elasticsearchwriter](writer/elasticsearchwriter) |
| MongoDB | Native Go | [mongodbreader](reader/mongodbreader) | [mongodbwriter](writer/mongodbwriter) |
| Redis | Native Go | [redisreader](reader/redisreader) | [rediswriter](writer/rediswriter) |
| Apache Cassandra | Native Go | [cassandrareader](reader/cassandrareader) | [cassandrawriter](writer/cassandrawriter) |
| Apache Kafka | Native Go (`franz-go`) | [kafkareader](reader/kafkareader) | [kafkawriter](writer/kafkawriter) |
| TDengine | Native Go | [tdenginereader](reader/tdenginereader) | [tdenginewriter](writer/tdenginewriter) |
| InfluxDB 2 | Native Go | [influxdb2reader](reader/influxdb2reader) | [influxdb2writer](writer/influxdb2writer) |
| Apache IoTDB | Native Go | [iotdbreader](reader/iotdbreader) | [iotdbwriter](writer/iotdbwriter) |
