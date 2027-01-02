# SQLite 部署与备份恢复

`addax-server` 默认使用纯 Go 实现的 SQLite（`modernc.org/sqlite`，开启 WAL 模式），数据文件默认位于 `./data/addax-server.db`（可通过 `--dsn`、`ADDAX_DSN` 或 `ADDAX_DATA_DIR` 指定）。

本文面向计划在生产环境使用 SQLite 作为控制面后端数据库的用户，说明适用边界、每日备份方案以及服务器故障后的迁移与恢复流程。

## 1. 适用边界与规模参考

以典型中等规模生产环境（**数十个采集源、1,000+ 张采集表、3 年历史周期**）为例：

| 表/数据 | 估算规模 | 说明 |
| --- | --- | --- |
| `datasources` / `collections` | 数千行（MB 级） | 配置元数据 |
| `executions` | 100 万–160 万行（数百 MB–1.5 GB） | 默认仅保留每表最近 **30** 条 `job_snapshot_json` 快照 |
| `execution_logs` | 数千万行（数 GB–十几 GB） | 占用空间大头，默认保留 **180** 天 |
| `failure_facts` | 十万级以内 | 默认保留 **365** 天 |

在上述规模且配合默认保留策略的情况下，单控制面 SQLite WAL 模式完全可以稳定运行，运维成本远低于独立维护 PostgreSQL。

### 使用前需了解的工程边界

1. **存储介质**：数据库文件**必须放在本地磁盘（推荐 SSD/NVMe）**，严禁放在 NFS、SMB 或其他网络文件系统上。
2. **连接与写入模式**：`addax-server` 当前以 `SetMaxOpenConns(1)` 串行化 SQLite 连接（读写共用同一条连接），并启用以下参数：
   - `PRAGMA journal_mode=WAL;`
   - `PRAGMA busy_timeout=5000;`
   - `PRAGMA foreign_keys=ON;`
   - `PRAGMA synchronous=NORMAL;`
   因此在大查询、批量日志清理或 `VACUUM INTO` 执行期间，会短暂串行阻塞其他读写请求。
3. **断电保护级别**：`synchronous=NORMAL` 在进程崩溃时不会丢失已提交数据、不会损坏库文件；但在宿主机**突然断电或内核 Panic** 的极端情况下，可能回滚最后一个尚未 checkpoint 的事务。如对极低概率的最后一条事务丢失零容忍，可评估改用 PostgreSQL。
4. **何时仍建议使用 PostgreSQL**：
   - 需要外部 BI / 报表工具高频直连元数据库执行 SQL；
   - 需要主从流复制、秒级故障自动切换；
   - 计划长期（数年以上）全量保留 `execution_logs` 不做清理。

### 相关保留策略参数

合理配置数据保留策略是控制 SQLite 体积与备份耗时的关键：

| 环境变量 / CLI 参数 | 默认值 | 自动清理时间 |
| --- | --- | --- |
| `ADDAX_SNAPSHOT_RETENTION_COUNT` / `--snapshot-retention-count` | `30`（每表/任务保留最近 30 条） | 每日 `02:40` |
| `ADDAX_LOG_RETENTION_DAYS` / `--log-retention-days` | `180` 天 | 每日 `03:15` |
| `ADDAX_FAILURE_RETENTION_DAYS` / `--failure-retention-days` | `365` 天（最小保护 `30` 天） | 每日 `03:40` |

## 2. 每日备份方案

::: danger 严禁直接复制库文件
WAL 模式下直接执行 `cp addax-server.db backup.db` 可能漏掉 `-wal` 文件中尚未 checkpoint 的数据，甚至复制出损坏的数据库文件。请始终使用 SQLite 在线一致性备份或流式备份工具。
:::

### 方案 A：每日在线一致性快照（推荐基础方案，RPO ≤ 24 小时）

由于自动清理任务集中在 `02:40`–`03:40`，建议将每日备份安排在 **`04:30`**（刚完成清理、库体积最小、业务低峰）。

创建 `/opt/addax/scripts/backup-sqlite.sh`：

```bash
#!/usr/bin/env bash
set -euo pipefail

DB="/opt/addax/data/addax-server.db"
BACKUP_DIR="/opt/addax/backups"
TS="$(date +%F)"
OUT="${BACKUP_DIR}/addax-server-${TS}.db"

mkdir -p "$BACKUP_DIR"

# 1. 在线一致性备份
# - VACUUM INTO 会输出紧凑单文件并整理碎片，但需要约等于当前库大小的临时磁盘空间
# - 若库文件较大（如 >10GB），建议替换为: sqlite3 "$DB" ".backup '${OUT}'"
sqlite3 "$DB" "VACUUM INTO '${OUT}';"

# 2. 立即校验备份文件完整性
CHECK="$(sqlite3 "$OUT" "PRAGMA quick_check;")"
if [ "$CHECK" != "ok" ]; then
  echo "ERROR: SQLite backup integrity check failed: $CHECK" >&2
  exit 1
fi

# 3. 压缩并异机上传（按实际环境启用其一）
gzip -f "$OUT"
# aws s3 cp "${OUT}.gz" "s3://your-bucket/addax-backups/"
# rsync -avz "${OUT}.gz" backup-host:/data/addax-backups/

# 4. 本地保留最近 14 天备份
find "$BACKUP_DIR" -name 'addax-server-*.db.gz' -mtime +14 -delete
```

配置 `cron`（`crontab -e`）：

```cron
30 4 * * * /opt/addax/scripts/backup-sqlite.sh >> /var/log/addax-backup.log 2>&1
```

### 方案 B：Litestream 持续 WAL 流式备份（推荐进阶，RPO 秒级）

如果希望服务器彻底故障时也不丢失当天运行记录，可以在 `addax-server` 同机部署 [Litestream](https://litestream.io/)，实时监听 SQLite WAL 变更并流式同步至对象存储（S3 / MinIO / OSS）或远端主机：

- 对 `addax-server` 零代码侵入；
- 故障恢复时可直接恢复到最近几秒的状态；
- 示例配置（`/etc/litestream.yml`）：

```yaml
dbs:
  - path: /opt/addax/data/addax-server.db
    replicas:
      - url: s3://your-bucket/addax-litestream
        sync-interval: 10s
```

### 必须同时备份的凭据密钥

::: warning 单独备份 `ADDAX_SECRET_KEY`
如果启用了数据源凭据落库加密（`ADDAX_SECRET_KEY` / `--secret-key`，见 [密码加密](./encrypt-password.md#4-addax-server-数据源凭据落库加密addax_secret_key)），**仅有 SQLite 备份文件而没有密钥将无法解密 `datasources.config_json` 与告警通道密钥**。

请务必将 `ADDAX_SECRET_KEY`（及轮换期间的 `ADDAX_SECRET_KEY_PREVIOUS`）和配置文件**与数据库备份分开存放**（如独立的密码管理器或受控密钥库）。
:::

### 备份留存建议

- **本地盘**：最近 `14` 天每日备份（快速回滚误操作）；
- **异机 / 对象存储**：最近 `30` 天每日备份 + `12` 个月月度快照；
- **校验与告警**：备份脚本失败或 `PRAGMA quick_check` 不为 `ok` 时，务必接入监控告警。

## 3. 服务器故障迁移与恢复

`addax-server` 本身无状态，将控制面迁移至新服务器只需恢复数据库文件与运行配置：

### 1. 新机准备

- 部署与原环境相同版本的 `addax-server` 及同目录 `addax` 二进制；
- 恢复环境变量 / `.env` 配置文件（重点核对 `ADDAX_SECRET_KEY`、`ADDAX_DSN` / `ADDAX_DATA_DIR`）。

### 2. 恢复数据库文件

- **使用方案 A（每日快照）**：

```bash
mkdir -p /opt/addax/data
gunzip -c addax-server-YYYY-MM-DD.db.gz > /opt/addax/data/addax-server.db
```

- **使用方案 B（Litestream）**：

```bash
litestream restore -o /opt/addax/data/addax-server.db s3://your-bucket/addax-litestream
```

### 3. 清理残留并校验

启动前确认目标目录**没有**旧的 `-wal` / `-shm` 残留文件，并做一次完整校验：

```bash
rm -f /opt/addax/data/addax-server.db-wal /opt/addax/data/addax-server.db-shm
sqlite3 /opt/addax/data/addax-server.db "PRAGMA integrity_check;"
# 期望输出: ok
```

### 4. 启动服务与验证

启动 `addax-server` 后：
- Worker 会自动重连控制面；
- 调度器会自动对账并处理重启前中断的执行记录；
- 登录控制台确认数据源列表可正常读取，并测试连通性（同时验证 `ADDAX_SECRET_KEY` 解密正常）。

::: tip 定期恢复演练
建议每季度在测试机上从异机备份拉回一次数据库，完整走通「解压/恢复 → 校验 → 启动 → 登录并测试连接任意数据源」，确保备份在真正需要时可用。
:::
