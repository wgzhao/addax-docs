# HTTP Writer

`httpwriter` pushes batches of records as JSON payloads to an HTTP/HTTPS REST endpoint with configurable headers, authentication, and batch size.

## Example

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

## Parameters

| Parameter | Required | Default | Description |
| --- | --- | --- | --- |
| `url` | Yes | — | Target HTTP/HTTPS endpoint URL |
| `method` | No | `POST` | HTTP method (`POST` / `PUT`) |
| `headers` | No | `{}` | Custom request headers |
| `batchSize` | No | `1000` | Maximum rows per HTTP request |
| `timeoutSec` | No | `30` | Request timeout in seconds |
