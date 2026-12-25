# Kafka Writer

Kafka Writer 插件实现了将数据以 json 格式写入 Kafka 的功能。

## 示例

以下配置演示了如何从内存读取数据并写入到 kafka 的指定 topic 中。

### 创建任务文件

首先创建一个任务文件 `stream2kafka.json` , 内容如下：

<<<@/public/assets/jobs/stream2kafka.json

### 运行

执行 `bin/addax.sh stream2kafka.json` 命令，获得类似下面的输出：

<<<@/public/assets/output/stream2kafka.txt

我们使用 kafka 自带的 `kafka-console-consumer.sh` 尝试读取数据，输出如下：

```bash
$ bin/kafka-console-consumer.sh --bootstrap-server localhost:9092 --topic test-1 --from-beginning

{"col8":"41.12,-71.34","col9":"2017-05-25 11:22:33","col6":"hello world","col7":"long text","col4":19890604,"col5":19890604,"col2":"1.1.1.1","col3":1.9890604E7,"col1":916}
{"col8":"41.12,-71.34","col9":"2017-05-25 11:22:33","col6":"hello world","col7":"long text","col4":19890604,"col5":19890604,"col2":"1.1.1.1","col3":1.9890604E7,"col1":572}
{"col8":"41.12,-71.34","col9":"2017-05-25 11:22:33","col6":"hello world","col7":"long text","col4":19890604,"col5":19890604,"col2":"1.1.1.1","col3":1.9890604E7,"col1":88}
{"col8":"41.12,-71.34","col9":"2017-05-25 11:22:33","col6":"hello world","col7":"long text","col4":19890604,"col5":19890604,"col2":"1.1.1.1","col3":1.9890604E7,"col1":33}
{"col8":"41.12,-71.34","col9":"2017-05-25 11:22:33","col6":"hello world","col7":"long text","col4":19890604,"col5":19890604,"col2":"1.1.1.1","col3":1.9890604E7,"col1":697}
{"col8":"41.12,-71.34","col9":"2017-05-25 11:22:33","col6":"hello world","col7":"long text","col4":19890604,"col5":19890604,"col2":"1.1.1.1","col3":1.9890604E7,"col1":381}
{"col8":"41.12,-71.34","col9":"2017-05-25 11:22:33","col6":"hello world","col7":"long text","col4":19890604,"col5":19890604,"col2":"1.1.1.1","col3":1.9890604E7,"col1":304}
{"col8":"41.12,-71.34","col9":"2017-05-25 11:22:33","col6":"hello world","col7":"long text","col4":19890604,"col5":19890604,"col2":"1.1.1.1","col3":1.9890604E7,"col1":103}
{"col8":"41.12,-71.34","col9":"2017-05-25 11:22:33","col6":"hello world","col7":"long text","col4":19890604,"col5":19890604,"col2":"1.1.1.1","col3":1.9890604E7,"col1":967}
{"col8":"41.12,-71.34","col9":"2017-05-25 11:22:33","col6":"hello world","col7":"long text","col4":19890604,"col5":19890604,"col2":"1.1.1.1","col3":1.9890604E7,"col1":147}
```

## 参数说明

| 配置项     | 是否必须 | 数据类型 | 默认值 | 描述                                                          |
| :--------- | :------: | -------- | ------ | ------------------------------------------------------------- |
| brokerList |    是    | string   | 无     | 连接 kafka 服务的 broker 配置，多个 broker之间用逗号(`,`)分隔 |
| topic      |    是    | string   | 无     | 要写入的 topic                                                |
| batchSize  |    否    | int      | 1204   | 设置 Kafka 的 `batch.size` 参数                               |
| column     |    是    | list     | 无     | 所配置的表中需要同步的列名集合，不允许为 `*`                  |
| properties |    否    | map      | 无     | 需要设置的其他 kafka 连接参数                                 |

## 限制

::: warning 协议与版本兼容性变更
自 Addax `6.5.1` 之后的版本起，内置 `kafka-clients` 已升级至 `4.2.2`（修复 CVE-2026-111108 / CVE-2026-111115）。受 Apache Kafka 4.x 协议清理（KIP-896，移除 `Produce` v0–v2 等旧版线协议及旧消息格式 v0/v1）影响，**最低要求 Kafka Broker `2.1` 及以上版本**，不再支持 Kafka `0.10` / `0.11` / `1.x` / `2.0` 集群；如需连接更早版本集群，请继续使用 Addax `6.5.1` 及以下版本。
:::

1. 仅支持 Kafka `2.1` 及以上版本（Addax `6.5.1` 及更早版本内置 `kafka-clients 3.x`，可支持更低协议版本）
2. 当前不支持启用了 `kerberos` 认证的 kafka 服务
