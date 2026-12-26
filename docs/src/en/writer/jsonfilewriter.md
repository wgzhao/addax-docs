# JSON File Writer

`jsonfilewriter` writes records as newline-delimited JSON (NDJSON) into a local directory with per-split atomic staging and pure-Go `gzip`, `snappy`, `zstd`, or `lz4` streaming compression.

## Example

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

## Parameters

| Parameter | Required | Default | Description |
| --- | --- | --- | --- |
| `path` | Yes | — | Output directory |
| `fileName` | Yes | — | Output file name prefix |
| `writeMode` | No | `truncate` | `truncate`, `append`, or `nonConflict` |
| `compress` | No | none | Compression codec: `gzip`, `snappy`, `zstd`, `lz4` |
| `dateFormat` | No | `yyyy-MM-dd HH:mm:ss` | Timestamp format pattern |
