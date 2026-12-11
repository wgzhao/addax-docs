# 作业配置

一个 Addax 同步作业由一份 JSON 配置文件定义，基本模板如下：

```json
{
  "job": {
    "setting": {},
    "content": {
      "reader": {},
      "writer": {},
      "transformer": []
    }
  }
}
```

作业配置以 `job` 为根节点，核心组成如下：

- `setting`：定义本次作业的控制参数（如并发通道数、字节/记录流控、脏数据容忍上限等），可选。
- `content`：定义本次作业的数据读取、写入与可选转换规则：
  - `reader`：数据读取插件配置，必填。
  - `writer`：数据写入插件配置，必填。
  - `transformer`：传输过程中的数据转换规则，可选，详见 [数据转换](transformer)。

::: tip master 分支结构说明
在当前 `master` 分支中，`content` 和各插件下的 `connection` 均统一使用对象 `{}`，不再需要外层数组 `[]`。
:::

## reader 配置项

`reader` 配置项因插件而异，但关系型数据库类插件的基本结构一致：

```json
{
  "name": "mysqlreader",
  "parameter": {
    "username": "",
    "password": "",
    "column": [],
    "autoPk": false,
    "splitPk": "",
    "connection": {
      "jdbcUrl": "",
      "table": []
    },
    "where": ""
  }
}
```

其中 `name` 是读取插件的唯一名称，各插件的详细参数请参阅 [插件总览](plugins) 与读取插件文档。

## writer 配置项

`writer` 配置项的基本模板如下：

```json
{
  "name": "mysqlwriter",
  "parameter": {
    "username": "",
    "password": "",
    "writeMode": "",
    "column": [],
    "session": [],
    "preSql": [],
    "postSql": [],
    "connection": {
      "jdbcUrl": "",
      "table": []
    }
  }
}
```

这里的 `name` 同样为写入插件的唯一名称，详细参数请参阅 [插件总览](plugins) 与写入插件文档。

## setting 配置项

`setting` 用于控制作业的并发、限速与容错行为：

```json
{
  "setting": {
    "speed": {
      "byte": -1,
      "record": -1,
      "channel": 1
    },
    "errorLimit": {
      "record": 0,
      "percentage": 0.02
    }
  }
}
```

### speed

用于流控配置，可以从网络传输带宽、每秒记录数与并发通道数三个维度限速：

| 参数 | 说明 |
| --- | --- |
| `speed.byte` | 每秒允许传输的最大字节数（Bps），避免打满带宽影响其他服务；`-1` 表示不限制。 |
| `speed.record` | 每秒允许传输的最大记录条数，需配合 `speed.byte` 使用；`-1` 表示不限制。 |
| `speed.channel` | 并发通道数，决定总的 Task 线程数。例如 `speed.channel` 为 `13` 时共有 13 个 Task，再按 `conf/core.json` 中的 `taskGroup.channel` 计算 TaskGroup 数量。 |

### errorLimit

用于配置数据写入报错（脏数据）时的容忍阈值：

| 参数 | 说明 |
| --- | --- |
| `errorLimit.record` | 允许的最大错误记录条数，超过该值则作业失败。 |
| `errorLimit.percentage` | 允许的最大错误记录比例（如 `0.02` 表示 2%），超过该比例则作业失败。 |

::: note
上述参数在 `conf/core.json` 中均有全局默认值，未在作业 JSON 中指定时自动沿用全局配置。
:::

## core 配置项

`core` 是作业配置文件中与 `job` 平级的配置段，用于单次覆盖 `conf/core.json` 中的全局核心参数：

```json
{
  "core": {
    "transport": {
      "channel": {
        "speed": {
          "byte": 1048576,
          "record": -1
        },
        "flowControlInterval": 20,
        "capacity": 512,
        "byteCapacity": 67108864
      }
    }
  }
}
```

- `speed.byte`：每秒字节数上限，`-1` 表示不限制
- `speed.record`：每秒记录数上限，`-1` 表示不限制
- `flowControlInterval`：流控检查间隔，单位毫秒
- `capacity`：通道可缓存的记录条数
- `byteCapacity`：通道可缓存的字节数

::: warning 单条记录不能超过 byteCapacity
单条记录（含二进制列）超过 `byteCapacity` 时无法进入通道，任务会以 `OVER_LIMIT_ERROR` 失败并提示该配置项，而不是丢弃这条记录。调大它可以容纳更大的记录，但这部分内存是按每条排队记录占用的。
:::
