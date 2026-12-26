# 日志与统计报告

Addax 在执行作业时会同时将结构化日志输出到**终端（stderr）**并自动落盘至 **`log/` 目录**，兼顾交互式排查与运维审计。

## 1. 日志落盘规则

- **默认目录**：
  - 安装目录结构（`<addax_home>/bin/addax`）自动落盘到 `<addax_home>/log/`；
  - 独立运行单二进制时落盘到当前工作目录 `./log/`。
- **自定义目录**：通过 `--log-dir <dir>` 或环境变量 `ADDAX_LOG_DIR` 指定；传入 `--no-log-file` 或 `--log-dir=none` 关闭落盘。
- **文件命名**：`addax_<jobName>_<YYYYMMDD_HHMMSS>_<pid>.log`，单机并发运行上百个任务时天然隔离、绝不互相覆盖。

---

## 2. 日志级别控制

通过 `-L` / `--log-level`（或环境变量 `ADDAX_LOG_LEVEL`）控制输出详细程度：

| 级别 | 说明 |
| --- | --- |
| `debug` | 输出完整排查信息：列 Schema 明细、每个 Split 的 ID 与 Payload、内存池槽位、Writer `Prepare` 耗时、单 Split 启停与行数耗时 |
| `info` | **默认级别**。输出版本 Banner、脱敏作业配置、启动摘要、分片规划、周期进度汇报与最终统计表 |
| `warn` | 仅输出告警与错误 |
| `error` | 仅输出错误信息 |
| `off` | 关闭常规运行日志 |

```bash
# 排查分片或类型转换问题时开启 debug
addax -L debug job/orders.json

# 兼容旧脚本
bin/addax.sh -L debug job/orders.json
```

---

## 3. 输出结构与统计报告

每次运行在 `info` 级别下依次输出：

1. **版本 Banner**：Addax ASCII 标识与版本号；
2. **脱敏作业配置**：自动遮蔽 `password`、`secret`、`token`、`accessKey` 等字段后的最终解析 JSON；
3. **运行期摘要**：作业 ID、读写插件、并发通道、分片规划与周期性进度汇报（间隔由 `reportInterval` 或 `--report-interval` 控制）；
4. **最终统计表**：兼容既有统计解析脚本的标准 8 项指标（并在其上方附带分片与 Go 内存/GC 概况）：

```text
2026-12-26 16:41:10.640 INFO  summary    - 
Splits                    :  16 (exec=16 skip=0)
Memory (heap/sys)         : 10.08MB/21.96MB (gc=3)
Job start  at             : 2026-12-26 16:41:10
Job end    at             : 2026-12-26 16:41:10
Job took secs             :              0.052s
Total   bytes             :            79995904
Average   bps             :         1480.01MB/s
Average   rps             :       19399364rec/s
Number of rec             :             1000000
Failed record             :                   0
```

| 指标 | 说明 |
| --- | --- |
| `Splits` | 总分片数、本次执行分片数（`exec`）与断点续传跳过分片数（`skip`） |
| `Memory (heap/sys)` | Go 运行时堆内存 / 进程向操作系统申请内存 / GC 次数 |
| `Job start at` / `Job end at` | 作业开始与结束时间 |
| `Job took secs` | 作业总耗时（毫秒精度） |
| `Total bytes` | 传输总字节数 |
| `Average bps` | 平均字节吞吐率（MB/s） |
| `Average rps` | 平均记录吞吐率（rec/s） |
| `Number of rec` | 成功传输总记录数 |
| `Failed record` | 脏数据 / 失败记录数（默认 Fail-Fast 为 `0`） |
