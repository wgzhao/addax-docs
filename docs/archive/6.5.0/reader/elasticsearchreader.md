# ElasticSearchReader

ElasticSearchReader 插件实现了从 [Elasticsearch](https://www.elastic.co/cn/elasticsearch/)（7.x/8.x/9.x）及 [OpenSearch](https://opensearch.org/)（含 AWS OpenSearch）读取索引的功能。它基于标准 HTTP REST API（默认端口 9200），执行指定的查询语句批量获取数据。

## 示例

假定要获取的索引内容如下

<<<@/public/assets/sql/es.json
配置一个从 Elasticsearch 读取数据并打印到终端的任务

<<<@/public/assets/jobs/esreader.json

将上述内容保存为 `job/es2stream.json`

执行下面的命令进行采集

```bash
bin/addax.sh job/es2stream.json
```

其输出结果类似如下（输出记录数有删减)

<<<@/public/assets/output/esreader.txt

## 参数说明

| 配置项             | 是否必须 | 类型    | 默认值                 | 描述                                                                                       |
| :----------------- | :------: | ------- | ---------------------- | ------------------------------------------------------------------------------------------ |
| endpoint           |    是    | string  | 无                     | Elasticsearch / OpenSearch 连接地址，多节点用逗号(`,`)分隔，支持 `http://` 和 `https://`（禁止在 URL 中嵌入 `user:pass@`，请改用 `username`/`password`） |
| username           |    否    | string  | `""`                   | HTTP Basic 认证用户名（兼容旧参数 `accessId`）                                             |
| password           |    否    | string  | `""`                   | HTTP Basic 认证密码（兼容旧参数 `accessKey`）                                              |
| accessId           |    否    | string  | `""`                   | `username` 的旧版别名                                                                      |
| accessKey          |    否    | string  | `""`                   | `password` 的旧版别名                                                                      |
| apiKey             |    否    | string  | `""`                   | Elasticsearch API Key（支持原始 `id:api_key` 或已 Base64 编码的字符串）                    |
| bearerToken        |    否    | string  | `""`                   | Bearer Token（也可用别名 `token`，适用于 OIDC / JWT / 代理令牌认证）                       |
| index              |    是    | string  | 无                     | 索引名（支持通配符或多索引逗号分隔）                                                       |
| search             |    是    | list    | `[]`                   | JSON 格式搜索请求体数组，每个元素对应一个 task                                             |
| column             |    是    | list    | 无                     | 需要读取的字段                                                                             |
| timeout            |    否    | int     | 60                     | 请求读取超时时间（单位：秒）                                                               |
| connectTimeout     |    否    | int     | 30                     | HTTP 连接超时时间（单位：秒）                                                              |
| discovery          |    否    | boolean | false                  | 启用节点发现（通过 `/_nodes/http` 轮询更新节点列表；仅适用于同网段直连场景，不适用于 Docker 端口映射/NAT/SLB 后，403 或空列表时保留种子地址） |
| compression        |    否    | boolean | true                   | 开启 HTTP 请求/响应 GZIP 压缩                                                              |
| multiThread        |    否    | boolean | true                   | 是否开启后台线程预取下一个 Scroll 分页                                                     |
| sslVerify          |    否    | boolean | true                   | HTTPS 时是否校验服务端证书与主机名；自签证书环境可设为 `false` 或配合 `caCert` 使用        |
| caCert             |    否    | string  | `""`                   | 自定义 CA 证书文件路径（PEM 格式，如 ES 8 的 `http_ca.crt`）                               |
| truststorePath     |    否    | string  | `""`                   | Java Truststore 文件路径（与 `caCert` 二选一）                                             |
| truststorePassword |    否    | string  | `""`                   | Java Truststore 密码                                                                       |
| truststoreType     |    否    | string  | 自动推断               | Java Truststore 类型（如 `PKCS12`、`JKS`）                                                 |
| searchType         |    否    | string  | `dfs_query_then_fetch` | 搜索类型，支持 `dfs_query_then_fetch` 和 `query_then_fetch`                                |
| headers            |    否    | map     | `{}`                   | 自定义 HTTP 请求头（会附加到所有请求）                                                     |
| scroll             |    否    | string  | `""`                   | 滚动分页保活时间（如 `3m`），与 `pit` 互斥                                                 |
| pit                |    否    | string  | `""`                   | Point-in-Time (`search_after`) 保活时间（如 `1m`），需 Elasticsearch 7.10+ 或 OpenSearch 2.4+，自动兼容 `/_pit` 与 `/_search/point_in_time` |
| batchSize          |    否    | int     | 1000                   | Scroll / PIT 每页条数，当 `search` 未设置 `size` 时生效                                    |
| filter             |    否    | string  | `""`                   | 用 OGNL 表达式筛选要读取的文档                                                             |

### scroll / pit 与分页排序稳定性

当搜索体中没有 `size` 时，Elasticsearch / OpenSearch 每页只返回 10 条文档。配合 `scroll` 或 `pit` 使用
时，这意味着每 10 条文档就要一次往返请求，因此当搜索体未设置 `size` 时，分页
使用 `batchSize`（默认 1000）作为每页条数；搜索体中显式设置的 `size` 始终优先。
未配置 `scroll` 和 `pit` 时不会改动搜索体——一次请求读取索引前若干条是正常用法——此时若搜
索体也没有 `size`，任务日志会提示只会读取 10 条文档。

启用 `pit`（Point-in-Time + `search_after`）时：

- **版本要求**：需要 **Elasticsearch 7.10+**（如 7.8 等更早版本不支持 PIT，会返回明确错误）或 **OpenSearch 2.4+**；插件会自动兼容 Elasticsearch（`/_pit`）与 OpenSearch（`/_search/point_in_time`），并禁止与 `scroll` 同时配置。
- `search` 中的 `sort` 支持字符串、单对象或数组形式；在支持 `_shard_doc` 的集群（Elasticsearch 7.12+/8/9 与 OpenSearch 3.3+）上，插件会自动规范化为数组并在末尾追加 `{"_shard_doc": "asc"}` 作为稳定 tiebreaker（已包含 `_shard_doc` 时不重复追加；若配置了 `_doc`，会自动升级为末尾的 `_shard_doc` 以避免冲突/冗余）。
- 在支持 PIT 但不支持 `_shard_doc` 的集群（**Elasticsearch 7.10–7.11** 及 **OpenSearch 2.4–3.2**）上，首页遇到 `_shard_doc` 的 400 报错时会自动回退并继续分页；若自定义 `sort` 字段存在重复值，建议在 `sort` 中追加一个唯一字段以保证严格排序稳定性。

### filter

`filter` 是一个针对每条文档求值的
[OGNL](https://commons.apache.org/proper/commons-ognl/language-guide.html)
表达式，只有表达式接受的文档才会写出。例如 `qty > 0 and active == true` 会保留
`qty` 为正且处于激活状态的文档；`qty` 缺失的文档求值结果为 null，会被丢弃。

表达式针对读取到的字段求值，因此只能引用 `column` 中列出的字段。表达式的结果必须
是布尔值；对于无法求值的文档，该文档会被保留。

### search

search 配置项允许配置为满足 Elasticsearch API 查询要求的内容，比如这样：

```json
{
  "query": {
    "match": {
      "message": "myProduct"
    }
  },
  "aggregations": {
    "top_10_states": {
      "terms": {
        "field": "state",
        "size": 10
      }
    }
  }
}
```

### searchType

Elasticsearch 7+ 及 OpenSearch 仅支持以下两种搜索类型：

- `dfs_query_then_fetch`（默认）
- `query_then_fetch`
