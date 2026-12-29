# Doris Writer

DorisWriter 插件用于向 [Doris](http://doris.incubator.apache.org/master/zh-CN/) 数据库以流式方式写入数据。其实现上是通过访问
Doris http 连接(8030)，然后通过 [stream load](http://doris.incubator.apache.org/master/zh-CN/administrator-guide/load-data/stream-load-manual.html)
加载数据到数据库中，相比 `insert into` 方式效率要高不少，也是官方推荐的生产环境下的数据加载方式。

Doris 是一个兼容 MySQL 协议的数据库后端，因此 Doris 读取可以使用 [MySQL Reader](../reader/mysqlreader) 进行访问。

## 示例

假定要写入的表的建表语句如下：

```sql
CREATE DATABASE example_db;
CREATE TABLE example_db.table1
(
  siteid INT DEFAULT '10',
  citycode SMALLINT,
  username VARCHAR(32) DEFAULT '',
  pv BIGINT SUM DEFAULT '0'
) AGGREGATE KEY(siteid, citycode, username)
DISTRIBUTED BY HASH(siteid) BUCKETS 10
PROPERTIES("replication_num" = "1");
```

下面配置一个从内存读取数据，然后写入到 doris 表的配置文件

<<<@/public/assets/jobs/doriswriter.json

将上述配置文件保存为 `job/stream2doris.json`

执行下面的命令

```bash
bin/addax.sh job/stream2doris.json
```

输出类似如下：

:::details
<<<@/public/assets/output/doriswriter.txt
:::

## 参数说明

| 配置项                   | 是否必须 | 类型   | 默认值 | 描述                                                               |
| :----------------------- | :------: | ------ | ------ | ------------------------------------------------------------------ |
| loadUrl                  |    是    | string | 无     | Stream Load 的连接目标 ｜                                          |
| username                 |    是    | string | 无     | 访问Doris数据库的用户名                                            |
| password                 |    否    | string | 无     | 访问Doris数据库的密码                                              |
| flushInterval            |    否    | int    | 3000   | 数据写入到目标表的间隔时间，单位为毫秒，即每隔多少毫秒写入一次数据 |
| flushQueueLength         |    否    | int    | 1      | 上传数据的队列长度                                                 |
| table                    |    是    | List   | 无     | 所选取的需要同步的表名                                             |
| column                   |    是    | list   | 无     | 所配置的表中需要同步的列名集合，详细描述见 [RDBMS Writer][1]       |
| batchSize                |    否    | int    | 2048   | 每批次导入数据的最大行数，达到该行数即写入                         |
| batchByteSize            |    否    | long   | 33554432 | 每批次缓冲的最大字节数（默认 32MB），达到该字节数即写入；与 `batchSize` 任一条件满足即触发 |
| connectTimeout           |    否    | int    | 5000   | 建立连接的超时时间，单位为毫秒                                     |
| socketTimeout            |    否    | int    | 600000 | 等待响应的超时时间，单位为毫秒，应能覆盖一个最大批次的写入耗时     |
| connectionRequestTimeout |    否    | int    | 5000   | 从连接池获取连接的超时时间，单位为毫秒                             |
| hostCooldownMs           |    否    | int    | 30000  | 某 `loadUrl` 写入失败后被跳过的时长，单位为毫秒                    |
| maxRetries               |    否    | int    | 3      | 批次写入失败后的最大重试次数，不能为负数；`0` 表示每个批次只发送一次，详见 [maxRetries](#maxretries) |
| loadProps                |    否    | map    | `csv`  | streamLoad 的请求参数，详情参照[StreamLoad介绍页面][2]             |
| strictLoadResult         |    否    | boolean | false | 是否要求 Doris 确认批次的每一行都已导入且可见才算写入成功，详见 [strictLoadResult](#strictloadresult) |
| labelPrefix              |    否    | string | `addax_doris_writer_` | 导入标签（label）的前缀，详见 [labelPrefix 与 sequentialLabels](#labelprefix-与-sequentiallabels) |
| sequentialLabels         |    否    | boolean | false | 是否按顺序给标签编号，要求同时配置 `strictLoadResult` 和 `labelPrefix`，详见 [labelPrefix 与 sequentialLabels](#labelprefix-与-sequentiallabels) |
| preSql                   |    否    | list   |        | 写入数据到目标表前要执行的 SQL 语句                                |
| postSql                  |    否    | list   |        | 数据写完后要执行的 SQL 语句                                        |

[1]: ./rdbmswriter
[2]: https://github.com/apache/doris-streamloader/tree/master

## loadUrl

作为 Stream Load 的连接目标。格式为 "ip:port"。其中 IP 是 FE 节点 IP，port 是 FE 节点的 http_port；也接受带 `http://` 或 `https://` 前缀的写法。

可以填写多个，此时插件按轮询顺序选择 FE 节点；如果某个节点写入失败，它会在 `hostCooldownMs`（默认 30 秒）内被跳过，避免后续批次继续往故障节点上打。当所有节点都处于冷却期时，插件仍会按轮询结果发起请求，由批次级重试换用其它节点，而不是直接失败。

### column

允许配置为 `["*"]`，如果是 "\*" , 则尝试从 Doris 数据库中直接读取表字段，然后进行拼装。

### loadProps

StreamLoad 的请求参数，详情参照StreamLoad介绍页面。[Stream load - Apache Doris](https://doris.apache.org/zh-CN/docs/data-operate/import/import-way/stream-load-manual)

这里包括导入的数据格式：format等，导入数据格式默认我们使用csv，支持JSON，具体可以参照下面类型转换部分，也可以参照上面Stream load 官方信息

### maxRetries

一个批次写入失败后最多再发送的次数。默认 3，即同一批次最多发送 4 次；设为 `0` 时每个批次只发送一次，例如希望失败后由外部调度决定是否重跑。两次发送之间依次等待 1 秒、2 秒、3 秒……，最长 10 秒；配置了多个 `loadUrl` 时，重试可能换用其它 FE 节点。

重试次数用完仍然失败时，任务失败，尚未发送的批次不再写入；此前已写入成功的批次不会回滚。

::: tip 6.5.1 之前的版本忽略该参数
6.5.1 之前的版本无论如何配置都固定重试 3 次。需要调整重试次数时，请使用 6.5.1 或更高版本。
:::

## 类型转换

默认传入的数据均会被转为字符串，并以 `\t` 作为列分隔符，`\n` 作为行分隔符，组成 csv 文件进行 StreamLoad 导入操作。

默认是 csv 格式导入，如需更改列分隔符，则正确配置 loadProps 即可

```json
{
  "loadProps": {
    "column_separator": "\\x01",
    "line_delimiter": "\\x02"
  }
}
```

如需更改导入格式为json，则正确配置 loadProps 即可：

```json
{
  "loadProps": {
    "format": "json",
    "strip_outer_array": true
  }
}
```

::: caution CSV 模式不转义字段内容
CSV 模式下插件不对字段内容做转义。如果字段本身含有列分隔符（默认 `\t`）或换行符，导入结果会错乱。这类数据建议改用 `format: json`，或者在上游先替换掉特殊字符。
:::

## strictLoadResult

默认情况下，Stream Load 的返回状态只要不是 `Fail` 就算写入成功，不检查返回的行数。如果 `loadProps` 中的 `max_filter_ratio` 或 `where` 丢掉了一部分行，任务仍然成功。

设为 `true` 后，一个批次只有在返回的标签与发送的一致、总行数和导入行数都等于该批次的行数、没有被过滤或未选中的行时才算写入成功，否则任务失败，错误信息中包含 Doris 的完整返回。不同返回状态的处理如下：

| 返回状态 | 处理 |
| :------- | :--- |
| `Success` | 核对行数，一致则成功 |
| `Publish Timeout` | 数据已提交、尚不可见。先核对行数，再查询标签状态直到变为 `VISIBLE`，最多等待 5 分钟。超时则任务失败，但这批数据已经提交，通常稍后就会可见，重跑前请先查询该标签的状态 |
| `Label Already Exists` | 该标签此前已被使用，返回中没有行数，无法核对，任务失败。除了重跑，也可能是上一次请求已导入成功但响应丢失 |
| `Fail` | 与默认情况相同，重试后仍失败则任务失败 |

除 `Fail` 外，被判为失败的批次不会重发，因为 Doris 对该标签已有结论，重发只会得到 `Label Already Exists`。

::: caution 只核对行数，不核对字段值
例如没有开启 `strict_mode` 时，CSV 中的非法数值写入可空的数值列会变成 `NULL`，并计入导入行数，`strictLoadResult` 不会发现。需要拒绝这类数据时，请在 `loadProps` 中设置 `"strict_mode": "true"`。
:::

## labelPrefix 与 sequentialLabels

每个批次都带有一个标签，Doris 在同一数据库内拒绝重复的标签。默认的标签是 `labelPrefix` 加随机 UUID，因此作业重跑时 Doris 认不出已经导入过的批次。`labelPrefix` 只能包含字母、数字、`-`、`_` 和 `:`，最长 90 个字符。

`sequentialLabels` 设为 `true` 后，标签为 `<labelPrefix><taskId>_<n>`，`n` 是该 Task 内从 1 开始的批次序号。这样可以事先知道一次运行的所有标签，在 Doris 中查询它们的状态；同一次运行被重复启动时，Doris 会拒绝已导入的批次，而不是再写入一遍：

```json
{
  "strictLoadResult": true,
  "labelPrefix": "orders_20260101_",
  "sequentialLabels": true
}
```

使用时请注意：

- 必须同时配置 `strictLoadResult: true` 和 `labelPrefix`，否则作业在初始化时报错；
- 每次需要真正写入数据的运行都要使用不同的 `labelPrefix`；
- 用相同前缀重跑会在第一个已导入的批次处失败，**不会**跳过它继续写入剩余的批次；
- Doris 不会一直保留标签：Stream Load 的标签默认保留 12 小时（FE 配置 `streaming_label_keep_max_second`），同一数据库内已结束的导入超过 2000 个时（FE 配置 `label_num_threshold`），最早的标签还会提前清理。标签清理后，用相同前缀重跑会重复写入。

::: tip 版本要求
`strictLoadResult`、`labelPrefix` 和 `sequentialLabels` 在 6.5.1 之后的版本中提供，6.5.1 及更早的版本会忽略它们。
:::

## 性能调优

Stream Load 每提交一次就会在 Doris 中产生一个导入事务，批次过小会产生大量小事务，带来额外的版本数和 Compaction 压力。`batchSize` 默认 2048 行（沿用其他 Writer 的默认值），对写入量较大的作业可以按需调大。

内存占用由 `batchSize`（行数）和 `batchByteSize`（字节数）共同约束：两个条件任一满足就会写入。单行内容可能非常大，只靠行数无法限制批次体积，因此插件同时按字节数攒批，默认 32MB 触发一次写入。

调优建议：

- 增大 `batchSize`（例如 5 万 ~ 20 万行）可以显著减少导入事务数。注意它按**行数**计算，单行较大的宽表需要结合 `batchByteSize` 一起看，避免单个批次占用过多内存；
- `batchByteSize` 决定单个批次缓冲的字节上限，实际批次可能略微超出（最后一条记录整体计入）。内存受限时可以调小，前提是不要小于单行大小，否则每一行都会单独成为一个批次；
- `flushInterval` 决定攒批的最长时间。写入速率低、又要求低延迟时调小；写入速率高时行数条件会先触发，可以适当调大 `batchSize` 让每批更大；
- `flushQueueLength` 决定等待上传的批次队列长度，同时也决定内存占用（大致为（队列长度 + 1）× 每批字节数，单批字节数受 `batchByteSize` 限制），内存紧张时保持默认值 1；
- 每个 Task 复用同一个 HTTP 连接池，不会为每个批次重新建连；内网环境可以将 `connectTimeout` 调小，`socketTimeout` 需要覆盖最大批次的写入耗时，否则大批次可能被误判为超时；
- 写入过程中可以观察日志里的 `rows[]`、`bytes[]`，确认实际批次大小是否符合预期；
- 需要说明的是，实测中批次大小对端到端耗时的影响取决于 Doris 集群和网络环境，在写入速率较低的链路上差异不明显；调大 `batchSize` 的主要收益是减少事务数和 Compaction 压力。
