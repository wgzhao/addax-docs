# Go Plugin Development

Plugins in Addax (`next`) are compiled directly into the single static Go binary via `internal/spi` and transfer columnar batches through `internal/columnar`.

## 1. SPI Interfaces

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

### `spi.Writer` & `spi.SplitWriter`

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

## 2. Registering a Plugin

Register in your package's `init()` and blank-import the package in `cmd/addax/plugins.go`:

```go
func init() {
    spi.RegisterReader("myreader", func() spi.Reader { return &Reader{} })
    spi.RegisterWriter("mywriter", func() spi.Writer { return &Writer{} })
}
```

## 3. Engineering Constraints

- Maintain `CGO_ENABLED=0` static cross-compilation; route proprietary JDBC drivers through `internal/plugins/jdbcbridge`.
- Reuse `columnar.Batch` via `pool.Acquire(ctx)` and always call `pool.Release(batch)` on error paths before `sink.Send` succeeds.
- Produce deterministic `Plan(concurrency)` splits so `--resume` remains idempotent.
- Store all temporal values as UTC `int64` microseconds (`UnixMicro`) without relying on `time.Local`.
- Never swallow errors silently; default behavior is Fail-Fast.
