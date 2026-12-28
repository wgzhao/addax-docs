# Data Transformation

## Transformer Definition

During data synchronization and transmission, users may have customized requirements for data processing, such as trimming columns or transforming column values. This can be achieved through the T (Transformer) process in ETL. Addax includes a Transformer module that allows for flexible data transformation by defining a series of UDFs (User-Defined Functions).

## Execution Model

```mermaid
graph LR
source(("source"))
subgraph fr["Addax Framework"]
direction LR
Reader ==> Transformer ==>Writer
end
target(("target"))
source ==> fr ==> target
```

## Configuration

The built-in functions accept named parameters (recommended):

```json
{
  "transformer": [
    {
      "name": "dx_substr",
      "parameter": { "idx": 1, "pos": 0, "length": 3 }
    }
  ]
}
```

Earlier versions used positional parameters:

```json
{
  "transformer": [
    {
      "name": "dx_substr",
      "parameter": { "columnIndex": 1, "paras": ["0", "3"] }
    }
  ]
}
```

The positional form is still accepted, but it is deprecated. Addax logs a warning for it, and it may be removed in a future release; migrate to named parameters.

## UDF Functions

### dx_substr

`dx_substr(idx, pos, length) -> str`

**Parameters**

- `idx`: The index of the field in the record.
- `pos`: The starting position within the field's value.
- `length`: The length of the target substring.

**Returns:** A substring of the specified length from the specified starting position (inclusive). An exception is thrown if the starting position is invalid. If the field is null, it is returned directly (i.e., this transformer does not process it).

### dx_pad

`dx_pad(idx, flag, length, chr)`

**Parameters**

- `idx`: The index of the field in the record.
- `flag`: "l" or "r", indicating whether to pad at the beginning (left) or the end (right).
- `length`: The target length of the field.
- `chr`: The character to use for padding. It must not be empty.

**Returns:** If the source string's length is less than the target length, it returns the string after padding. If it's longer, it is truncated (always from the right). If the field is null, it is converted to an empty string before padding.

**Examples:**

- `dx_pad(1, "l", "4", "A")`: If `column 1`'s value is `xyz`, the transformed value is `Axyz`. If the value is `xyzzzzz`, it becomes `xyzz`.
- `dx_pad(1, "r", "4", "A")`: If `column 1`'s value is `xyz`, the transformed value is `xyzA`. If the value is `xyzzzzz`, it becomes `xyzz`.

### dx_replace

`dx_replace(idx, pos, length, str) -> str`

**Parameters**

- `idx`: The index of the field in the record.
- `pos`: The starting position within the field's value.
- `length`: The length of the substring to be replaced.
- `str`: The string to replace with.

**Returns:** Replaces a substring of a specified length from a specified starting position (inclusive). An exception is thrown if the starting position is invalid. If the field is null, it is returned directly (i.e., this transformer does not process it).

**Examples:**

- `dx_replace(1, "2", "4", "****")`: If `column 1`'s value is `addaxTest`, it is transformed to `ad****est`.
- `dx_replace(1, "5", "10", "****")`: If `column 1`'s value is `addaxTest`, it is transformed to `addax****`.

### dx_filter

`dx_filter(idx, operator, expr) -> str`

**Parameters:**

- `idx`: The index of the field in the record.
- `operator`: The operator. Supported operators are `like`, `not like`, `>`, `=`, `==`, `<`, `>=`, `!=`, `<=`.
- `expr`: A regular expression (Java-style) or a value.

**Returns:**

- If the condition is met, it returns `null`, which filters out the entire row. If the condition is not met, the row is kept.
- `like` and `not like`: The field is converted to a string and then fully matched against the target regular expression.
- `>`, `=`, `<`, `>=`, `!=`, `<=`: Comparison is performed based on the data type. Numeric types are compared by value; string and boolean types are compared lexicographically.
- If the target field is `null`, it will satisfy the `= null` filter condition and be filtered out. For the `!= null` condition, `null` does not satisfy the filter condition and is not filtered. For `like`, if the field is `null`, it is not filtered.

**Examples:**

- `dx_filter(1, "like", "dataTest")`
- `dx_filter(1, ">=", "10")`

Compound filters (i.e., conditions involving multiple fields) are not currently supported as the function parameters would be too complex for users.

### dx_map

`dx_map(idx, operator, value)`

Applies an arithmetic operation to the specified column.

**Parameters**

- `idx`: The index of the field in the record.
- `operator`: The operator. Supported operators are `+`, `-`, `*`, `/`, `%`, `^`.
- `value`: The numeric operand.

**Returns:** The result is written back to the column as a string. A null field is returned unchanged. Division keeps the number of decimal places of the field value, or 2 places when it has none.

**Example**

```json
{
  "name": "dx_map",
  "parameter": { "idx": 2, "operator": "^", "value": 2 }
}
```

### dx_null_to_default

`dx_null_to_default(column)`

Replaces nulls with type-appropriate defaults, which is useful for writers that cannot handle nulls (for example some NoSQL targets).

**Parameters**

- `column`: An array of `{name, type}` objects in the same order as the writer column configuration.

**Returns:** Null string/date/JSON values become `""`, integer types become `0`, floating point types become `0.0`, boolean types become `false`, and binary types become an empty byte array. Non-null values are left unchanged.

**Example**

```json
{
  "name": "dx_null_to_default",
  "parameter": {
    "column": [
      { "name": "id", "type": "string" },
      { "name": "amount", "type": "double" },
      { "name": "count", "type": "long" }
    ]
  }
}
```

::: important
This transformer generates defaults only from the types declared in `column`; it does not read the writer configuration. Keep the column order and types in sync with the writer.
:::

### dx_groovy

`dx_groovy(code, package) -> record`

**Parameters**

- `code`: Code that conforms to Groovy syntax.
- `package`: `extraPackage`, which can be a list or empty.

**Returns**

A `Record` data type.

::: note Constraints
- `dx_groovy` can only be called once per transformer configuration. Multiple calls are not allowed.
- The `groovy code` supports packages from `java.lang` and `java.util`. Objects that can be directly referenced include `record` and various column types under `element` (BoolColumn.class, BytesColumn.class, DateColumn.class, DoubleColumn.class, LongColumn.class, StringColumn.class). Other packages are not supported by default. If you need to use other packages, you can set `extraPackage`. Note that `extraPackage` does not support third-party JARs.
- In the `groovy code`, you must return the updated `Record` (e.g., `record.setColumn(columnIndex, new StringColumn(newValue));`) or `null`. Returning `null` filters out the current row.
:::

**Examples:**

Groovy implementation of `subStr`:

```java
String code="Column column = record.getColumn(1);\n"+
" String oriValue = column.asString();\n"+
" String newValue = oriValue.substring(0, 3);\n"+
" record.setColumn(1, new StringColumn(newValue));\n"+
" return record;";
```

Groovy implementation of `replace`:

```java
String code2="Column column = record.getColumn(1);\n"+
" String oriValue = column.asString();\n"+
" String newValue = \"\*\*\*\*\" + oriValue.substring(3, oriValue.length());\n"+
" record.setColumn(1, new StringColumn(newValue));\n"+
" return record;";
```

Groovy implementation of `pad`:

```java
String code3="Column column = record.getColumn(1);\n"+
" String oriValue = column.asString();\n"+
" String padString = \"12345\";\n"+
" String finalPad = \"\";\n"+
" int NeedLength = 8 - oriValue.length();\n"+
" while (NeedLength > 0) {\n"+
"\n"+
" if (NeedLength >= padString.length()) {\n"+
" finalPad += padString;\n"+
" NeedLength -= padString.length();\n"+
" } else {\n"+
" finalPad += padString.substring(0, NeedLength);\n"+
" NeedLength = 0;\n"+
" }\n"+
" }\n"+
" String newValue= finalPad + oriValue;\n"+
" record.setColumn(1, new StringColumn(newValue));\n"+
" return record;";
```

Starting from version `4.1.2`, `dx_groovy` supports loading Groovy code from an external file. The file is read relative to the `$ADDAX_HOME` directory, which is the installation directory of Addax.

For example, to implement `subStr`, you can create a file `job/substr.groovy` with the following content:

```groovy
Column column = record.getColumn(1)
String oriValue = column.asString()
String newValue = oriValue.substring(0, 3)
record.setColumn(1, new StringColumn(newValue))
return record
```

Then, define it in the `job` file like this:

```json
{
  "transformer": [
    {
      "name": "dx_groovy",
      "parameter": {
        "codeFile": "job/substr.groovy"
      }
    }
  ]
}
```

You can also specify an absolute path for the file.

## Job Definition

In this example, four UDFs are configured.

<<<@/public/assets/jobs/udfdemo.json

## Custom Functions

If the built-in functions do not meet your data transformation requirements, you can write code that conforms to Groovy specifications within the `transformer`. Here is a complete example:

<<<@/public/assets/jobs/groovydemo.json

The `transformer` code above modifies the first two fields of each record. It adds the prefix `Header_` to the first string field and doubles the value of the second integer field. The execution result is as follows:

::: details Sample output
<<<@/public/assets/output/groovydemo.txt
:::

## Metrics and Dirty Data

The Transform process involves data conversion, which may increase or decrease the amount of data. Therefore, precise metrics are needed, including:

- Number of input records and bytes for the Transform.
- Number of output records and bytes from the Transform.
- Number of dirty data records and bytes from the Transform.
- If there are multiple Transforms, and one of them generates dirty data, subsequent transforms will not be executed for that record, and it will be directly counted as dirty data.
- Currently, only overall metrics for all Transforms are provided (success, failure, filtered counts, and time consumed by the transform).

The metrics displayed during the process are defined as follows:

```shell
Total 1000000 records, 22000000 bytes | Transform 100000 records(in), 10000 records(out) | Speed 2.10MB/s, 100000 records/s | Error 0 records, 0 bytes | Percentage 100.00%
```

::: note
This mainly records the input and output of the transformation, which requires monitoring changes in the number of data records.
:::

The final job metrics are displayed as follows:

```shell
Job start  at             : 2025-07-23 09:08:26
Job end    at             : 2025-07-23 09:08:29
Job took secs             :                  3s
Average   bps             :              110B/s
Average   rps             :              3rec/s
Number of rec             :                  10
Failed record             :                   0
Transformer success rec   :                  10
Transformer failed  rec   :                   0
Transformer filter  rec   :                   0
```

::: note
This mainly records the input and output of the transformation, which requires monitoring changes in the number of data records. `Transformer success` counts only the records that pass all transforms and are written out; filtered records are counted in `filter`, so success plus filter plus failed equals the number of input records.
:::
