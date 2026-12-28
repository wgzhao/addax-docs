# DBF Writer

DBF Writer provides writing DBF-like format to one or more table files in local file system.

## Configuration Example

<<<@/public/assets/jobs/dbfwriter.json

## Parameters

| Configuration | Required | Data Type   | Default Value | Description                                                                             |
| :------------ | :------: | ----------- | ------------- | --------------------------------------------------------------------------------------- |
| path          |   Yes    | string      | None          | File directory, note this is a folder, not a file                                       |
| column        |   Yes    | `list<map>` | None          | Collection of columns to be synchronized in configured table, see example configuration |
| fileName      |   Yes    | string      | None          | Name of file to write                                                                   |
| writeMode     |   Yes    | string      | None          | Data cleanup processing mode before writing, see description below                      |
| encoding      |    No    | string      | UTF-8         | File encoding, such as `GBK`, `UTF-8`                                                   |
| nullFormat    |    No    | string      | `\N`          | Define which string can represent null                                                  |
| dateFormat    |    No    | string      | None          | Format when date type data is serialized to file, e.g. `"yyyy-MM-dd"`                   |

### writeMode

Data cleanup processing mode before writing:

- truncate: Clean all files with `fileName` prefix under directory before writing
- append: No processing before writing, write directly using `filename` and ensure no filename conflicts
- nonConflict: If there are files with `fileName` prefix under directory, report error directly

## Type Conversion

Currently this plugin supports the following write types and corresponding relationships:

| XBase Type     | XBase Symbol | Java Type used in JavaDBF |
| -------------- | ------------ | ------------------------- |
| Character      | C            | java.lang.String          |
| Numeric        | N            | java.math.BigDecimal      |
| Floating Point | F            | java.math.BigDecimal      |
| Logical        | L            | java.lang.Boolean         |
| Date           | D            | java.util.Date            |

Where:

- numeric means the local file uses a numeric representation, for example `19901219`, with `0` decimal places.
- logical means the local file text uses a Boolean representation, for example `true` or `false`.
- Date means the local file text uses a Date representation, for example `2014-12-31`; Date is the Java `Date` type.

::: note Library limitation on historical dates (1582-10-05 to 1582-10-14)
The underlying `JavaDBF` library only accepts `java.util.Date` for `Date (D)` fields and formats values using a hybrid Julian/Gregorian `GregorianCalendar`. As a result, dates in the Gregorian cutover gap (`1582-10-05` through `1582-10-14`) are shifted forward by 10 days (for example, `1582-10-10` is written as `15821020`). Non-gap pre-1582 dates (`1500-02-28`, `0001-01-01`) and all dates from `1582-10-15` onward are unaffected. This is an upstream `JavaDBF` limitation and will be resolved once the library adds proleptic Gregorian / `LocalDate` support.
:::
