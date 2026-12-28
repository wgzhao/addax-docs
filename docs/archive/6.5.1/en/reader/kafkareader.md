# Kafka Reader

Kafka Reader plugin implements the functionality of reading JSON format messages from Kafka queues. This plugin was introduced in version `4.0.10`.

## Example

The following configuration demonstrates how to read from specified topics in Kafka and output to terminal.

### Create Task File

First create a task file `kafka2stream.json`, with the following content:

<<<@/public/assets/jobs/kafka2stream.json

### Run

Execute the `bin/addax.sh kafka2stream.json` command.

## Parameters

| Configuration   | Required | Data Type | Default Value | Description                                                                                                             |
| :-------------- | :------: | --------- | ------------- | ----------------------------------------------------------------------------------------------------------------------- |
| brokerList      |   Yes    | string    | None          | Broker configuration for connecting to kafka service, like `localhost:9092`, multiple brokers separated by commas (`,`) |
| topic           |   Yes    | string    | None          | Topic to read from                                                                                                       |
| column          |   Yes    | list      | None          | Collection of column names to be synchronized in the configured table, detailed below                                   |
| missingKeyValue |    No    | string    | None          | What value to fill when field does not exist, detailed below                                                            |
| properties      |    No    | map       | None          | Other kafka connection parameters to be set                                                                             |

### column

`column` is used to specify the keys to read from JSON messages. If set to `*`, it means reading all keys in the message. Note that in this case, the output will not be sorted, meaning the output order of keys for each record is not guaranteed to be consistent.

You can also specify keys to read, for example:

```json
{
  "column": ["col1", "col2", "col3"]
}
```

This way, the plugin will try to read the corresponding keys in the given order. If a key to be read does not exist in a message, the plugin will report an error and exit. If you want it not to exit, you can set `missingKeyValue`, which represents the value to fill when the key to be read does not exist.

Additionally, the plugin will automatically guess the type of the key value being read. If the type cannot be guessed, it will be treated as String type.

## Limitations

::: warning Protocol and Version Compatibility Change
Starting with releases after Addax `6.5.1`, the bundled `kafka-clients` library was upgraded to `4.2.2` (fixing CVE-2026-111108 and CVE-2026-111115). Under Apache Kafka 4.x protocol cleanup (KIP-896, which removes legacy wire protocol versions such as `Fetch` v0–v3 and `ListOffsets` v0), **Kafka Broker `2.1` or later is required**. Kafka `0.10` / `0.11` / `1.x` / `2.0` clusters are no longer supported; stay on Addax `6.5.1` or earlier if you must read from older brokers. `group.protocol` remains `classic` by default, so Kafka `2.1` through `4.x` brokers are supported.
:::

1. Only supports Kafka `2.1` and above (Addax `6.5.1` and earlier shipped `kafka-clients 3.x` for older protocol versions)
2. Currently does not support kafka services with `kerberos` authentication enabled
