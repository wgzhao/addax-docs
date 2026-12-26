# 数据转换（Transformer）

Addax Go 引擎在 `internal/transformer` 中内置了零依赖纯 Go 转换流水线，在列式 `Batch` 流转至 Writer 之前原地完成字段清洗、脱敏与行过滤，无需额外外部进程或脚本运行时。

## 配置方式

在 `job.content.transformer` 数组中按顺序声明一个或多个转换规则，引擎按顺序依次执行：

```json
{
  "job": {
    "content": {
      "reader": { "...": "..." },
      "writer": { "...": "..." },
      "transformer": [
        {
          "name": "dx_trim",
          "parameter": { "columnIndex": 1 }
        },
        {
          "name": "dx_replace",
          "parameter": {
            "columnIndex": 2,
            "paras": ["3", "4", "****"]
          }
        },
        {
          "name": "dx_filter",
          "parameter": {
            "columnIndex": 3,
            "paras": ["=", "DELETED"]
          }
        }
      ]
    }
  }
}
```

- `columnIndex`：从 `0` 开始的目标列索引。
- `paras`：转换函数参数列表（字符串数组）。

---

## 内置转换函数

| 名称 | 参数 `paras` | 说明 |
| --- | --- | --- |
| `dx_substr` | `[startIndex, length]` | 按字符位置截取子串（`startIndex` 从 0 开始） |
| `dx_replace` | `[startIndex, length, replacement]` | 将指定位置与长度的子串替换为 `replacement`（常用于手机号/身份证脱敏） |
| `dx_pad` | `["l" \| "r", targetLen, padChar]` | 左补齐（`l`）或右补齐（`r`）至目标长度 |
| `dx_filter` | `[op, value]` | 按条件过滤整行（满足条件的记录将被丢弃）；支持 `=`、`!=`、`>`、`>=`、`<`、`<=`、`like`、`not like`、`is null`、`is not null` |
| `dx_trim` | 无 | 去除字段首尾空白字符 |
| `dx_lower` | 无 | 将字符串字段转为小写 |
| `dx_upper` | 无 | 将字符串字段转为大写 |
| `dx_md5` | 无 | 计算字符串字段的 32 位小写 MD5 哈希值（常用于敏感字段不可逆脱敏） |

---

## 示例：脱敏并过滤无效记录

```json
"transformer": [
  {
    "name": "dx_trim",
    "parameter": { "columnIndex": 1 }
  },
  {
    "name": "dx_lower",
    "parameter": { "columnIndex": 1 }
  },
  {
    "name": "dx_md5",
    "parameter": { "columnIndex": 2 }
  },
  {
    "name": "dx_filter",
    "parameter": {
      "columnIndex": 4,
      "paras": ["=", "TEST"]
    }
  }
]
```

::: note 与旧版 Groovy Transformer 的差异
Go 引擎聚焦高吞吐与单二进制零依赖，不再内置 JVM Groovy 运行时。复杂业务规则建议在源端 SQL 查询（`querySql` / `where`）或目标数仓分层加工中完成。
:::
