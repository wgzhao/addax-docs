# 共享 JDBC Bridge（长尾数据源接入）

Addax Go 引擎的主二进制保持 `CGO_ENABLED=0` 纯静态编译，对于达梦（DM）、人大金仓（Kingbase）、OceanBase 专有特性、IBM DB2、Sybase、SAP HANA 等强依赖厂商专有 JDBC 驱动的数据源，Addax 提供零外部依赖的共享守护进程 **`addax-jdbc-bridge`**。

## 为什么采用共享单 JVM 架构

如果每个并发采集作业各起一个 JVM，单机 50 个任务就会消耗 25 GB 以上内存；采用共享 `addax-jdbc-bridge` 后：

- **单机仅需一个常驻 JVM**，数十个并发 Go `addax` 进程通过本地 HTTP/TCP 复用同一守护进程；
- **分数据源有界连接池 + 限流**：按 `(jdbcUrl, driverClass, username)` 维护公平有界连接池，防止并发任务打爆目标数据库会话数；
- **按需自动拉起 + 空闲自动退出**：本地运行时无需手动预启，空闲超时后自动退出释放内存。

```mermaid
flowchart LR
    G1["addax (DM 任务 1)"] --> B
    G2["addax (金仓任务 2)"] --> B
    G3["addax (DB2 任务 N)"] --> B
    subgraph B["addax-jdbc-bridge (单 JVM, JDK 8+)"]
        P1["有界连接池 (DM)"]
        P2["有界连接池 (Kingbase)"]
        P3["有界连接池 (DB2)"]
    end
    P1 --> DM["达梦 DM"]
    P2 --> KB["人大金仓"]
    P3 --> DB2["IBM DB2"]
```

---

## 透明路由的插件名称

以下插件名称已内置注册并自动路由至 `addax-jdbc-bridge`：

| 数据源               | Reader                             | Writer                             |
| -------------------- | ---------------------------------- | ---------------------------------- |
| 通用 JDBC            | `jdbcbridgereader` / `rdbmsreader` | `jdbcbridgewriter` / `rdbmswriter` |
| 达梦（DM）           | `dmreader`                         | `dmwriter`                         |
| 人大金仓（Kingbase） | `kingbasereader`                   | `kingbasewriter`                   |
| OceanBase            | `oceanbasereader`                  | `oceanbasewriter`                  |
| IBM DB2              | `db2reader`                        | `db2writer`                        |
| SAP HANA             | `hanareader`                       | `hanawriter`                       |
| Sybase               | `sybasereader`                     | `sybasewriter`                     |

---

## 快速配置

### 1. 放置厂商 JDBC 驱动 JAR

将对应数据库的官方 JDBC 驱动放入 `bridge/jdbc-bridge/drivers/` 目录（或通过 `ADDAX_JDBC_DRIVERS_DIR` 指定）：

```bash
mkdir -p bridge/jdbc-bridge/drivers
cp /path/to/DmJdbcDriver18.jar bridge/jdbc-bridge/drivers/
```

### 2. 运行模式

#### 模式 A：按需自动拉起（推荐，零运维）

当 `bridgeEndpoint` 指向本机（默认 `http://127.0.0.1:17654`）且服务未启动时，`addax` 会通过跨进程锁文件确保并发任务仅拉起一个共享守护进程，并默认配置 `--idle-exit-sec 600`（10 分钟无请求自动退出）。

如需关闭自动拉起，可在插件参数中设置 `"autoStartBridge": false` 或设置环境变量 `ADDAX_JDBC_BRIDGE_AUTOSTART=0`。

#### 模式 B：手动常驻启动（JDK 8+，零外部依赖）

```bash
cd bridge/jdbc-bridge
nohup java -jar addax-jdbc-bridge.jar \
  --host 127.0.0.1 \
  --port 17654 \
  --drivers-dir ./drivers \
  --max-pool-size 16 \
  --max-total-conns 64 \
  --acquire-timeout-ms 30000 \
  --idle-timeout-sec 300 \
  --idle-exit-sec 0 \
  >/tmp/addax-jdbc-bridge.log 2>&1 </dev/null &
```

查看运行状态与实时连接池指标：

```bash
curl http://127.0.0.1:17654/health
# {"status":"ok","activeConns":2,"idleConns":4,"pools":2,"maxPoolSize":16,"maxTotalConns":64}
```

#### CLI 启动参数

| 参数                   | 默认值      | 说明                                                                |
| ---------------------- | ----------- | ------------------------------------------------------------------- |
| `--host`               | `127.0.0.1` | 监听地址（如需跨机访问可设为 `0.0.0.0`）                            |
| `--port`               | `17654`     | 监听端口                                                            |
| `--drivers-dir`        | `./drivers` | JDBC 驱动 JAR 目录                                                  |
| `--max-pool-size`      | `16`        | 单个数据源 `(jdbcUrl, driverClass, username)` 最大连接数            |
| `--max-total-conns`    | `64`        | 整个 Bridge 进程全局最大连接数                                      |
| `--acquire-timeout-ms` | `30000`     | 获取连接超时时间（毫秒），超时返回 HTTP 429 并由 Addax 自动退避重试 |
| `--idle-timeout-sec`   | `300`       | 空闲连接回收时间（秒）                                              |
| `--idle-exit-sec`      | `0`         | 无请求空闲自动退出时间（秒），`0` 表示常驻不退出                    |

---

## 作业示例（达梦 DM → PostgreSQL）

```json
{
  "job": {
    "setting": { "parallelism": 4 },
    "content": {
      "reader": {
        "name": "dmreader",
        "parameter": {
          "bridgeEndpoint": "http://127.0.0.1:17654",
          "driverClass": "dm.jdbc.driver.DmDriver",
          "username": "SYSDBA",
          "password": "${enc:YOUR_ENCRYPTED_PASSWORD}",
          "splitPk": "ID",
          "fetchSize": 1000,
          "connection": {
            "jdbcUrl": "jdbc:dm://10.0.0.10:5236",
            "table": ["T_ORDERS"]
          }
        }
      },
      "writer": {
        "name": "postgresqlwriter",
        "parameter": {
          "username": "postgres",
          "password": "${enc:YOUR_PG_PASSWORD}",
          "column": ["id", "order_no", "amount"],
          "connection": {
            "jdbcUrl": "jdbc:postgresql://10.0.0.20:5432/dw",
            "table": ["t_orders"]
          }
        }
      }
    }
  }
}
```

### Job `parameter` 专有字段

| 字段              | 必填 | 默认值                   | 说明                                                                             |
| ----------------- | :--: | ------------------------ | -------------------------------------------------------------------------------- |
| `bridgeEndpoint`  |  否  | `http://127.0.0.1:17654` | Bridge 服务地址，支持 `http://host:port` 或 `unix:///path/to.sock`               |
| `driverClass`     |  否  | 空（SPI 自动发现）       | 显式指定 JDBC Driver 类名（老驱动无 `META-INF/services/java.sql.Driver` 时必填） |
| `autoStartBridge` |  否  | `true`                   | 是否允许自动拉起本机 Bridge                                                      |

---

## 环境变量与连接池参数

| 环境变量                            | 默认值                   | 说明                                                                   |
| ----------------------------------- | ------------------------ | ---------------------------------------------------------------------- |
| `ADDAX_JDBC_BRIDGE`                 | `http://127.0.0.1:17654` | 默认 Bridge 地址（`http://host:port`）                                 |
| `ADDAX_JDBC_BRIDGE_AUTOSTART`       | `1`                      | 设为 `0`/`false` 关闭按需自动拉起                                      |
| `ADDAX_JDBC_BRIDGE_DIR`             | 自动发现                 | `AddaxJdbcBridge`（`.jar`/`.class`/`.java`）所在目录                   |
| `ADDAX_JDBC_DRIVERS_DIR`            | `<bridge_dir>/drivers`   | 厂商 JDBC JAR 目录                                                     |
| `ADDAX_JDBC_BRIDGE_MAX_POOL_SIZE`   | `16`                     | 单数据源最大并发连接数                                                 |
| `ADDAX_JDBC_BRIDGE_MAX_TOTAL_CONNS` | `64`                     | 全局最大并发连接数（超限时返回 HTTP `429`，Go 客户端自动指数退避重试） |
| `ADDAX_JDBC_BRIDGE_IDLE_EXIT_SEC`   | `600`                    | 按需拉起时的空闲自动退出时间（秒）                                     |
