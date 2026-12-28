# Command Line

This page documents [addax.sh](https://github.com/wgzhao/Addax/blob/master/core/src/main/bin/addax.sh), located under the `bin` directory of your Addax installation.

## Basic Usage

```bash
bin/addax.sh <job_file>
```

`<job_file>` is a JSON job configuration file describing the reader, writer, and optional settings/transformers.

## Options

`addax.sh` supports the following options:

- `-h`, `--help`: Show help information and exit.
- `-v`, `--version`: Show the Addax version and exit.
- `-l`, `--log`: Specify the log directory or path (defaults to `$ADDAX_HOME/log`).
- `-d`, `--debug`: Enable remote JVM debugging; see [Debugging](debug).
- `-L`, `--log-level`: Set the log level (`DEBUG`, `INFO`, `WARN`, `ERROR`; default is `INFO`).
- `-j`, `--jvm`: Pass custom JVM options (for example, `-j "-Xms1g -Xmx4g"`).
- `-p`, `--params`: Pass runtime parameters for `${param}` placeholder substitution in the job file.

### Using `-p` / `--params`

Use `-p` (`--params`) to inject runtime values into `${param}` placeholders so a single job template can be reused across environments or business dates.

Example job template:

```json
{
  "job": {
    "setting": {
      "speed": {
        "channel": 2
      }
    },
    "content": {
      "reader": {
        "name": "mysqlreader",
        "parameter": {
          "username": "${username}",
          "password": "${password}",
          "column": ["*"],
          "connection": {
            "jdbcUrl": "jdbc:mysql://${host}:3306/${db}",
            "table": ["${table}"]
          }
        }
      },
      "writer": {
        "name": "mysqlwriter",
        "parameter": {
          "username": "${username}",
          "password": "${password}",
          "column": ["*"],
          "connection": {
            "jdbcUrl": "jdbc:mysql://${target_host}:3306/${db}",
            "table": ["${table}"]
          }
        }
      }
    }
  }
}
```

Pass the values at runtime:

```bash
bin/addax.sh job/test.json -p "-Dusername=root -Dpassword=123456 -Dhost=10.0.0.1 -Dtarget_host=10.0.0.2 -Ddb=ods -Dtable=users"
```

Date placeholders (`${curr_*}`, `${biz_*}`) are no longer injected implicitly by `addax.sh`, because hard-coding `biz_*` to "yesterday" does not fit trading calendars or backfills. Provide them explicitly from your scheduler instead:

- When orchestrated by [addax-admin](https://github.com/wgzhao/addax-admin), the scheduler populates these variables for each job's business date (including backfills).
- When running `addax.sh` directly, pass them via `-p`:

```bash
bin/addax.sh job/test.json -p "-Dbiz_date_short=20250716 -Dcurr_date_short=20250717"
```

Any placeholder that is not supplied remains literal (for example, `${biz_date_short}`).
