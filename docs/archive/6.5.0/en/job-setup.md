# Job Configuration

An Addax synchronization job is defined by a JSON file with the following top-level structure:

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

Under the root `job` object:

- `setting`: Optional runtime controls such as concurrency (`channel`), speed limits, and dirty-record thresholds.
- `content`: Defines the data pipeline:
  - `reader`: Required source plugin configuration.
  - `writer`: Required destination plugin configuration.
  - `transformer`: Optional in-flight transformation rules. See [Transformer](transformer).

::: tip Master branch JSON convention
On the `master` branch, both `content` and plugin `connection` blocks are unified as JSON objects `{}` rather than single-element arrays `[]`.
:::

## Reader Configuration

While parameters vary by plugin, relational database readers share a common structure:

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

`name` uniquely identifies the reader plugin. See [Plugins Overview](plugins) and individual reader docs for plugin-specific options.

## Writer Configuration

A typical relational writer configuration looks like:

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

`name` uniquely identifies the writer plugin. See [Plugins Overview](plugins) and individual writer docs for plugin-specific options.

## Setting Configuration

The `setting` block controls concurrency, throttling, and error tolerance:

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

Controls throughput and parallelism:

| Parameter | Description |
| --- | --- |
| `speed.byte` | Byte-rate limit in bytes per second (Bps) to avoid saturating network bandwidth; `-1` means unlimited. |
| `speed.record` | Record-rate limit per second (used alongside `speed.byte`); `-1` means unlimited. |
| `speed.channel` | Number of parallel channels (total Tasks). TaskGroups are computed from `speed.channel / taskGroup.channel` in `conf/core.json`. |

### errorLimit

Controls how dirty records (write/conversion errors) affect job success:

| Parameter | Description |
| --- | --- |
| `errorLimit.record` | Maximum allowed error records before the job fails. |
| `errorLimit.percentage` | Maximum allowed error ratio (e.g., `0.02` for 2%) before the job fails. |

::: note
Default values for these options live in `conf/core.json` and apply globally unless overridden in the job JSON.
:::

## Core Configuration

`core` is a sibling of `job` that overrides global settings from `conf/core.json` for a single run:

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

- `speed.byte`: Byte-rate limit per second (`-1` for unlimited)
- `speed.record`: Record-rate limit per second (`-1` for unlimited)
- `flowControlInterval`: Flow-control check interval in milliseconds
- `capacity`: Maximum number of queued records per channel
- `byteCapacity`: Byte capacity of the channel

::: warning Single record size cannot exceed byteCapacity
A record (including binary columns) larger than `byteCapacity` cannot enter the channel. The task fails with `OVER_LIMIT_ERROR` naming this option rather than silently dropping the record. Increase it deliberately, as memory is held per queued record.
:::

## Variable Substitution

Use `${var}` placeholders in your JSON and supply values via `bin/addax.sh -p` (see [Command Line](commandline)):

```json
{
  "reader": {
    "name": "mysqlreader",
    "parameter": {
      "username": "${username}",
      "password": "${password}",
      "column": ["*"],
      "connection": {
        "jdbcUrl": "jdbc:mysql://${host}:3306/${database}",
        "table": ["users"]
      }
    }
  }
}
```

For plugin-specific options, refer to the [Plugins Overview](plugins) and the reader and writer sections.
