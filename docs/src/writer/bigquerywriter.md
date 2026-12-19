# BigQuery Writer

BigQuery Writer 插件通过 BigQuery 的 `TableDataWriteChannel` 以分批 NDJSON（Newline-Delimited JSON）Load Job 方式将数据写入 Google BigQuery 已有表。支持 `append`、`truncate`、`empty` 三种写入模式、前后置 SQL（`preSql` / `postSql`）、行数与字节数双阈值批量提交、以及客户端与服务端脏数据采集。

## 示例

下面的配置从 CSV 文件读取数据并追加写入 BigQuery 表 `my-gcp-project.my_dataset.users`：

<<<@/public/assets/jobs/bigquerywriter.json

将上述配置文件保存为 `job/txt2bigquery.json`

### 执行采集命令

执行以下命令进行数据采集

```bash
bin/addax.sh job/txt2bigquery.json
```

## 参数说明

| 配置项              | 是否必须 | 数据类型       | 默认值     | 描述                                                                                                                               |
| :------------------ | :------: | -------------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| projectId           |    是    | string         | 无         | GCP 项目 ID                                                                                                                        |
| dataset             |    是    | string         | 无         | 目标数据集名称                                                                                                                     |
| table               |    是    | string         | 无         | 目标表名（表需已存在且包含 Schema 定义）                                                                                           |
| column              |    是    | `list<string>` | 无         | 目标写入列名列表；`["*"]` 表示按目标表 Schema 的全部列顺序写入，显式列名按大小写不敏感匹配表字段                                   |
| location            |    否    | string         | 无         | BigQuery 区域位置，例如 `US`、`EU`、`asia-east1`                                                                                   |
| credentialsFile     |    否    | string         | 无         | GCP Service Account JSON 密钥文件路径，与 `credentialsJson` 互斥                                                                   |
| credentialsJson     |    否    | string         | 无         | 内联的 GCP Service Account JSON 密钥字符串，与 `credentialsFile` 互斥                                                              |
| endpoint            |    否    | string         | 无         | 自定义 BigQuery API 端点（如本地模拟器 `127.0.0.1:9050`）；省略协议前缀时默认使用 `http`                                           |
| writeMode           |    否    | string         | `append`   | 写入模式，支持 `append`（别名 `write_append`）、`truncate`（别名 `overwrite` / `write_truncate`）、`empty`（别名 `write_empty`）   |
| preSql              |    否    | `list<string>` | `[]`       | 写入前在 `Job.prepare()` 阶段依次执行的 Standard SQL 语句列表（执行于 `truncate` / `empty` 检查之前）                              |
| postSql             |    否    | `list<string>` | `[]`       | 所有写入任务完成后在 `Job.post()` 阶段依次执行的 Standard SQL 语句列表                                                             |
| batchSize           |    否    | int            | `10000`    | 单个 Load Job 批次的最大行数，达到行数或字节数任一阈值即触发刷写，必须为正整数                                                     |
| batchByteSize       |    否    | long           | `33554432` | 单个 Load Job 批次的最大字节数（默认 32 MiB），必须为正整数                                                                        |
| maxBadRecords       |    否    | int            | `0`        | BigQuery Load Job 允许跳过的最大坏行数量；大于 `0` 时服务端跳过的行也会上报到 Addax 脏数据统计                                     |
| ignoreUnknownValues |    否    | boolean        | `false`    | 是否允许 BigQuery Load Job 忽略目标表 Schema 中未定义的额外字段                                                                    |

### 写入模式与前后置 SQL

- `append` / `write_append`（默认）：直接以 `WRITE_APPEND` 分批追加写入。
- `truncate` / `overwrite` / `write_truncate`：在 `Job.prepare()` 阶段先执行一次 `TRUNCATE TABLE \`projectId.dataset.table\``，随后各并发通道再分批追加写入，避免多通道互相覆盖。
- `empty` / `write_empty`：在 `Job.prepare()` 阶段先执行 `SELECT 1 FROM \`projectId.dataset.table\` LIMIT 1` 检查目标表是否为空；若表中已有数据则立即报错中止（即便上游输入为 0 行也会生效），避免多通道并发写入时产生竞态。
- `preSql` 在 `Job.prepare()` 中最先执行（位于 `truncate` / `empty` 逻辑之前），`postSql` 在所有通道完成写入后的 `Job.post()` 中执行，两者均以目标 `dataset` 作为默认数据集执行 Standard SQL。

### 认证与自定义 Endpoint

认证方式与 [BigQuery Reader](../reader/bigqueryreader) 一致：优先使用 `credentialsFile` 或 `credentialsJson`（二者互斥）；若配置了 `endpoint` 且未提供凭据则自动使用 `NoCredentials`；否则回退到 Google Application Default Credentials（ADC）。当配置了自定义 `endpoint` 时，插件还会自动将本地模拟器返回的通配符上传地址（如 `0.0.0.0`）重写为配置的主机与端口。

### 校验与脏数据处理

- **目标表必须已存在**：插件在任务初始化阶段通过 BigQuery API 获取目标表 Schema，不会自动建表；配置的 `column` 必须全部存在于目标表中。
- **列数严格匹配**：每条输入记录的列数必须与配置的 `column` 数量一致，不一致时会直接抛出配置错误。
- **脏数据采集**：单行字段类型转换或序列化异常会交由 Addax `TaskPluginCollector` 记录为脏数据并跳过该行；当 `maxBadRecords > 0` 时，BigQuery Load Job 完成后返回的 `status.errors` 同样会逐条上报至 `TaskPluginCollector`，与 Addax 的 `setting.errorLimit` 保持一致。

## 类型转换

| 目标 BigQuery 数据类型    | NDJSON 序列化方式与说明                                              |
| ------------------------- | -------------------------------------------------------------------- |
| BOOL / BOOLEAN            | 转为 JSON 布尔值                                                     |
| INT64 / INTEGER           | 转为 JSON 整数                                                       |
| FLOAT64 / FLOAT           | 转为 JSON 浮点数                                                     |
| NUMERIC / BIGNUMERIC      | 以 `BigDecimal.toPlainString()` 精确字符串序列化，避免浮点精度损失   |
| BYTES                     | 进行 Base64 编码后以字符串写入                                       |
| DATE                      | 按 Addax 列时区格式化为 `yyyy-MM-dd`（字符串类型输入则原样透传）     |
| TIME                      | 按 Addax 列时区格式化为 `HH:mm:ss.SSSSSS`（保留微秒精度）            |
| DATETIME                  | 按 Addax 列时区格式化为 `yyyy-MM-dd HH:mm:ss.SSSSSS`（保留微秒精度） |
| TIMESTAMP                 | 格式化为 ISO-8601 UTC 时间戳字符串（`Instant.toString()`）           |
| STRING / JSON / GEOGRAPHY | 转为字符串写入                                                       |
| ARRAY / STRUCT (RECORD)   | 将输入列中的 JSON 字符串解析为对应的 JSON 数组或对象写入             |
