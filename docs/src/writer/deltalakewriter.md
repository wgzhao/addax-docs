# Delta Lake Writer

Delta Lake Writer 插件基于 [Delta Kernel Java](https://docs.delta.io/delta-kernel-java/) 将数据直接写入 [Delta Lake](https://delta.io/) 表目录，无需 Spark 或外部 Catalog。支持自动建表、追加（`append`）与覆盖（`overwrite` / `truncate`）模式、分区表写入、顶层可空列 Schema 演化（`mergeSchema`），以及多通道并行写 Parquet 文件并在 `Job.post()` 统一提交单个原子事务。

## 示例

下面的配置从 CSV 文件读取数据并写入本地 Delta 分区表 `file:///tmp/delta/users`：

<<<@/public/assets/jobs/deltalakewriter.json

将上述配置文件保存为 `job/txt2deltalake.json`

### 执行采集命令

执行以下命令进行数据采集

```bash
bin/addax.sh job/txt2deltalake.json
```

## 参数说明

| 配置项                 | 是否必须 | 数据类型       | 默认值     | 描述                                                                                                    |
| :--------------------- | :------: | -------------- | ---------- | ------------------------------------------------------------------------------------------------------- |
| path                   |    是    | string         | 无         | 目标 Delta 表路径，例如 `file:///tmp/delta/users`、`hdfs://namenode/delta/users`、`s3a://bucket/users`  |
| column                 | 条件必填 | `list<object>` | 已有表结构 | 列定义列表，每项包含 `name` 和 `type`；目标表不存在时**必填**，详见下文「列定义与类型」                 |
| writeMode              |    否    | string         | `append`   | 写入模式：`append`（追加）、`overwrite` 或 `truncate`（覆盖表内现有全部数据）                           |
| partitionColumn        |    否    | `list<string>` | `[]`       | 分区列名列表；新建表时列名必须包含在 `column` 中；已有表如显式配置必须与原分区列一致，省略则沿用原分区  |
| mergeSchema            |    否    | boolean        | `false`    | 是否允许向已有 Delta 表追加新的顶层可空列，详见下文「Schema 演化」                                      |
| batchSize              |    否    | int            | `4096`     | 单个分区缓冲达到该行数后刷写为一个 Parquet 批次                                                         |
| hdfsSitePath           |    否    | string         | 无         | 外部 `hdfs-site.xml` 配置文件路径，先于 `hadoopConfig` 加载到 Hadoop `Configuration`（适用于 HDFS HA 等） |
| hadoopConfig           |    否    | json           | `{}`       | 透传给 Hadoop `Configuration` 的参数（可覆盖 `hdfsSitePath`），例如 HDFS HA、S3A、Kerberos 相关配置     |
| kerberosKeytabFilePath |    否    | string         | 无         | Kerberos keytab 文件路径，启用 Kerberos 认证时必填                                                      |
| kerberosPrincipal      |    否    | string         | 无         | Kerberos principal，例如 `addax/node1@EXAMPLE.COM`，启用 Kerberos 认证时必填                            |

### 写入模式与原子提交

- `append`（默认）：在当前表快照基础上追加新 Parquet 数据文件并提交新版本。
- `overwrite` / `truncate`：在提交新数据文件的同时，为当前快照中所有原有活跃数据文件生成 `remove` Action，实现整表原子覆盖（旧版本仍可通过 Time Travel 读取）。
- 多通道并发写入（`speed.channel > 1`）时，各 Task 并行写 Parquet 文件，所有 `add` / `remove` Action 在 `Job.post()` 中汇总为一次 Delta 事务原子提交，不会出现部分可见的脏数据。

### Schema 演化（`mergeSchema`）

当目标 Delta 表已存在且配置了 `column` 时：

- 默认 `mergeSchema: false`：若 `column` 中出现目标表不存在的列，作业会在准备阶段直接报错；已有列的数据类型必须与表 Schema 一致。
- 开启 `mergeSchema: true`：自动将 `column` 中新增的顶层列作为可空列（nullable）合并进表 Schema。
- 若目标表尚未开启 Column Mapping，插件会先自动提交一次仅含元数据的升级事务启用 `delta.columnMapping.mode=name`，再提交包含新 Schema 与数据的写入事务。

### 校验规则与限制

- **列数严格匹配**：每条输入记录的列数必须与目标写入 Schema 列数一致；列数不匹配的记录不会静默截断或补 `null`，而是交由 Addax 脏数据机制（`TaskPluginCollector`）处理。
- **分区列校验**：向已存在的 Delta 表写入时，若显式配置了 `partitionColumn`，必须与目标表原有分区列定义完全一致，否则在准备阶段直接报错。
- **仅支持标量类型**：写入暂不支持复杂嵌套类型（`ARRAY`、`MAP`、`STRUCT`），若目标表或配置中包含复杂类型会在准备阶段拒绝执行。

### 列定义与类型映射

`column` 数组中每一项需提供 `name` 和 `type`（类型名不区分大小写）：

| 配置 `type`（支持别名）       | Delta Lake 数据类型 | 说明                                                                   |
| ----------------------------- | ------------------- | ---------------------------------------------------------------------- |
| `boolean` / `bool`            | BOOLEAN             |                                                                        |
| `byte` / `tinyint`            | BYTE                |                                                                        |
| `short` / `smallint`          | SHORT               |                                                                        |
| `int` / `integer`             | INTEGER             |                                                                        |
| `long` / `bigint`             | LONG                |                                                                        |
| `float`                       | FLOAT               |                                                                        |
| `double`                      | DOUBLE              |                                                                        |
| `decimal` / `decimal(p, s)`   | DECIMAL(p, s)       | 省略精度时默认为 `decimal(38, 18)`                                     |
| `string` / `varchar` / `char` | STRING              |                                                                        |
| `binary` / `bytes`            | BINARY              |                                                                        |
| `date`                        | DATE                |                                                                        |
| `timestamp`                   | TIMESTAMP           | 保留微秒精度；无时区字符串按 UTC 解析（支持 1–9 位小数秒）             |
| `timestamp_ntz`               | TIMESTAMP_NTZ       | 无时区时间戳，保留微秒精度；从 `DateColumn` 写入时保留本地墙钟时间不偏移 |

### 存储与认证配置

当前仅支持按表目录路径直连（暂不接入 Hive Metastore 或 Unity Catalog）。插件内置了轻量级的 `hadoop-aws` 依赖，无需额外放包即可直接写入 AWS S3、MinIO 等 `s3a://` 兼容对象存储。使用 `s3a://`、HDFS HA 或启用 Kerberos 时，可通过 `hdfsSitePath`、`hadoopConfig`、`kerberosPrincipal` 和 `kerberosKeytabFilePath` 配置，方式与 [Delta Lake Reader](../reader/deltalakereader) 一致。
