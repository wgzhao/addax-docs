# 源码调试与测试

Addax `next` 分支为标准 Go 项目，无需复杂的 Maven 多模块构建或远程 JVM 挂载，可直接使用 Go 工具链进行本地编译、断点调试与性能剖析。

## 1. 环境准备

- Go 1.24+
- （可选，仅调试共享 JDBC Bridge 时需要）JDK 17+

```bash
git clone -b next https://github.com/wgzhao/Addax.git
cd Addax
go test ./...
```

---

## 2. 使用 `-L debug` 排查运行时问题

在大多数线上或测试环境排查中，开启 `DEBUG` 日志即可定位分片、Schema、连接与耗时瓶颈：

```bash
go run ./cmd/addax -L debug --no-log-file job/your_job.json
```

`DEBUG` 日志会输出：
- 完整列 Schema（名称与内部 `DataType`）；
- 每个 `Split` 的 ID 与完整 JSON Payload（例如 RDBMS 分片 SQL 与边界）；
- 内存池槽位 `poolSlots`、并发 Worker 数与 Writer `Prepare` 耗时；
- 每个分片的开始、完成行数、字节数与耗时。

---

## 3. IDE 断点调试（GoLand / VS Code）

在 VS Code（安装官方 Go 扩展与 `dlv`）中创建 `.vscode/launch.json`：

```json
{
  "version": "0.2.0",
  "configurations": [
    {
      "name": "Debug Addax Job",
      "type": "go",
      "request": "launch",
      "mode": "debug",
      "program": "${workspaceFolder}/cmd/addax",
      "args": ["-L", "debug", "--no-log-file", "${workspaceFolder}/job/job.json"]
    }
  ]
}
```

---

## 4. 单元测试与竞态检测

```bash
# 运行全部单元测试
go test ./...

# 开启 Go 竞态检测（推荐每次改动后执行）
go test -race ./...

# 单独运行指定插件或核心包测试
go test -v -race ./internal/engine/...
go test -v -race ./internal/fileformat/...
go test -v -race ./internal/plugins/hdfs/...

# 执行完整本地检查（gofmt + go vet + go test -race）
make check
```

---

## 5. 静态交叉编译

验证提交不破坏纯静态构建约束：

```bash
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -o bin/addax-linux ./cmd/addax
```
