# Quick Start

## Prerequisites

- Operating system: Linux or macOS
- Java runtime: JDK 17 or higher (not required when using the Docker image)

## Install Addax

### Using Docker

The fastest way to try Addax is via the official Docker image:

```shell
docker run -it --rm quay.io/wgzhao/addax:latest /opt/addax/bin/addax.sh /opt/addax/job/job.json
```

::: tip {no-title}
Want to run a job right away? The Docker image bundles the runtime so you do not need to install JDK locally.
:::

### One-line Installer

Install the latest release on Linux or macOS with a single command:

```shell
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/wgzhao/Addax/master/install.sh)"
```

By default, Addax installs to `/usr/local/addax` on macOS and `/opt/addax` on Linux. You can also download release archives from the [GitHub Releases](https://github.com/wgzhao/Addax/releases) page.

### Build from Source

```shell
git clone https://github.com/wgzhao/addax.git
cd addax
mvn clean package
mvn package assembly:single
cd target/addax/addax-<version>
```

## Run Your First Sync Job

Addax jobs are defined in JSON. The following example reads 10 synthetic records from memory using `streamreader` and prints them to stdout with `streamwriter`. Save it as `job/test.json`:

<<<@/public/assets/jobs/quickstart.json

Run the job:

```shell
bin/addax.sh job/test.json
```

You should see output similar to:

<<<@/public/assets/output/quickstart.txt

::: success Job succeeded
When you see similar summary output with 0 error records, your first Addax sync job is up and running.
:::

## Next Steps

- Generate ready-to-run database or HDFS job configs automatically with [`bin/addax.sh gen`](gen)
- Learn full configuration options in [Job Configuration](job-setup)
- Browse all 68 built-in connectors in [Plugins Overview](plugins)
