# Transformer

Addax embeds a zero-dependency pure-Go transformer pipeline (`internal/transformer`) that runs in-flight on columnar batches before writing.

## Configuration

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

## Built-in Transformers

| Name | `paras` | Description |
| --- | --- | --- |
| `dx_substr` | `[startIndex, length]` | Extract a substring starting at 0-based `startIndex` |
| `dx_replace` | `[startIndex, length, replacement]` | Replace a slice of characters (e.g. phone/ID masking) |
| `dx_pad` | `["l" \| "r", targetLen, padChar]` | Left-pad (`l`) or right-pad (`r`) to `targetLen` |
| `dx_filter` | `[op, value]` | Drop rows matching `=`, `!=`, `>`, `>=`, `<`, `<=`, `like`, `not like`, `is null`, or `is not null` |
| `dx_trim` | — | Trim leading and trailing whitespace |
| `dx_lower` | — | Convert string values to lowercase |
| `dx_upper` | — | Convert string values to uppercase |
| `dx_md5` | — | Compute lowercase 32-char hex MD5 hash |

::: note Groovy Transformer Removal
To maintain a single static binary with zero JVM dependency, Groovy script transformers are not included in the Go engine. Express complex business transformations in source SQL (`querySql` / `where`) or downstream warehouse models.
:::
