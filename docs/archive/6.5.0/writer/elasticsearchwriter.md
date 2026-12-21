# ElasticSearch Writer

ElasticSearch Writer 插件用于向 [Elasticsearch](https://www.elastic.co/cn/elastic-stack/)（7.x/8.x/9.x）及 [OpenSearch](https://opensearch.org/)（含 AWS OpenSearch）批量写入数据，基于标准 HTTP REST API（Bulk NDJSON）实现。

## 前置条件

Elasticsearch 7.0 及以上，或 OpenSearch 1.x / 2.x / 3.x。Elasticsearch 从 7.0 起移除了 mapping type：索引连同
settings 和 mappings 一次创建，已存在索引的 mappings 通过 `/{index}/_mapping`
更新，不再需要 `type` 参数（旧配置中若保留 `type` 会打印弃用警告并自动忽略）。

## 配置样例

<<<@/public/assets/jobs/eswriter.json

## 参数说明

| 配置项             | 是否必须 | 数据类型    | 默认值   | 描述                                                                                          |
| :----------------- | :------: | ----------- | -------- | --------------------------------------------------------------------------------------------- |
| endpoint           |    是    | string      | 无       | Elasticsearch / OpenSearch 连接地址，多节点用逗号(`,`)分隔，支持 `http://` 和 `https://`（禁止在 URL 中嵌入 `user:pass@`，请改用 `username`/`password`） |
| username           |    否    | string      | 空       | HTTP Basic 认证用户名（兼容旧参数 `accessId`）                                                |
| password           |    否    | string      | 空       | HTTP Basic 认证密码（兼容旧参数 `accessKey`）                                                 |
| accessId           |    否    | string      | 空       | `username` 的旧版别名                                                                         |
| accessKey          |    否    | string      | 空       | `password` 的旧版别名                                                                         |
| apiKey             |    否    | string      | 空       | Elasticsearch API Key（支持原始 `id:api_key` 或已 Base64 编码的字符串）                       |
| bearerToken        |    否    | string      | 空       | Bearer Token（也可用别名 `token`，适用于 OIDC / JWT / 代理令牌认证）                          |
| headers            |    否    | map         | `{}`     | 自定义 HTTP 请求头（会附加到所有请求）                                                        |
| index              |    是    | string      | 无       | index 名                                                                                      |
| cleanup            |    否    | boolean     | false    | 是否删除原索引                                                                                |
| batchSize          |    否    | int         | 1000     | 每次批量数据的条数                                                                            |
| parallelBulk       |    否    | int         | 1        | 一个任务同时保持在飞的 bulk 请求数                                                            |
| trySize            |    否    | int         | 30       | 可重试异常（429/5xx/网络故障）的最大重试次数；部分失败时仅重试失败文档                        |
| retryIntervalMs    |    否    | long        | 1000     | 重试指数退避的初始等待间隔（毫秒）                                                            |
| timeout            |    否    | int         | 600000   | 请求读取超时时间，单位为毫秒(ms)                                                              |
| connectTimeout     |    否    | int         | 30000    | HTTP 连接超时时间，单位为毫秒(ms)                                                             |
| discovery          |    否    | boolean     | false    | 启用节点发现（通过 `/_nodes/http` 轮询更新节点列表；仅适用于同网段直连场景，不适用于 Docker 端口映射/NAT/SLB 后，403 或空列表时保留种子地址） |
| compression        |    否    | boolean     | true     | 是否开启 HTTP 请求/响应 GZIP 压缩                                                             |
| multiThread        |    否    | boolean     | true     | 是否允许并发发送 bulk 请求（`false` 时 `parallelBulk` 退化为串行）                            |
| sslVerify          |    否    | boolean     | true     | HTTPS 时是否校验服务端证书与主机名；自签证书环境可设为 `false` 或配合 `caCert` 使用           |
| caCert             |    否    | string      | 空       | 自定义 CA 证书文件路径（PEM 格式，如 ES 8 的 `http_ca.crt`）                                  |
| truststorePath     |    否    | string      | 空       | Java Truststore 文件路径（与 `caCert` 二选一）                                                |
| truststorePassword |    否    | string      | 空       | Java Truststore 密码                                                                          |
| truststoreType     |    否    | string      | 自动推断 | Java Truststore 类型（如 `PKCS12`、`JKS`）                                                    |
| ignoreWriteError   |    否    | boolean     | false    | 重试完所有次数仍失败的批次，为 `true` 时打日志跳过，否则任务失败                              |
| ignoreParseError   |    否    | boolean     | true     | 解析数据格式错误（HTTP 400）时是否记脏数据并继续写入；设为 `false` 时立即失败                 |
| alias              |    否    | string      | 无       | 数据导入完成后写入别名                                                                        |
| aliasMode          |    否    | string      | append   | 数据导入完成后增加别名的模式，`append`（增加模式）或 `exclusive`（原子切换仅保留当前索引）    |
| settings           |    否    | map         | 无       | 创建 index 时候的 settings，与 Elasticsearch / OpenSearch 官方一致                            |
| splitter           |    否    | string      | `,`      | 如果插入数据是 array，就使用指定分隔符                                                        |
| column             |    是    | `list<map>` | 无       | 文档的字段，见下文                                                                            |
| dynamic            |    否    | boolean     | false    | 不使用 addax 的 mappings，使用集群自身的自动 mappings                                         |

### column

每个条目对应文档的一个字段，与 reader 的列**按位置一一对应**，两者条目数必须相同。

| 键                              | 说明                                                                                                                                                                             |
| :------------------------------ | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| name                            | 字段名。名为 `pk` 的列作为文档 id，而不是字段（见下方约束）                                                                                                                      |
| type                            | 字段类型：`keyword`、`text`、`long`、`integer`、`short`、`byte`、`double`、`float`、`date`、`boolean`、`binary`、`ip`、`object`、`nested`、`flattened`、`geo_point`、`geo_shape` |
| array                           | 为 `true` 时该列是一个字符串，其中按 `splitter` 存放数组的各个元素                                                                                                               |
| format、timezone                | `date` 字段：如何解析传入的文本、按哪个时区解释；写入 elasticsearch 的值是 ISO-8601 格式                                                                                         |
| analyzer、norms、index_options  | `text` 字段：elasticsearch 自身的参数，`index_options` 取值 `docs`、`freqs`、`positions`、`offsets`                                                                              |
| doc_values、index、ignore_above | 与 elasticsearch 官方一致                                                                                                                                                        |
| eager_global_ordinals           | `keyword` 字段                                                                                                                                                                   |

`geo_shape` 的 `tree` 和 `precision` 属于 elasticsearch 6 已用 BKD 树替代的四叉树实现，
现在会被忽略并打印警告。

### batchSize

单次 bulk 请求的文档数，是对任务耗时影响最大的一个参数：20 万条 250 字节的文档写入单节点，
默认 1000 用时 12 秒，改成 5000 用时 6 秒（均为单 channel），因为一次 bulk 请求无论多大都要一次往返。
elasticsearch 建议单次 bulk 控制在 5~15MB，文档较大时应调小该值。

### parallelBulk

一个任务同时在飞的 bulk 请求数。任务写完一批要等它返回，而这段等待正是一个任务的时间去向：
在"一次 100 条文档的 bulk 需要 30ms"的集群上，2 万条文档 parallelBulk=1 用时 7.5 秒，
2 用时 3.7 秒，4 用时 1.8 秒（均为单 channel、batchSize=100）。当 job 无法拆成更多任务时
（任务数由 reader 决定）用它来提速；能拆成多任务时，多几个任务也能达到同样吞吐，无需该参数。

只有 parallelBulk=1 时批次才严格按读取顺序落库：主键值相同的两条记录如果落在不同批次，
到达索引的顺序不确定。每个在飞批次最多占用 `batchSize` 条记录的内存。

## 约束限制

- 如果导入 id（配置 `pk` / `id` 列），重试或重跑时相同 id 会幂等覆盖，保证数据一致性
- 如果不导入 id（由集群自动生成 `_id`），写入速度通常更高；bulk 部分失败场景下插件仅会重试失败文档以避免重复，但发生**传输层故障转移或网络超时重试**时仍为 **at-least-once** 语义（可能产生重复文档）。需要严格幂等写入时请务必配置 `id` 列
- `pk` 列没有值的记录会不带 id 写入，由 elasticsearch 生成 id，并打印一条警告。此前这类记录会以字面量 `null` 作为文档 id，多条这样的记录会互相覆盖
- 别名在数据写完后设置；设置失败时任务会失败。此前只打日志、任务仍报成功，导致按别名读取的下游继续读到旧索引
