# Plugins Overview

Addax ships with **38 Reader plugins** and **36 Writer plugins**, spanning relational databases, analytical OLAP engines, data lakes, NoSQL stores, file systems, and time-series / streaming platforms. Any Reader can be paired with any Writer through a single JSON job configuration.

::: tip Generic JDBC & S3-compatible storage
- **DB2 and other standard JDBC databases** work directly through [RDBMS Reader](reader/rdbmsreader) and [RDBMS Writer](writer/rdbmswriter).
- **MinIO and other S3-compatible object stores** work directly through [S3 Reader](reader/s3reader) and [S3 Writer](writer/s3writer).
:::

## Relational Databases (RDBMS)

| Data Source | Reader Plugin | Writer Plugin | Notes |
| --- | --- | --- | --- |
| MySQL | [MySQL Reader](reader/mysqlreader) | [MySQL Writer](writer/mysqlwriter) | Ships with Connector/J 8.x; replaceable with 5.1 |
| PostgreSQL | [PostgreSQL Reader](reader/postgresqlreader) | [PostgreSQL Writer](writer/postgresqlwriter) | Standard JDBC read and batch write |
| Oracle | [Oracle Reader](reader/oraclereader) | [Oracle Writer](writer/oraclewriter) | Supports Service Name and SID |
| SQL Server | [SQL Server Reader](reader/sqlserverreader) | [SQL Server Writer](writer/sqlserverwriter) | Supports mainstream SQL Server editions |
| SAP HANA | [HANA Reader](reader/hanareader) | [HANA Writer](writer/hanawriter) | Requires SAP JDBC driver installation |
| Greenplum | — | [Greenplum Writer](writer/greenplumwriter) | Use PostgreSQL Reader for reading |
| Sybase | [Sybase Reader](reader/sybasereader) | [Sybase Writer](writer/sybasewriter) | Supports jTDS / JDBC connections |
| SQLite | [SQLite Reader](reader/sqlitereader) | [SQLite Writer](writer/sqlitewriter) | Local embedded SQLite files |
| Microsoft Access | [Access Reader](reader/accessreader) | [Access Writer](writer/accesswriter) | Supports `.mdb` and `.accdb` |
| DBF | [DBF Reader](reader/dbfreader) | [DBF Writer](writer/dbfwriter) | dBase / FoxPro `.dbf` files |
| Generic RDBMS | [RDBMS Reader](reader/rdbmsreader) | [RDBMS Writer](writer/rdbmswriter) | Works with DB2 and any JDBC-compliant database |

## Analytical Databases (OLAP)

| Data Source | Reader Plugin | Writer Plugin | Notes |
| --- | --- | --- | --- |
| Google BigQuery | [BigQuery Reader](reader/bigqueryreader) | [BigQuery Writer](writer/bigquerywriter) | Serverless cloud data warehouse; REST Query API reads and batched NDJSON Load Job writes |
| ClickHouse | [ClickHouse Reader](reader/clickhousereader) | [ClickHouse Writer](writer/clickhousewriter) | High-throughput analytical sync |
| Apache Doris | [Doris Reader](reader/dorisreader) | [Doris Writer](writer/doriswriter) | Writer uses Stream Load |
| StarRocks | — | [StarRocks Writer](writer/starrockswriter) | Writer uses Stream Load; read via MySQL Reader |
| Databend | [Databend Reader](reader/databendreader) | [Databend Writer](writer/databendwriter) | Cloud-native data warehouse |
| DuckDB | [DuckDB Reader](reader/duckdbreader) | [DuckDB Writer](writer/duckdbwriter) | Embedded analytical engine |

## Data Lakes & File Storage

| Data Source | Reader Plugin | Writer Plugin | Notes |
| --- | --- | --- | --- |
| Apache Iceberg | [Iceberg Reader](reader/icebergreader) | [Iceberg Writer](writer/icebergwriter) | Supports Hadoop / Hive catalogs, snapshots, and incremental reads |
| Delta Lake | [Delta Lake Reader](reader/deltalakereader) | [Delta Lake Writer](writer/deltalakewriter) | Powered by Delta Kernel Java; supports direct table paths, Time Travel, schema evolution, and deletion vectors |
| Apache Paimon | [Paimon Reader](reader/paimonreader) | [Paimon Writer](writer/paimonwriter) | Lakehouse table format; supports parallel splits, snapshots/tags, and incremental reads |
| Apache Hive | [Hive Reader](reader/hivereader) | — | Write to Hive tables via HDFS Writer |
| Apache Kudu | [Kudu Reader](reader/kudureader) | [Kudu Writer](writer/kuduwriter) | Parallel scan and write |
| HDFS | [HDFS Reader](reader/hdfsreader) | [HDFS Writer](writer/hdfswriter) | Supports Text, ORC, Parquet, and Kerberos |
| Amazon S3 | [S3 Reader](reader/s3reader) | [S3 Writer](writer/s3writer) | Compatible with MinIO and S3-protocol storage |
| Excel | [Excel Reader](reader/excelreader) | [Excel Writer](writer/excelwriter) | Supports `.xls` and `.xlsx` |
| FTP / SFTP | [FTP Reader](reader/ftpreader) | [FTP Writer](writer/ftpwriter) | Remote file ingestion and export |
| Text / CSV | [Text File Reader](reader/txtfilereader) | [Text File Writer](writer/txtfilewriter) | Local delimited text files |
| JSON File | [JSON File Reader](reader/jsonfilereader) | — | Structured JSON file extraction |
| HTTP / REST | [HTTP Reader](reader/httpreader) | — | REST API ingestion with pagination & auth |

## NoSQL & Search

| Data Source | Reader Plugin | Writer Plugin | Notes |
| --- | --- | --- | --- |
| Elasticsearch | [Elasticsearch Reader](reader/elasticsearchreader) | [Elasticsearch Writer](writer/elasticsearchwriter) | Bulk indexing and scroll reads |
| MongoDB | [MongoDB Reader](reader/mongodbreader) | [MongoDB Writer](writer/mongodbwriter) | Nested documents and query filters |
| Redis | [Redis Reader](reader/redisreader) | [Redis Writer](writer/rediswriter) | Common Redis types and batch writes |
| Cassandra | [Cassandra Reader](reader/cassandrareader) | [Cassandra Writer](writer/cassandrawriter) | Distributed wide-column store |
| HBase 2.0+ | [HBase 2.0.x Reader](reader/hbase20xreader) | — | Native HBase API reads |
| HBase 2.0+ SQL (Phoenix) | [HBase 2.0.x SQL Reader](reader/hbase20xsqlreader) | [HBase 2.0.x SQL Writer](writer/hbase20xsqlwriter) | Read/write via Phoenix client |

## Time-series, Streaming & Testing

| Data Source | Reader Plugin | Writer Plugin | Notes |
| --- | --- | --- | --- |
| Apache Kafka | [Kafka Reader](reader/kafkareader) | [Kafka Writer](writer/kafkawriter) | Bounded batch sync by offset or time |
| TDengine | [TDengine Reader](reader/tdenginereader) | [TDengine Writer](writer/tdenginewriter) | IoT time-series database |
| InfluxDB 2 | [InfluxDB 2 Reader](reader/influxdb2reader) | [InfluxDB 2 Writer](writer/influxdb2writer) | Flux queries and Line Protocol writes |
| Apache IoTDB | [IoTDB Reader](reader/iotdbreader) | [IoTDB Writer](writer/iotdbwriter) | Industrial IoT time-series database |
| Stream (In-memory / Stdout) | [Stream Reader](reader/streamreader) | [Stream Writer](writer/streamwriter) | Synthetic data generation, benchmarks, and debugging |
