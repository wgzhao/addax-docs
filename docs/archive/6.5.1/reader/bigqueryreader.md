# BigQuery Reader

BigQuery Reader 插件通过 Google BigQuery REST Query API 读取 Google BigQuery 表或查询结果，支持 `table` / `column` / `where` 表查询模式以及自定义 `querySql` 多语句并行模式，兼容 Service Account JSON、Application Default Credentials（ADC）以及自定义 `endpoint`（可用于本地模拟器测试）。

## 示例

下面的配置从 BigQuery 表 `my-gcp-project.my_dataset.users` 中筛选 `active = TRUE` 的记录并打印到终端：

<<<@/public/assets/jobs/bigqueryreader.json

将上述配置文件保存为 `job/bigquery2stream.json`

### 执行采集命令

执行以下命令进行数据采集

```bash
bin/addax.sh job/bigquery2stream.json
```

## 参数说明

| 配置项             | 是否必须 | 数据类型                | 默认值  | 描述                                                                                                           |
| :----------------- | :------: | ----------------------- | ------- | -------------------------------------------------------------------------------------------------------------- |
| projectId          |    是    | string                  | 无      | GCP 项目 ID，也是 Query Job 归属与计费的项目                                                                   |
| dataset            | 条件必填 | string                  | 无      | 默认数据集名称；未配置 `querySql` 时**必填**；配置 `querySql` 时可选（作为 SQL 的默认数据集）                  |
| table              | 条件必填 | string                  | 无      | 目标表名；未配置 `querySql` 时**必填**                                                                         |
| column             |    否    | `list<string>`          | `["*"]` | 需要读取的列名列表（仅表模式生效）；`["*"]` 或省略表示读取全部列，支持简单列名或表达式                         |
| where              |    否    | string                  | 无      | 过滤条件（无需包含 `WHERE` 关键字），仅表模式生效                                                              |
| querySql           |    否    | string / `list<string>` | 无      | 自定义 SQL 查询语句（单条字符串或字符串数组）；配置后会忽略 `table`、`column` 和 `where`，每条语句对应一个 Task |
| location           |    否    | string                  | 无      | BigQuery 区域位置，例如 `US`、`EU`、`asia-east1`，建议与目标数据集所在位置一致                                |
| credentialsFile    |    否    | string                  | 无      | GCP Service Account JSON 密钥文件路径，与 `credentialsJson` 互斥                                               |
| credentialsJson    |    否    | string                  | 无      | 内联的 GCP Service Account JSON 密钥字符串，与 `credentialsFile` 互斥                                          |
| endpoint           |    否    | string                  | 无      | 自定义 BigQuery API 端点（如本地模拟器 `127.0.0.1:9050`）；省略协议前缀时默认使用 `http`                       |
| pageSize           |    否    | long                    | `10000` | 分页拉取查询结果时每页行数，必须为正整数                                                                       |
| useLegacySql       |    否    | boolean                 | `false` | 是否使用 Legacy SQL 语法，默认使用 Standard SQL                                                                |
| maximumBytesBilled |    否    | long                    | 无      | 单次查询允许计费的最大字节数上限，用于防止大查询产生意外费用                                                   |

### 认证与自定义 Endpoint

插件按以下优先级解析认证凭据：

1. `credentialsFile`：读取本地 Service Account JSON 文件。
2. `credentialsJson`：解析配置中内联的 Service Account JSON 内容。
3. 未指定上述两项但配置了 `endpoint`：自动使用 `NoCredentials`（适用于 `goccy/bigquery-emulator` 等本地模拟器）。
4. 均未指定：回退到 Google Application Default Credentials（ADC，例如 `GOOGLE_APPLICATION_CREDENTIALS` 环境变量或 GCE / GKE 元数据服务）。

`credentialsFile` 与 `credentialsJson` 不能同时配置。

### 查询模式与并发

- **表查询模式**：配置 `dataset` 和 `table`（可选 `column` 和 `where`），插件自动拼接 Standard SQL：`SELECT ... FROM \`projectId.dataset.table\` [WHERE ...]`，单任务执行。
- **自定义 SQL 模式**：配置 `querySql`（支持单条 SQL 或 SQL 数组）。当传入包含多条分片 SQL 的数组时，`Job.split()` 会为每条 SQL 生成独立的 Task 并行读取：

```json
"querySql": [
  "SELECT id, name FROM `my-gcp-project.my_dataset.users` WHERE id < 100000",
  "SELECT id, name FROM `my-gcp-project.my_dataset.users` WHERE id >= 100000"
]
```

### 时区与精度

`DATE`、`TIME`、`DATETIME` 字段默认遵循 Addax 全局 `common.column.timeZone`（也可在插件配置中覆盖 `common.column.timeZone`），`TIME`、`DATETIME` 与 `TIMESTAMP` 均保留微秒精度。

## 类型转换

| BigQuery 数据类型         | Addax 内部类型 | 说明                                                       |
| ------------------------- | -------------- | ---------------------------------------------------------- |
| BOOL / BOOLEAN            | Boolean        |                                                            |
| INT64 / INTEGER           | Long           |                                                            |
| FLOAT64 / FLOAT           | Double         |                                                            |
| NUMERIC / BIGNUMERIC      | Double         | 以 `BigDecimal` 读入                                       |
| BYTES                     | Bytes          |                                                            |
| DATE                      | Date           | 按 Addax 列时区解析为本地日期                              |
| TIME                      | Date           | 按 Addax 列时区解析，保留纳秒/微秒精度                     |
| DATETIME                  | Date           | 按 Addax 列时区解析，保留微秒精度                          |
| TIMESTAMP                 | Timestamp      | 按 UTC Instant 保留微秒精度                                |
| STRING / JSON / GEOGRAPHY | String         |                                                            |
| ARRAY / STRUCT (RECORD)   | String         | 序列化为 JSON 字符串（`ARRAY` 转为数组，`STRUCT` 转为对象） |
