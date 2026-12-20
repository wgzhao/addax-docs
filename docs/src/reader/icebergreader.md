# Iceberg Reader

Iceberg Reader 插件用于直接读取 [Apache Iceberg](https://iceberg.apache.org/) 表，无需经过 HiveServer2。支持 `hadoop` 与 `hive` Catalog、列裁剪、跨 schema 演进的快照读取、仅追加的增量读取，以及快照读取时的 V2 delete files。

## 示例

下面的配置读取 Hadoop Catalog 下的 `test.test1` 表并打印到终端：

<<<@/public/assets/jobs/icebergreader.json

将上述配置文件保存为 `job/iceberg2stream.json`

### 执行采集命令

执行以下命令进行数据采集

```bash
bin/addax.sh job/iceberg2stream.json
```

## 参数说明

| 配置项                 | 是否必须 | 数据类型       | 默认值   | 描述                                                                                        |
| :--------------------- | :------: | -------------- | -------- | ------------------------------------------------------------------------------------------- |
| tableName              |    是    | string         | 无       | 要读取的 Iceberg 表名，可用点号分隔命名空间，例如 `test.test1`                              |
| catalogType            |    是    | string         | 无       | Catalog 类型，目前支持 `hadoop` 和 `hive`                                                   |
| warehouse              |    是    | string         | 无       | Warehouse 地址，例如 `file:///tmp/iceberg`、`hdfs:///warehouse` 或 `s3a://bucket/warehouse` |
| uri                    |    否    | string         | 无       | Hive Metastore 地址，`catalogType` 为 `hive` 时必填，例如 `thrift://metastore:9083`         |
| column                 |    否    | `list<string>` | 全部列   | 需要读取的顶层列名列表；`["*"]` 或不配置表示读取全部列，详见下文「列裁剪」                  |
| snapshotId             |    否    | long           | 无       | 读取指定快照，使用该快照的历史 schema 并应用 V2 delete files，详见下文「快照读取」          |
| startSnapshotId        |    否    | long           | 无       | 增量读取起始快照（不包含该快照），与 `snapshotId` 互斥                                      |
| endSnapshotId          |    否    | long           | 当前快照 | 增量读取结束快照（包含该快照），配置时必须同时配置 `startSnapshotId`                        |
| hadoopConfig           |    否    | json           | `{}`     | 传给 Hadoop 与 Catalog 的高级配置，例如 HA、Kerberos、S3A 相关参数                          |
| kerberosKeytabFilePath |    否    | string         | 无       | Kerberos keytab 文件路径，启用 Kerberos 认证时必填                                          |
| kerberosPrincipal      |    否    | string         | 无       | Kerberos principal，例如 `addax/node1@EXAMPLE.COM`，启用 Kerberos 认证时必填                |

### Catalog 配置

`catalogType` 为 `hadoop` 时，插件使用 `warehouse` 作为 HadoopCatalog 的仓库路径；为 `hive` 时使用 `uri` 连接 Hive Metastore，并以 `warehouse` 作为表仓库位置：

```json
{
  "catalogType": "hive",
  "warehouse": "hdfs://namenode/warehouse",
  "uri": "thrift://metastore:9083",
  "tableName": "test.test1"
}
```

`hadoopConfig` 中的键值会原样写入 Hadoop `Configuration`，常用于 HDFS HA、S3A 等高级参数。插件内置了 `hadoop-aws` 和 AWS SDK v1 模块，warehouse 使用 `s3a://` 时按需配置：

```json
"hadoopConfig": {
  "fs.s3a.endpoint": "http://minio:9000",
  "fs.s3a.access.key": "<access-key>",
  "fs.s3a.secret.key": "<secret-key>",
  "fs.s3a.path.style.access": "true",
  "fs.s3a.connection.ssl.enabled": "false"
}
```

如果 `hadoopConfig` 中设置了 `"hadoop.security.authentication": "kerberos"`，插件会使用 `kerberosPrincipal` 和 `kerberosKeytabFilePath` 登录 Kerberos，配置缺失时会在启动阶段报错。

### 列裁剪与顺序

- `column` 支持 `["*"]`、省略不填或显式列出顶层列名；显式列名的输出顺序与配置顺序一致。
- 列名校验基于目标 schema：默认读取使用当前表 schema；显式指定 `snapshotId` 或 `endSnapshotId` 时使用对应快照的 schema。
- 不支持嵌套列路径（例如 `s.a`），配置后会在作业初始化阶段直接报错；嵌套的 `list` / `map` 整列读取时会转为 JSON 字符串。
- 当前默认读取会按当前表 schema 投影，因此仅修改 schema（例如 `ALTER TABLE ADD COLUMN`）后即使还没有新数据快照，新增列也能立即读出为 `null`。

### 快照读取

不配置 `snapshotId` 或 `startSnapshotId` 时，插件会在作业初始化时固定当前快照，保证任务执行期间数据一致。

配置 `snapshotId` 可以读取历史快照：

```json
{
  "snapshotId": "1234567890123456789"
}
```

快照读取使用快照自身的历史 schema（因此可以看到 schema 演进前的列布局），并会应用该快照中的 V2 position/equality delete files。如果表结构已经新增了列，而读取的是旧快照，输出列仍按旧快照的 schema 排列。

### 增量读取

通过 `startSnapshotId` 和可选的 `endSnapshotId` 进行仅追加（append-only）的增量读取：

```json
{
  "startSnapshotId": "1111111111111111111",
  "endSnapshotId": "2222222222222222222"
}
```

- `startSnapshotId` 为起始快照，**不包含**该快照本身；`endSnapshotId` 为结束快照，**包含**该快照。
- 未配置 `endSnapshotId` 时，作业初始化阶段会固定当时的当前快照作为结束快照。
- 该模式通过 Iceberg 的 `appendsBetween` / `appendsAfter` 扫描，只收集范围内新增的数据文件，**不会应用 V2 delete files**。如果某行在区间内先追加后删除，增量读取仍可能输出该行；需要最新快照视图（含删除结果）时请使用普通读取或 `snapshotId`。
- `snapshotId` 不能与 `startSnapshotId` / `endSnapshotId` 同时配置。

### 空表与并发

- 空表（没有任何快照）会正常结束并输出 0 行，不会报错。
- 由于 `IcebergGenerics` 按整个配置好的 TableScan 扫描，当前 `Job.split` 始终只生成一个任务；即使配置了更大的 `speed.channel`，日志会提示但仍以单任务执行，以避免多通道重复读取。

## 类型转换

| Iceberg 数据类型           | Addax 内部类型 | 说明                                       |
| -------------------------- | -------------- | ------------------------------------------ |
| BOOLEAN                    | Boolean        |                                            |
| INTEGER / LONG             | Long           |                                            |
| FLOAT / DOUBLE             | Double         |                                            |
| DECIMAL                    | Double         | 以 BigDecimal 文本读入，保留声明的小数位   |
| DATE                       | Date           |                                            |
| TIME                       | Date           | 保留纳秒部分（供支持该精度的写入插件使用） |
| TIMESTAMP / TIMESTAMP_NANO | Timestamp      | 保留微秒/纳秒精度                          |
| STRING / UUID              | String         |                                            |
| FIXED / BINARY             | Bytes          |                                            |
| LIST / MAP                 | String         | 转换为 JSON 文本                           |
| STRUCT                     | String         | 按 Iceberg 记录的文本表示读取              |
| 其它未列出的类型           | String         | 按键值对象的文本表示读取                   |
