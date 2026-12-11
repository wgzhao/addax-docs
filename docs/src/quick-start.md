# 快速开始

## 环境要求

- 操作系统：Linux 或 macOS
- Java 运行环境：JDK 17 或更高版本（使用 Docker 镜像时无需本地安装 JDK）

## 安装 Addax

### 使用 Docker 镜像

最快捷的体验方式是直接使用官方 Docker 镜像，执行以下命令即可：

```shell
docker run -it --rm quay.io/wgzhao/addax:latest /opt/addax/bin/addax.sh /opt/addax/job/job.json
```

::: tip {no-title}
只想先跑通一个作业？Docker 镜像自带运行环境，无需在本地安装 JDK。
:::

### 一键安装

如果你不想自行编译，可以执行以下命令一键安装（当前支持 Linux 和 macOS）：

```shell
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/wgzhao/Addax/master/install.sh)"
```

默认安装路径：macOS 为 `/usr/local/addax`，Linux 为 `/opt/addax`。

### 从源代码编译安装

也可以从源代码编译打包：

```shell
git clone https://github.com/wgzhao/addax.git
cd addax
mvn clean package
mvn package assembly:single
cd target/addax/addax-<version>
```

## 运行第一个同步作业

Addax 使用 JSON 文件描述同步作业。以下示例使用内存数据源 `streamreader` 生成 10 条测试记录，并通过 `streamwriter` 打印到终端，文件保存为 `job/test.json`：

<<<@/public/assets/jobs/quickstart.json

执行以下命令运行作业：

```shell
bin/addax.sh job/test.json
```

运行成功后，终端会输出类似下面的统计信息：

<<<@/public/assets/output/quickstart.txt

::: success 运行成功
看到类似上面的输出，并且末尾的错误记录数为 0，就说明第一个同步作业已经跑通了。
:::

## 下一步

- 使用 [`bin/addax.sh gen`](gen) 根据数据库连接串自动探测表结构、秒级生成完整作业 JSON
- 阅读 [作业配置](job-setup) 了解流控、容错与核心参数
- 浏览 [插件总览](plugins) 查看全部 68 个读写插件
