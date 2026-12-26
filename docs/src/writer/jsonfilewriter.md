# JSON File Writer

`jsonfilewriter` 将采集结果以 NDJSON（每行一条 JSON 对象）格式写入本地文件目录，支持分片并发写入、原子提交以及纯 Go `gzip` / `snappy` / `zstd` / `lz4` 流式压缩。

## 配置示例

```json
{
  "writer": {
    "name": "jsonfilewriter",
    "parameter": {
      "path": "/data/output/orders",
      "fileName": "orders",
      "writeMode": "truncate",
      "compress": "zstd"
    }
  }
}
```

## 参数说明

| 参数 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `path` | 是 | — | 本地输出目录 |
| `fileName` | 是 | — | 输出文件名前缀 |
| `writeMode` | 否 | `truncate` | 写入模式：`truncate`、`append`、`nonConflict` |
| `compress` | 否 | 无 | 压缩格式：`gzip`、`snappy`、`zstd`、`lz4` |
| `dateFormat` | 否 | `yyyy-MM-dd HH:mm:ss` | 时间字段格式化模板 |
