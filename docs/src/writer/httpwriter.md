# HTTP Writer

`httpwriter` 将列式批次按 JSON 数组或 NDJSON 格式批量推送至目标 HTTP/HTTPS REST 接口，支持自定义请求头、认证与批量大小控制。

## 配置示例

```json
{
  "writer": {
    "name": "httpwriter",
    "parameter": {
      "url": "https://api.example.com/v1/ingest",
      "method": "POST",
      "batchSize": 500,
      "headers": {
        "Authorization": "Bearer ${API_TOKEN}",
        "Content-Type": "application/json"
      }
    }
  }
}
```

## 参数说明

| 参数 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `url` | 是 | — | 目标 HTTP/HTTPS 接口地址 |
| `method` | 否 | `POST` | HTTP 方法（`POST` / `PUT`） |
| `headers` | 否 | `{}` | 自定义请求头键值对 |
| `batchSize` | 否 | `1000` | 单次 HTTP 请求包含的最大记录数 |
| `timeoutSec` | 否 | `30` | 单次请求超时时间（秒） |
