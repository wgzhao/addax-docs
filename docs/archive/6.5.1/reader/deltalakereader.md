# Delta Lake Reader

Delta Lake Reader 插件基于 [Delta Kernel Java](https://docs.delta.io/delta-kernel-java/) 直接读取 [Delta Lake](https://delta.io/) 表，无需依赖 Spark、HiveServer2 或外部 Catalog。当前版本支持按表路径直连（`file://`、`hdfs://`、`s3a://`），支持列裁剪、多通道并行切分、按版本号或时间戳的 Time Travel、跨 Schema 演进读取以及 Deletion Vectors（删除向量）透明过滤。

## 示例

下面的配置从本地路径 `file:///tmp/delta/users` 读取 Delta 表并打印到终端：

<<<@/public/assets/jobs/deltalakereader.json

将上述配置文件保存为 `job/deltalake2stream.json`

### 执行采集命令

执行以下命令进行数据采集

```bash
bin/addax.sh job/deltalake2stream.json
```

## 参数说明

| 配置项                 | 是否必须 | 数据类型       | 默认值 | 描述                                                                                                    |
| :--------------------- | :------: | -------------- | ------ | ------------------------------------------------------------------------------------------------------- |
| path                   |    是    | string         | 无     | Delta 表路径，例如 `file:///tmp/delta/users`、`hdfs://namenode/delta/users`、`s3a://bucket/users`       |
| column                 |    否    | `list<string>` | 全部列 | 需要读取的顶层列名列表；`["*"]` 或不配置表示读取全部列，按配置顺序输出                                  |
| version                |    否    | long           | 无     | 按版本号执行 Time Travel 读取（从 `0` 开始），与 `timestamp` 互斥                                       |
| timestamp              |    否    | string / long  | 无     | 按时间戳执行 Time Travel 读取，与 `version` 互斥，详见下文「Time Travel」                               |
| hdfsSitePath           |    否    | string         | 无     | 外部 `hdfs-site.xml` 配置文件路径，先于 `hadoopConfig` 加载到 Hadoop `Configuration`（适用于 HDFS HA 等） |
| hadoopConfig           |    否    | json           | `{}`   | 透传给 Hadoop `Configuration` 的参数（可覆盖 `hdfsSitePath`），例如 HDFS HA、S3A、Kerberos 相关配置     |
| kerberosKeytabFilePath |    否    | string         | 无     | Kerberos keytab 文件路径，启用 Kerberos 认证时必填                                                      |
| kerberosPrincipal      |    否    | string         | 无     | Kerberos principal，例如 `addax/node1@EXAMPLE.COM`，启用 Kerberos 认证时必填                            |

### 存储与认证配置

当前仅支持按表目录路径直连（暂不接入 Hive Metastore 或 Unity Catalog）。插件内置了轻量级的 `hadoop-aws` 依赖，无需额外放包即可直接访问 AWS S3、MinIO 等 `s3a://` 兼容对象存储。`hdfsSitePath` 指定的配置文件会先被加载，`hadoopConfig` 中的键值会原样写入并覆盖 Hadoop `Configuration`：

```json
"hadoopConfig": {
  "fs.s3a.endpoint": "http://minio:9000",
  "fs.s3a.access.key": "<access-key>",
  "fs.s3a.secret.key": "<secret-key>",
  "fs.s3a.path.style.access": "true",
  "fs.s3a.connection.ssl.enabled": "false"
}
```

当 `hadoopConfig`（或 `hdfs-site.xml`）中设置了 `"hadoop.security.authentication": "kerberos"` 时，插件会使用 `kerberosPrincipal` 和 `kerberosKeytabFilePath` 登录 Kerberos，缺少任一配置时会在初始化阶段报错。

### 列裁剪与 Schema 演进

- `column` 支持 `["*"]`、省略不填或显式列出顶层列名；显式列名的输出顺序与配置顺序一致。
- 列名校验基于目标快照的 Schema：读取最新版本时使用当前表 Schema；通过 `version` 或 `timestamp` 读取历史版本时使用该历史版本的 Schema。
- 读取经 Schema 演进新增列的表时，历史 Parquet 文件中不存在的新增列会自动补 `null`。
- 不支持嵌套列路径（例如 `s.a`）；`ARRAY`、`MAP`、`STRUCT` 整列读取时会序列化为 JSON 字符串。

### Time Travel

不配置 `version` 和 `timestamp` 时，插件在 `Job.init()` 阶段锁定表当时的最新版本，确保多通道并行读取同一份一致快照。

- **按版本号读取**：

```json
{
  "path": "file:///tmp/delta/users",
  "version": 0
}
```

- **按时间戳读取**：支持毫秒时间戳（`long` 或纯数字字符串）、ISO-8601 时间（如 `2025-01-01T12:00:00Z` 或带偏移量），以及 `yyyy-MM-dd HH:mm:ss`（可选 1–9 位小数秒，如 `2025-01-01 12:00:00.123456`）和 `yyyy-MM-dd`（不带时区时统一按 UTC 解析）：

```json
{
  "path": "file:///tmp/delta/users",
  "timestamp": "2025-01-01 12:00:00"
}
```

`version` 与 `timestamp` 不能同时配置。

### 删除向量、空表与并发

- **Deletion Vectors（删除向量）**：通过 Delta Kernel 的 `Scan.transformPhysicalData` 自动解析行级选择向量（`selectionVector`），对已逻辑删除的行透明过滤，无需额外配置。
- **空表**：存在 Delta 事务日志但没有活跃数据文件的表会正常结束并输出 0 行。
- **并行读取**：`Job.split()` 会将目标快照中的活跃 Parquet 数据文件按轮询方式分配到最多 `speed.channel` 个 Task 并行读取。

## 类型转换

| Delta Lake 数据类型       | Addax 内部类型 | 说明                                                         |
| ------------------------- | -------------- | ------------------------------------------------------------ |
| BOOLEAN                   | Boolean        |                                                              |
| BYTE / SHORT / INT / LONG | Long           |                                                              |
| FLOAT / DOUBLE            | Double         |                                                              |
| DECIMAL                   | Double         | 以 `BigDecimal` 读入，保留声明的小数位                       |
| DATE                      | Date           |                                                              |
| TIMESTAMP                 | Timestamp      | 保留微秒精度（UTC 时间戳）                                   |
| TIMESTAMP_NTZ             | Timestamp      | 保留微秒精度与墙钟时间，不随运行环境时区偏移                 |
| STRING                    | String         |                                                              |
| BINARY                    | Bytes          |                                                              |
| ARRAY / MAP / STRUCT      | String         | 序列化为 JSON 字符串（保留 `null` 字段）                     |
