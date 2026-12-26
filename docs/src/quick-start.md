# 快速开始

Addax Go 引擎以单一静态二进制交付，无需安装 JDK，开箱即用。

## 1. 安装 Addax

### 方式一：下载预编译发行包（推荐）

从 [GitHub Releases](https://github.com/wgzhao/Addax/releases) 下载对应平台的压缩包并解压：

```bash
tar -xzf addax-<version>-linux-amd64.tar.gz
cd addax-<version>
```

解压后的标准目录结构如下：

```text
addax-<version>/
├── bin/
│   ├── addax          # 核心静态二进制（内置全部 73 个读写插件）
│   └── addax.sh       # 兼容旧调度脚本的薄封装
├── conf/
│   └── core.json      # 可选全局默认配置（删除也可零配置运行）
├── job/
│   └── job.json       # 示例作业
├── log/               # 作业运行日志自动落盘目录
├── LICENSE
└── README.md
```

### 方式二：源码编译与安装

需要 Go 1.24+：

```bash
git clone -b next https://github.com/wgzhao/Addax.git
cd Addax

# 编译本机二进制至 bin/addax
make build

# 交叉编译 Linux x86_64 静态二进制至 bin/addax-linux
make build-linux

# 安装到默认目录 /opt/app/addax（已存在的 conf/core.json 会自动保留）
make install
# 或指定安装目录
make install PREFIX=/usr/local/addax
```

---

## 2. 验证安装

```bash
# 查看版本与构建信息
./bin/addax --version

# 列出全部内置 Reader / Writer 插件
./bin/addax --list-plugins
```

---

## 3. 运行第一个同步作业

发行包自带 `job/job.json` 示例（使用内置 `streamreader` -> `streamwriter`，无需任何外部数据库）：

```bash
# 1. 静态校验配置（不执行读写）
./bin/addax --check job/job.json

# 2. 预览分片规划与表结构
./bin/addax --dry-run job/job.json

# 3. 正式执行
./bin/addax job/job.json
```

运行完成后，终端与 `log/addax_job_<时间戳>_<pid>.log` 会同时输出脱敏后的作业配置、运行进度与最终统计表：

```text
Splits                    :   1 (exec=1 skip=0)
Memory (heap/sys)         : 4.30MB/18.35MB (gc=1)
Job start  at             : 2026-12-26 16:41:10
Job end    at             : 2026-12-26 16:41:10
Job took secs             :              0.002s
Total   bytes             :                 348
Average   bps             :            0.17MB/s
Average   rps             :           5000rec/s
Number of rec             :                  10
Failed record             :                   0
```

---

## 4. 兼容旧调度脚本（`bin/addax.sh`）

如果现有调度平台（如 `addax-admin`、DolphinScheduler、Airflow）仍通过 `bin/addax.sh` 调用，无需修改调度命令即可无缝切换：

```bash
# 旧式参数自动映射至 Go 二进制
./bin/addax.sh -p "-Dbiz_date=20261226" -L info job/orders.json

# -j / --jvm 自动忽略；-l / --logdir 映射为 --log-dir；-L / --loglevel 映射为 -L
./bin/addax.sh -j "-Xmx2G" -l /var/log/addax -L debug job/orders.json
```

---

## 下一步

- 阅读 [作业配置](job-setup) 了解 JSON/JSONC/YAML、`conf/core.json` 优先级与变量替换；
- 阅读 [命令行参考](commandline) 掌握断点续传 `--resume`、限速与日志级别控制；
- 查阅 [插件总览](plugins) 配置具体数据源作业。
