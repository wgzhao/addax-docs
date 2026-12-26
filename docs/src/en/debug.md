# Debugging & Testing

Addax (`next`) is a standard Go module that builds, tests, and debugs natively with the Go toolchain.

## 1. Runtime Diagnostics (`-L debug`)

```bash
go run ./cmd/addax -L debug --no-log-file job/your_job.json
```

`DEBUG` output includes full column schemas, split IDs and payloads, batch pool sizing, writer prepare time, and per-split row/byte/latency metrics.

## 2. Tests & Race Detection

```bash
# Run all unit tests
go test ./...

# Run with the Go race detector
go test -race ./...

# Full local check (gofmt + go vet + go test -race)
make check

# Verify static Linux amd64 cross-compilation
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -o bin/addax-linux ./cmd/addax
```
