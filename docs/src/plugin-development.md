# Go 插件开发指南

Addax Go 引擎的插件直接编译进主二进制，无需额外的插件描述文件或类加载隔离。所有插件遵循 `internal/spi` 中定义的精简接口，并与 `internal/columnar` 的列式批数据模型配合工作。

## 1. 目录结构

```text
internal/
├── spi/
│   └── spi.go               # Reader / Writer / SplitWriter / BatchSink 接口与注册表
├── columnar/
│   ├── batch.go             # 列式 Batch 与 ColumnVector
│   └── pool.go              # 有界内存池 BoundedPool
└── plugins/
    └── <yourplugin>/
        ├── reader.go        # 实现 spi.Reader 并 init() 注册
        ├── writer.go        # 实现 spi.Writer + spi.SplitWriter 并 init() 注册
        └── plugin_test.go   # 单元测试
```

---

## 2. 核心 SPI 接口

### `spi.Reader`

```go
type Reader interface {
    Init(raw json.RawMessage) error
    Schema() *columnar.Schema
    Plan(concurrency int) ([]Split, error)
    ReadSplit(ctx context.Context, split Split, pool *columnar.BoundedPool, sink BatchSink) error
    Close() error
}
```

- `Init`：解析作业 `parameter` JSON，完成连接校验与 Schema 探测。
- `Schema`：返回列定义（`[]columnar.Field`），明确区分 `TypeDate`、`TypeTimestamp` 与 `TypeTimestampTZ`。
- `Plan`：产出**确定性**的 `[]spi.Split`（相同输入应生成相同顺序与 `ID`，以保证 `--resume` 断点续传幂等）。
- `ReadSplit`：从 `pool.Acquire(ctx)` 借用 `Batch`，按列填充数据，调用 `batch.RecomputeBytes()` 后通过 `sink.Send(ctx, batch)` 下发；发送失败时务必 `pool.Release(batch)` 避免槽位泄漏。

### `spi.Writer` 与 `spi.SplitWriter`

```go
type Writer interface {
    Init(raw json.RawMessage, jobID string) error
    Prepare(ctx context.Context, schema *columnar.Schema) error
    OpenSplit(ctx context.Context, splitID string) (SplitWriter, error)
    CommitJob(ctx context.Context, splitIDs []string) error
    Close() error
}

type SplitWriter interface {
    WriteBatch(ctx context.Context, batch *columnar.Batch) error
    Commit(ctx context.Context) error
    Abort(ctx context.Context) error
}
```

- `Prepare`：执行建表、`preSql` 或创建 staging 临时目录。
- `OpenSplit`：为每个分片返回独立的 `SplitWriter`（并发安全，不同分片由不同协程并行写入）。
- `Commit` / `Abort`：单分片原子提交或回滚。
- `CommitJob`：所有分片完成后执行最终提交（例如将 staging 文件原子 `rename` 到目标目录或执行 `postSql`）。

---

## 3. 注册插件

1. 在插件包的 `init()` 中调用注册函数：

```go
func init() {
    spi.RegisterReader("myreader", func() spi.Reader { return &Reader{} })
    spi.RegisterWriter("mywriter", func() spi.Writer { return &Writer{} })
}
```

2. 在 `cmd/addax/plugins.go` 中添加匿名导入，使插件随主二进制编译：

```go
_ "github.com/wgzhao/addax/internal/plugins/myplugin"
```

---

## 4. 开发约束清单

- **纯静态优先**：依赖库必须支持 `CGO_ENABLED=0` 交叉编译；若数据源强依赖厂商 JDBC/CGO，请接入 `internal/plugins/jdbcbridge`。
- **列式复用与零泄漏**：禁止在热路径按行构造 `map[string]any`；所有从 `pool.Acquire` 借出的 `Batch` 必须要么成功 `sink.Send`，要么在错误分支调用 `pool.Release`。
- **统一 UTC 微秒时间**：时间列均以 `int64` 微秒（`time.UnixMicro`）存储并以 `.UTC()` 读写，禁止依赖宿主机 `time.Local`。
- **默认 Fail-Fast**：禁止静默忽略错误，所有 I/O 与类型转换错误均须显式返回。
- **验证命令**：

```bash
gofmt -l cmd internal
go vet ./...
go test -race ./internal/plugins/<yourplugin>/...
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -o bin/addax-linux ./cmd/addax
```
