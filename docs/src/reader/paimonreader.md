# Paimon Reader

Paimon Reader 插件用于直接读取 [Apache Paimon](https://paimon.apache.org/) 表。配置方式与 [Paimon Writer](../writer/paimonwriter) 保持一致，支持多通道并行分片读取、按配置顺序的列裁剪、快照时间旅行（`snapshotId`）、标签读取（`tagName`）、快照区间增量读取（`startSnapshotId` / `endSnapshotId`）以及自定义动态扫描参数（`scanOptions`）。

## 示例

下面的配置从本地文件系统 Catalog 读取 `test.test1` 表并打印到终端：

<<<@/public/assets/jobs/paimonreader.json

将上述配置文件保存为 `job/paimon2stream.json`

### 执行采集命令

执行以下命令进行数据采集

```bash
bin/addax.sh job/paimon2stream.json
```

## 参数说明

| 配置项              | 是否必须 | 数据类型       | 默认值   | 描述                                                                                          |
| :------------------ | :------: | -------------- | -------- | --------------------------------------------------------------------------------------------- |
| dbName              |    是    | string         | 无       | Paimon 数据库名称                                                                             |
| tableName           |    是    | string         | 无       | 要读取的 Paimon 表名                                                                          |
| paimonConfig        |    是    | json           | 无       | Paimon Catalog 配置，至少包含 `warehouse`，支持 `metastore`、Hadoop 与 Kerberos 相关参数      |
| column              |    否    | `list<string>` | 全部列   | 需要读取的列名列表；`["*"]` 或不配置表示读取全部列，详见下文「列裁剪与顺序」                  |
| snapshotId          |    否    | long           | 无       | 读取指定快照，与 `tagName`、`startSnapshotId`/`endSnapshotId` 互斥                            |
| tagName             |    否    | string         | 无       | 读取指定 Tag，与 `snapshotId`、`startSnapshotId`/`endSnapshotId` 互斥                         |
| startSnapshotId     |    否    | long           | 无       | 增量读取起始快照（不包含该快照），与 `snapshotId`、`tagName` 互斥                             |
| endSnapshotId       |    否    | long           | 最新快照 | 增量读取结束快照（包含该快照），配置时必须同时配置 `startSnapshotId`                          |
| incrementalScanMode |    否    | string         | `delta`  | 增量扫描模式，批式读取仅支持 `delta`，仅在配置 `startSnapshotId` 时生效                       |
| scanOptions         |    否    | json           | `{}`     | 透传给 Paimon 表的动态读取选项（通过 `table.copy` 生效），例如 `scan.timestamp-millis`        |

### Catalog 与认证配置

`paimonConfig` 中的键值对会直接构造 Paimon `Options`。当 `warehouse` 使用非 `file:` 协议（如 `hdfs://`、`s3a://`、`oss://`）、`metastore` 为 `hive` 或启用了 Kerberos 时，插件会自动将这些参数同步到 Hadoop `Configuration`。

连接 HDFS + Kerberos 环境的示例：

```json
"paimonConfig": {
  "warehouse": "hdfs:///warehouse/paimon",
  "metastore": "filesystem",
  "fs.defaultFS": "hdfs://namenode:8020",
  "hadoop.security.authentication": "kerberos",
  "kerberosPrincipal": "addax/node1@EXAMPLE.COM",
  "kerberosKeytabFilePath": "/etc/security/keytabs/addax.keytab"
}
```

如果 `hadoop.security.authentication` 设置为 `kerberos`，但缺少 `kerberosPrincipal` 或 `kerberosKeytabFilePath`，作业会在初始化阶段直接报错。

### 列裁剪与顺序

- `column` 支持 `["*"]`、省略不填或显式列出列名；显式列名的输出顺序与配置顺序完全一致。
- 列名优先按精确大小写匹配表结构，未命中时回退到大小写不敏感匹配；列名不存在时会在作业初始化阶段报错。
- 复杂类型（`ARRAY`、`MAP`、`MULTISET`、`ROW`）整列读取后会序列化为 JSON 字符串输出，保留 `null` 字段/键值；非字符串类型的 Map Key 会按 JSON 规范转为字符串键。

### 快照与标签读取

不配置任何时间旅行或增量参数时，插件读取表的最新状态（主键表会自动合并各层数据并应用删除）。

按快照 ID 读取历史数据：

```json
{
  "snapshotId": "1"
}
```

按 Tag 名称读取数据：

```json
{
  "tagName": "tag-2026-12-01"
}
```

### 增量读取

通过 `startSnapshotId` 和可选的 `endSnapshotId` 读取两个快照之间的增量变更：

```json
{
  "startSnapshotId": "1",
  "endSnapshotId": "5",
  "incrementalScanMode": "delta"
}
```

- `startSnapshotId` 为起始快照，**不包含**该快照本身；`endSnapshotId` 为结束快照，**包含**该快照。
- 未配置 `endSnapshotId` 时，作业初始化阶段自动固定当时的最新快照：若 `startSnapshotId == 最新快照`，正常结束并输出 0 行；若 `startSnapshotId` 或 `endSnapshotId` 大于最新快照（或表尚无快照），将直接报配置错误。
- 由于 Addax 批式记录不包含回撤语义，增量读取固定采用 Paimon 的 `delta` 模式（只读取区间内新增的数据文件，不会合并同一主键的多次更新，也不反映删除记录）；若通过 `scanOptions` 触发了回撤记录（`UPDATE_BEFORE` / `DELETE`），插件会自动跳过并记录告警日志。需要包含合并与删除结果的最新状态时，请使用普通全量读取或 `snapshotId`。
- `snapshotId`、`tagName`、`startSnapshotId`/`endSnapshotId` 三者互斥，不能同时配置。

### 空表与并行分片

- 空表（0 个分片）或空增量区间会正常结束并输出 0 行，不会报错。
- `Job.split` 阶段会统一规划一次快照分片（`ReadBuilder.newScan().plan().splits()`），并按轮询将互不重叠的 `Split` 分配给最多 `min(speed.channel, splits.size())` 个任务并行读取。这样既能发挥多通道并发能力，又保证所有任务看到的是同一份快照。

## 类型转换

| Paimon 数据类型                                        | Addax 内部类型 | 说明                                       |
| ------------------------------------------------------ | -------------- | ------------------------------------------ |
| BOOLEAN                                                | Boolean        |                                            |
| TINYINT / SMALLINT / INT / BIGINT                      | Long           |                                            |
| FLOAT / DOUBLE                                         | Double         |                                            |
| DECIMAL                                                | Double         | 以 BigDecimal 文本读入，保留声明的小数位   |
| CHAR / VARCHAR / STRING                                | String         |                                            |
| BINARY / VARBINARY                                     | Bytes          |                                            |
| DATE                                                   | Date           |                                            |
| TIME                                                   | Date           | 保留纳秒部分（供支持该精度的写入插件使用） |
| TIMESTAMP / TIMESTAMP_LTZ                              | Timestamp      | 保留微秒/纳秒精度                          |
| ARRAY / MAP / MULTISET / ROW                           | String         | 转换为 JSON 文本                           |
| 其它未列出的类型                                       | String         | 按文本表示读取                             |
