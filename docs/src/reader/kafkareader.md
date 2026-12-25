# Kafka Reader

Kafka Reader 插件实现从 Kafka 队列中读取 JSON 格式消息的功能。 该插件在 `4.0.10` 版本中引入。

## 示例

以下配置演示了如何从从 kafka 的读取指定 topic 中，并输出到终端上。

### 创建任务文件

首先创建一个任务文件 `kafka2stream.json` , 内容如下：

<<<@/public/assets/jobs/kafka2stream.json

### 运行

执行 `bin/addax.sh kafka2stream.json` 命令。

## 参数说明

| 配置项          | 是否必须 | 数据类型 | 默认值 | 描述                                                                                  |
| :-------------- | :------: | -------- | ------ | ------------------------------------------------------------------------------------- |
| brokerList      |    是    | string   | 无     | 连接 kafka 服务的 broker 配置，类似 `localhost:9092` ，多个 broker之间用逗号(`,`)分隔 |
| topic           |    是    | string   | 无     | 要写入的 topic                                                                        |
| column          |    是    | list     | 无     | 所配置的表中需要同步的列名集合，以下详述                                              |
| missingKeyValue |    否    | string   | 无     | 字段不存在时用什么值填充，以下详述                                                    |
| properties      |    否    | map      | 无     | 需要设置的其他 kafka 连接参数                                                         |

### column

`column` 用来指定要读取的 JSON 消息中的 key，如果填写为 `*` ，则表示读取消息中的所有 key。但要注意，这种情况下，一是输出不会有排序，也就是说第每条记录的 key 的
输出顺序不确保一致。

也可以指定 key 来进行读取，比如

```json
{
  "column": ["col1", "col2", "col3"]
}
```

这样，插件会尝试按照给定的顺序去读取相应的 key，如果一条消息中要读取的 key 不存在，插件会报错并退出。如果希望不退出，则可以设置 `missingKeyValue`
他表示当要读取的 key 不存在时，用该配置的值来填充。

另外，读取的 key 的值的类型，插件会自动去猜测，如果类型无法猜测，则会当作 String 类型。

## 限制

::: warning 协议与版本兼容性变更
自 Addax `6.5.1` 之后的版本起，内置 `kafka-clients` 已升级至 `4.2.2`（修复 CVE-2026-111108 / CVE-2026-111115）。受 Apache Kafka 4.x 协议清理（KIP-896，移除 `Fetch` v0–v3、`ListOffsets` v0 等旧版线协议）影响，**最低要求 Kafka Broker `2.1` 及以上版本**，不再支持 Kafka `0.10` / `0.11` / `1.x` / `2.0` 集群；如需连接更早版本集群，请继续使用 Addax `6.5.1` 及以下版本。`group.protocol` 默认仍为 `classic`，兼容 Kafka `2.1` 至 `4.x` 集群。
:::

1. 仅支持 Kafka `2.1` 及以上版本（Addax `6.5.1` 及更早版本内置 `kafka-clients 3.x`，可支持更低协议版本）
2. 当前不支持启用了 `kerberos` 认证的 kafka 服务
