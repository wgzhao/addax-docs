<script setup lang="ts">
import { computed, ref } from 'vue'
import { useData, useRoute } from 'vitepress'

const { lang } = useData()
const route = useRoute()
const isZh = computed(() => lang.value.startsWith('zh'))

// Preserve current locale & archived version prefix (e.g., '/', '/en/', '/6.4.0/', '/en/6.4.0/')
const basePrefix = computed(() => {
  const p = route.path.replace(/index\.html$/, '')
  return p.endsWith('/') ? p : `${p}/`
})

const toUrl = (slug: string) => `${basePrefix.value}${slug.replace(/^\/+/, '')}`

// ===================== HERO INTERACTIVE SCENARIOS =====================
interface HeroScenario {
  id: string
  label: string
  color: string
  badge: string
  cmd: string
  output: string[]
}

const heroScenarios = computed<HeroScenario[]>(() => [
  {
    id: 'mysql-ck',
    label: 'MySQL → ClickHouse',
    color: '#4573fb',
    badge: isZh.value ? '关系型 → 分析型' : 'RDBMS → OLAP',
    cmd: `addax job/mysql2clickhouse.json --parallelism 4 -p "-Dbiz_date=20261226"`,
    output: [
      'INFO  engine     - starting job=job-1798279381 reader=mysqlreader writer=clickhousewriter parallelism=4',
      'INFO  plan       - columns=18 splits=4 pending=4 skipped=0 resumed=false',
      'Splits                    :   4 (exec=4 skip=0)',
      'Memory (heap/sys)         : 14.20MB/28.50MB (gc=4)',
      'Job took secs             :              2.418s',
      'Number of rec             :             1284532',
    ],
  },
  {
    id: 'mysql-hdfs',
    label: 'MySQL → HDFS (ORC + LZ4)',
    color: '#00c896',
    badge: isZh.value ? '纯 Go 入湖' : 'Pure-Go Lakehouse',
    cmd: `addax job/mysql2hdfs_orc.json --parallelism 8 --max-memory 128`,
    output: [
      'INFO  engine     - starting job=job-1798279410 reader=mysqlreader writer=hdfswriter parallelism=8',
      'INFO  plan       - columns=12 splits=8 pending=8 skipped=0 resumed=false',
      'Splits                    :   8 (exec=8 skip=0)',
      'Memory (heap/sys)         : 18.60MB/36.20MB (gc=6)',
      'Job took secs             :              3.105s',
      'Number of rec             :              856210',
    ],
  },
  {
    id: 'resume',
    label: isZh.value ? '断点续传 (--resume)' : 'Checkpoint Resume',
    color: '#7c5cff',
    badge: isZh.value ? '分片幂等续传' : 'Split-level Resume',
    cmd: `addax job/pg2doris.json --job-id ods_orders_20261226 \\
  --state-dir /var/lib/addax/state --resume`,
    output: [
      'INFO  plan       - columns=16 splits=16 pending=4 skipped=12 resumed=true',
      'INFO  progress   - splits=16/16 (100.0%) | rows=1000000 | 88.40 MB/s',
      'Splits                    :  16 (exec=4 skip=12)',
      'Memory (heap/sys)         : 12.40MB/24.10MB (gc=3)',
      'Number of rec             :             1000000',
    ],
  },
  {
    id: 'jdbc-bridge',
    label: isZh.value ? '达梦 DM → PostgreSQL' : 'DM → PostgreSQL (Bridge)',
    color: '#00d4ff',
    badge: isZh.value ? '共享 JDBC Bridge' : 'Shared JDBC Bridge',
    cmd: `addax job/dm2pg.json --parallelism 4 -L info`,
    output: [
      'INFO  engine     - starting job=job-1798279520 reader=dmreader writer=postgresqlwriter parallelism=4',
      'INFO  plan       - columns=14 splits=4 pending=4 skipped=0 resumed=false',
      'Splits                    :   4 (exec=4 skip=0)',
      'Memory (heap/sys)         :  9.80MB/20.40MB (gc=2)',
      'Number of rec             :              500000',
    ],
  },
])

const activeScenarioId = ref('mysql-ck')
const activeScenario = computed(
  () => heroScenarios.value.find((s) => s.id === activeScenarioId.value) ?? heroScenarios.value[0],
)

const heroCopied = ref(false)
const copyHeroCmd = async () => {
  try {
    await navigator.clipboard.writeText(activeScenario.value.cmd)
    heroCopied.value = true
    setTimeout(() => {
      heroCopied.value = false
    }, 1800)
  } catch {
    // ignore clipboard errors in restricted contexts
  }
}

// ===================== CODE SHOWCASE TABS =====================
const codeTab = ref<'json' | 'gen'>('json')
const codeCopied = ref(false)

const jobJsonRaw = `{
  "job": {
    "setting": {
      "speed": {
        "channel": 4
      }
    },
    "content": {
      "reader": {
        "name": "mysqlreader",
        "parameter": {
          "username": "root",
          "password": "\${enc:tFd05jnm1mSq+PEK9t/Rgg==}",
          "column": ["id", "user_id", "amount", "created_at"],
          "splitPk": "id",
          "connection": {
            "jdbcUrl": "jdbc:mysql://10.0.0.12:3306/ods",
            "table": ["orders"]
          }
        }
      },
      "writer": {
        "name": "clickhousewriter",
        "parameter": {
          "username": "default",
          "password": "\${enc:9kL2xP7mQvR8sT1wYz3nBw==}",
          "column": ["id", "user_id", "amount", "created_at"],
          "connection": {
            "jdbcUrl": "jdbc:clickhouse://10.0.0.20:8123/dw",
            "table": ["orders"]
          }
        }
      }
    }
  }
}`

const genCmdRaw = `# 1. 静态校验配置与插件初始化（不写入数据）
addax --check job/orders.json

# 2. 仅规划分片与表结构预览
addax --dry-run job/orders.json

# 3. 正式运行（支持变量注入、断点续传与日志等级）
addax job/orders.json -p "-Dbiz_date=20261226" \\
  --job-id orders_20261226 --state-dir ./state --resume -L info`

const genCmdRawEn = `# 1. Validate job configuration and plugin init without writing
addax --check job/orders.json

# 2. Plan splits and inspect inferred schema
addax --dry-run job/orders.json

# 3. Run with runtime variables, checkpoint resume, and log level
addax job/orders.json -p "-Dbiz_date=20261226" \\
  --job-id orders_20261226 --state-dir ./state --resume -L info`

const jobJsonHighlighted = `<span class="tok-punc">{</span>
  <span class="tok-key">"job"</span><span class="tok-punc">:</span> <span class="tok-punc">{</span>
    <span class="tok-key">"setting"</span><span class="tok-punc">:</span> <span class="tok-punc">{</span>
      <span class="tok-key">"speed"</span><span class="tok-punc">:</span> <span class="tok-punc">{</span>
        <span class="tok-key">"channel"</span><span class="tok-punc">:</span> <span class="tok-num">4</span>
      <span class="tok-punc">}</span>
    <span class="tok-punc">},</span>
    <span class="tok-key">"content"</span><span class="tok-punc">:</span> <span class="tok-punc">{</span>
      <span class="tok-key">"reader"</span><span class="tok-punc">:</span> <span class="tok-punc">{</span>
        <span class="tok-key">"name"</span><span class="tok-punc">:</span> <span class="tok-str">"mysqlreader"</span><span class="tok-punc">,</span>
        <span class="tok-key">"parameter"</span><span class="tok-punc">:</span> <span class="tok-punc">{</span>
          <span class="tok-key">"username"</span><span class="tok-punc">:</span> <span class="tok-str">"root"</span><span class="tok-punc">,</span>
          <span class="tok-key">"password"</span><span class="tok-punc">:</span> <span class="tok-str">"\${enc:tFd05jnm1mSq+PEK9t/Rgg==}"</span><span class="tok-punc">,</span>
          <span class="tok-key">"column"</span><span class="tok-punc">:</span> <span class="tok-punc">[</span><span class="tok-str">"id"</span><span class="tok-punc">,</span> <span class="tok-str">"user_id"</span><span class="tok-punc">,</span> <span class="tok-str">"amount"</span><span class="tok-punc">,</span> <span class="tok-str">"created_at"</span><span class="tok-punc">],</span>
          <span class="tok-key">"splitPk"</span><span class="tok-punc">:</span> <span class="tok-str">"id"</span><span class="tok-punc">,</span>
          <span class="tok-key">"connection"</span><span class="tok-punc">:</span> <span class="tok-punc">{</span>
            <span class="tok-key">"jdbcUrl"</span><span class="tok-punc">:</span> <span class="tok-str">"jdbc:mysql://10.0.0.12:3306/ods"</span><span class="tok-punc">,</span>
            <span class="tok-key">"table"</span><span class="tok-punc">:</span> <span class="tok-punc">[</span><span class="tok-str">"orders"</span><span class="tok-punc">]</span>
          <span class="tok-punc">}</span>
        <span class="tok-punc">}</span>
      <span class="tok-punc">},</span>
      <span class="tok-key">"writer"</span><span class="tok-punc">:</span> <span class="tok-punc">{</span>
        <span class="tok-key">"name"</span><span class="tok-punc">:</span> <span class="tok-str">"clickhousewriter"</span><span class="tok-punc">,</span>
        <span class="tok-key">"parameter"</span><span class="tok-punc">:</span> <span class="tok-punc">{</span>
          <span class="tok-key">"username"</span><span class="tok-punc">:</span> <span class="tok-str">"default"</span><span class="tok-punc">,</span>
          <span class="tok-key">"password"</span><span class="tok-punc">:</span> <span class="tok-str">"\${enc:9kL2xP7mQvR8sT1wYz3nBw==}"</span><span class="tok-punc">,</span>
          <span class="tok-key">"column"</span><span class="tok-punc">:</span> <span class="tok-punc">[</span><span class="tok-str">"id"</span><span class="tok-punc">,</span> <span class="tok-str">"user_id"</span><span class="tok-punc">,</span> <span class="tok-str">"amount"</span><span class="tok-punc">,</span> <span class="tok-str">"created_at"</span><span class="tok-punc">],</span>
          <span class="tok-key">"connection"</span><span class="tok-punc">:</span> <span class="tok-punc">{</span>
            <span class="tok-key">"jdbcUrl"</span><span class="tok-punc">:</span> <span class="tok-str">"jdbc:clickhouse://10.0.0.20:8123/dw"</span><span class="tok-punc">,</span>
            <span class="tok-key">"table"</span><span class="tok-punc">:</span> <span class="tok-punc">[</span><span class="tok-str">"orders"</span><span class="tok-punc">]</span>
          <span class="tok-punc">}</span>
        <span class="tok-punc">}</span>
      <span class="tok-punc">}</span>
    <span class="tok-punc">}</span>
  <span class="tok-punc">}</span>
<span class="tok-punc">}</span>`

const copyShowcaseCode = async () => {
  const text = codeTab.value === 'json' ? jobJsonRaw : isZh.value ? genCmdRaw : genCmdRawEn
  try {
    await navigator.clipboard.writeText(text)
    codeCopied.value = true
    setTimeout(() => {
      codeCopied.value = false
    }, 1800)
  } catch {
    // ignore clipboard errors
  }
}

// ===================== CONNECTORS (ALIGNED WITH config.ts) =====================
type ConnectorCategory = 'all' | 'rdbms' | 'olap' | 'lake' | 'nosql' | 'stream'

interface ConnectorItem {
  name: string
  logo?: string
  category: Exclude<ConnectorCategory, 'all'>
  mode: 'R/W' | 'R' | 'W'
  slug: string
}

const connectors: ConnectorItem[] = [
  // RDBMS
  { name: 'MySQL', logo: 'mysql', category: 'rdbms', mode: 'R/W', slug: 'reader/mysqlreader' },
  { name: 'PostgreSQL', logo: 'postgresql', category: 'rdbms', mode: 'R/W', slug: 'reader/postgresqlreader' },
  { name: 'Oracle', logo: 'oracle', category: 'rdbms', mode: 'R/W', slug: 'reader/oraclereader' },
  { name: 'SQL Server', logo: 'sqlserver', category: 'rdbms', mode: 'R/W', slug: 'reader/sqlserverreader' },
  { name: 'Greenplum', logo: 'greenplum', category: 'rdbms', mode: 'R/W', slug: 'reader/greenplumreader' },
  { name: 'SQLite', logo: 'sqlite', category: 'rdbms', mode: 'R/W', slug: 'reader/sqlitereader' },
  { name: 'DBF', logo: 'dbase', category: 'rdbms', mode: 'R/W', slug: 'reader/dbfreader' },
  { name: 'DM (达梦)', logo: 'db2', category: 'rdbms', mode: 'R/W', slug: 'reader/dmreader' },
  { name: 'Kingbase (人大金仓)', logo: 'db2', category: 'rdbms', mode: 'R/W', slug: 'reader/kingbasereader' },
  { name: 'OceanBase', logo: 'db2', category: 'rdbms', mode: 'R/W', slug: 'reader/oceanbasereader' },
  { name: 'IBM DB2', logo: 'db2', category: 'rdbms', mode: 'R/W', slug: 'reader/db2reader' },
  { name: 'SAP HANA', logo: 'sap', category: 'rdbms', mode: 'R/W', slug: 'reader/hanareader' },
  { name: 'Sybase', logo: 'sybase', category: 'rdbms', mode: 'R/W', slug: 'reader/sybasereader' },
  { name: 'JDBC Bridge / RDBMS', logo: 'db2', category: 'rdbms', mode: 'R/W', slug: 'reader/jdbcbridgereader' },
  // OLAP
  { name: 'ClickHouse', logo: 'clickhouse', category: 'olap', mode: 'R/W', slug: 'reader/clickhousereader' },
  { name: 'Apache Doris', logo: 'doris', category: 'olap', mode: 'R/W', slug: 'reader/dorisreader' },
  { name: 'StarRocks', logo: 'starrocks', category: 'olap', mode: 'R/W', slug: 'reader/starrocksreader' },
  { name: 'Databend', logo: 'databend', category: 'olap', mode: 'R/W', slug: 'reader/databendreader' },
  { name: 'Google BigQuery', logo: 'bigquery', category: 'olap', mode: 'R/W', slug: 'reader/bigqueryreader' },
  // Lake & File
  { name: 'HDFS (Text/ORC/Parquet)', logo: 'hdfs', category: 'lake', mode: 'R/W', slug: 'reader/hdfsreader' },
  { name: 'Apache Hive', logo: 'hive', category: 'lake', mode: 'R', slug: 'reader/hivereader' },
  { name: 'Amazon S3', logo: 's3', category: 'lake', mode: 'R/W', slug: 'reader/s3reader' },
  { name: 'Excel', logo: 'excel', category: 'lake', mode: 'R/W', slug: 'reader/excelreader' },
  { name: 'FTP / SFTP', logo: 'ftp', category: 'lake', mode: 'R/W', slug: 'reader/ftpreader' },
  { name: 'JSON File', logo: 'json', category: 'lake', mode: 'R/W', slug: 'reader/jsonfilereader' },
  { name: 'Text / CSV', logo: 'stream', category: 'lake', mode: 'R/W', slug: 'reader/txtfilereader' },
  { name: 'HTTP / REST', logo: 'http', category: 'lake', mode: 'R/W', slug: 'reader/httpreader' },
  // NoSQL & Search
  { name: 'Elasticsearch', logo: 'elasticsearch', category: 'nosql', mode: 'R/W', slug: 'reader/elasticsearchreader' },
  { name: 'MongoDB', logo: 'mongodb', category: 'nosql', mode: 'R/W', slug: 'reader/mongodbreader' },
  { name: 'Redis', logo: 'redis', category: 'nosql', mode: 'R/W', slug: 'reader/redisreader' },
  { name: 'Cassandra', logo: 'cassandra', category: 'nosql', mode: 'R/W', slug: 'reader/cassandrareader' },
  // Time-series & Streaming
  { name: 'Apache Kafka', logo: 'kafka', category: 'stream', mode: 'R/W', slug: 'reader/kafkareader' },
  { name: 'TDengine', logo: 'tdengine', category: 'stream', mode: 'R/W', slug: 'reader/tdenginereader' },
  { name: 'InfluxDB 2', logo: 'influxdata', category: 'stream', mode: 'R/W', slug: 'reader/influxdb2reader' },
  { name: 'Apache IoTDB', logo: 'iotdb', category: 'stream', mode: 'R/W', slug: 'reader/iotdbreader' },
]

const activeCategory = ref<ConnectorCategory>('all')

const categoryTabs = computed(() => [
  { id: 'all' as const, label: isZh.value ? '全部 (35)' : 'All (35)' },
  { id: 'rdbms' as const, label: isZh.value ? '关系型数据库' : 'RDBMS' },
  { id: 'olap' as const, label: isZh.value ? '分析型 OLAP' : 'Analytical' },
  { id: 'lake' as const, label: isZh.value ? '数据湖与文件' : 'Lake & Files' },
  { id: 'nosql' as const, label: isZh.value ? 'NoSQL 与搜索' : 'NoSQL & Search' },
  { id: 'stream' as const, label: isZh.value ? '时序与消息流' : 'Time-series & Stream' },
])

const filteredConnectors = computed(() =>
  activeCategory.value === 'all'
    ? connectors
    : connectors.filter((c) => c.category === activeCategory.value),
)

// ===================== LOCALIZED COPY =====================
const copy = computed(() => {
  if (isZh.value) {
    return {
      badge: '新一代纯 Go 离线批量采集引擎 · Apache 2.0 协议',
      heroTitle1: '单二进制零依赖，',
      heroTitle2: '一份配置高速同步',
      heroSub:
        '面向离线批量与单机高并发场景的纯 Go 数据采集引擎。单一静态二进制内置 73 个读写插件，采用列式批处理与有界内存池，支持分片级断点续传与共享 JDBC Bridge。',
      ctaPrimary: '快速开始',
      ctaSecondary: '查看插件矩阵',
      heroNote: '单一静态二进制 · 无 JVM 开销 · 百并发低内存 · 兼容既有作业 JSON',
      stats: [
        { num: '73', label: '内置读写插件' },
        { num: '~20 MB', label: '单任务常驻内存' },
        { num: '10-30x', label: '端到端吞吐提升' },
        { num: '0 依赖', label: 'CGO_ENABLED=0 单二进制' },
      ],
      featuresEyebrow: '核心能力',
      featuresTitle: '为单机高并发离线采集从头重构',
      features: [
        {
          icon: 'plugin',
          title: '73 个内置连接器 + 共享 JDBC Bridge',
          desc: '57 个主流数据源纯 Go 原生直连（MySQL、PostgreSQL、Oracle、ClickHouse、Doris、HDFS/ORC/Parquet、S3、Kafka 等），达梦/金仓/DB2 等长尾源共享单 JVM 守护进程。',
          slug: 'plugins',
          linkText: '浏览插件总览',
        },
        {
          icon: 'spark',
          title: '列式批处理与有界内存背压',
          desc: '数据在内部以连续列式 Batch 经 BoundedPool 复用流转，消除逐行堆分配，单机同时运行上百个采集任务依然内存可控、吞吐线性。',
          slug: 'introduction',
          linkText: '了解架构设计',
        },
        {
          icon: 'transform',
          title: '内置纯 Go 数据转换与严格时间语义',
          desc: '内置 dx_substr、dx_replace、dx_pad、dx_filter、dx_trim、dx_lower、dx_upper、dx_md5，统一微秒级时间语义，彻底避免宿主机时区漂移。',
          slug: 'transformer',
          linkText: '了解数据转换',
        },
        {
          icon: 'server',
          title: '动态分片队列与分片级断点续传',
          desc: 'Reader 确定性规划 Split，多协程动态抢占消费避免长尾倾斜；分片完成原子落盘，异常中断后使用 --resume 幂等续传不丢不重。',
          slug: 'commandline',
          linkText: '了解命令行与续传',
        },
      ],
      codeEyebrow: '声明式配置',
      codeTitle: '一份 JSON / JSONC / YAML，校验与运行一步到位',
      codeDesc:
        '完全兼容既有 Addax 作业结构，原生支持 JSONC 注释、YAML、${var} 变量替换与 ${enc:...} 加密凭据，内置 --check 与 --dry-run 提前发现问题。',
      codePoints: [
        { strong: '零 Shell 展开变量', text: '-p / -D 与 ${var} / ${ENV} 由 Go 原生替换，杜绝 Shell 注入与转义坑' },
        { strong: '内置校验与预演', text: 'addax --check 校验配置与连接，addax --dry-run 预览分片与 Schema' },
        { strong: '双路日志与统计', text: '同步输出终端与 log/ 目录，支持 -L debug 诊断与完整吞吐/内存统计' },
      ],
      connectorsTitle: '覆盖主流与国产数据技术栈',
      connectorsDesc: '点击任意数据源卡片，直达对应插件的配置示例与参数说明。',
      connectorsCta: '查看完整读写插件矩阵',
      workflowTitle: '三步跑通数据同步',
      workflowSteps: [
        { num: '01', title: '获取单二进制', desc: '解压静态发行包或源码 go build，无需安装 Java 运行时。' },
        { num: '02', title: '编写与校验配置', desc: '编写 JSON/JSONC/YAML 作业，用 addax --check / --dry-run 预检。' },
        { num: '03', title: '高速执行与观测', desc: '运行 addax job.json，实时查看进度、统计报告与落盘日志。' },
      ],
      resourcesTitle: '继续深入了解',
      resources: [
        { title: '架构设计与核心原理', desc: '了解列式批引擎、有界内存池、动态分片与共享 JDBC Bridge', slug: 'introduction', icon: 'book' },
        { title: '快速开始', desc: '一分钟部署单二进制并运行第一个数据同步作业', slug: 'quick-start', icon: 'rocket' },
        { title: '作业配置规范', desc: '掌握 JSON/YAML、conf/core.json 优先级与变量替换', slug: 'job-setup', icon: 'code' },
        { title: 'Go 插件开发指南', desc: '基于 spi.Reader / spi.Writer 与 columnar.Batch 开发新插件', slug: 'plugin-development', icon: 'puzzle' },
      ],
      ctaTitle: '开始构建你的高速离线采集管道',
      ctaDesc: '下载单一静态二进制，无需 JVM，一分钟跑通第一个同步作业。',
    }
  }
  return {
    badge: 'Next-gen pure-Go offline batch ingestion engine · Apache 2.0',
    heroTitle1: 'Single static binary,',
    heroTitle2: 'one config to sync at speed',
    heroSub:
      'A pure-Go offline batch data ingestion engine engineered for high single-host concurrency. Ships 73 built-in reader & writer plugins in one static binary with columnar batches, bounded memory pools, checkpoint resume, and a shared JDBC Bridge.',
    ctaPrimary: 'Quick Start',
    ctaSecondary: 'Browse Plugins',
    heroNote: 'Single static binary · Zero JVM overhead · 100+ concurrent jobs · Drop-in JSON compatibility',
    stats: [
      { num: '73', label: 'Built-in plugins' },
      { num: '~20 MB', label: 'RSS per job' },
      { num: '10-30x', label: 'Higher throughput' },
      { num: '0 deps', label: 'CGO_ENABLED=0 binary' },
    ],
    featuresEyebrow: 'Core capabilities',
    featuresTitle: 'Rebuilt from first principles for offline batch ingestion',
    features: [
      {
        icon: 'plugin',
        title: '73 built-in connectors + shared JDBC Bridge',
        desc: '57 native pure-Go plugins (MySQL, PostgreSQL, Oracle, ClickHouse, Doris, HDFS/ORC/Parquet, S3, Kafka, etc.), plus a shared on-demand JVM bridge for DM, Kingbase, DB2, Sybase, OceanBase, and HANA.',
        slug: 'plugins',
        linkText: 'Browse plugin matrix',
      },
      {
        icon: 'spark',
        title: 'Columnar batches & bounded memory backpressure',
        desc: 'Records flow as contiguous columnar batches recycled through a BoundedPool, eliminating per-row heap allocations so 100+ concurrent jobs stay fast and memory-safe.',
        slug: 'introduction',
        linkText: 'Explore architecture',
      },
      {
        icon: 'transform',
        title: 'Built-in transforms & strict temporal semantics',
        desc: 'Pure-Go dx_substr, dx_replace, dx_pad, dx_filter, dx_trim, dx_lower, dx_upper, and dx_md5, paired with UTC microsecond temporal storage free of host-timezone drift.',
        slug: 'transformer',
        linkText: 'Learn about transforms',
      },
      {
        icon: 'server',
        title: 'Dynamic split queue & idempotent --resume',
        desc: 'Deterministic Reader splits are claimed dynamically by worker goroutines to prevent straggler skew; split checkpoints persist atomically for safe --resume recovery.',
        slug: 'commandline',
        linkText: 'Explore CLI & resume',
      },
    ],
    codeEyebrow: 'Declarative config',
    codeTitle: 'One JSON / JSONC / YAML file — validate, dry-run, and run',
    codeDesc:
      'Compatible with existing Addax job configs while adding JSONC comments, YAML, native ${var} substitution, ${enc:...} decryption, and built-in --check / --dry-run.',
    codePoints: [
      { strong: 'Native variable expansion', text: '-p / -D and ${var} / ${ENV} are expanded in Go without shell eval' },
      { strong: 'Pre-flight check & dry-run', text: 'addax --check validates config and plugins; --dry-run previews splits and schema' },
      { strong: 'Dual console & file logs', text: 'Logs to both stderr and log/ with -L debug diagnostics and full stats summary' },
    ],
    connectorsTitle: 'Connect to your entire data stack',
    connectorsDesc: 'Click any data source card to jump straight to its plugin configuration and parameter reference.',
    connectorsCta: 'View full Reader / Writer matrix',
    workflowTitle: 'Get started in 3 steps',
    workflowSteps: [
      { num: '01', title: 'Install the static binary', desc: 'Unpack a release tarball or run go build — no JVM required.' },
      { num: '02', title: 'Write & validate config', desc: 'Author JSON/JSONC/YAML jobs and verify with addax --check / --dry-run.' },
      { num: '03', title: 'Run & observe', desc: 'Execute addax job.json and inspect live progress, stats summary, and log files.' },
    ],
    resourcesTitle: 'Dive deeper into Addax',
    resources: [
      { title: 'Architecture & Design', desc: 'Learn the columnar batch engine, bounded pool, dynamic splits, and JDBC Bridge', slug: 'introduction', icon: 'book' },
      { title: 'Quick Start', desc: 'Deploy the static binary and run your first sync job in a minute', slug: 'quick-start', icon: 'rocket' },
      { title: 'Job Configuration', desc: 'Master JSON/YAML, conf/core.json precedence, and runtime variables', slug: 'job-setup', icon: 'code' },
      { title: 'Go Plugin Development', desc: 'Implement spi.Reader / spi.Writer with columnar.Batch for custom sources', slug: 'plugin-development', icon: 'puzzle' },
    ],
    ctaTitle: 'Start building your high-throughput ingestion pipeline',
    ctaDesc: 'Download a single static binary with zero JVM overhead and run your first job in minutes.',
  }
})

const featureIcons: Record<string, string> = {
  plugin: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="2"/><path d="M5 5L7 7"/><path d="M19 5L17 7"/><path d="M5 19L7 17"/><path d="M19 19L17 17"/><path d="M12 2v3"/><path d="M12 19v3"/><path d="M2 12h3"/><path d="M19 12h3"/></svg>`,
  spark: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 17 10 11 4 5"/><line x1="12" y1="19" x2="20" y2="19"/></svg>`,
  transform: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h4l-4 10"/><path d="M14 7l4 10h-4l4-10"/><path d="M9 17h6"/><path d="M9 7h6"/></svg>`,
  server: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="7" rx="2"/><rect x="2" y="14" width="20" height="7" rx="2"/><line x1="6" y1="6.5" x2="6.01" y2="6.5"/><line x1="6" y1="17.5" x2="6.01" y2="17.5"/></svg>`,
}

const stepIcons = [
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>`,
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="9" y1="13" x2="15" y2="13"/><line x1="9" y1="17" x2="15" y2="17"/></svg>`,
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>`,
]

const resourceIcons: Record<string, string> = {
  book: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>`,
  rocket: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="M12 15l-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></svg>`,
  code: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
  puzzle: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19.439 7.85c-.049.322.059.648.289.878l1.568 1.568c.47.47.706 1.087.706 1.704s-.235 1.233-.706 1.704l-1.611 1.611a.98.98 0 0 1-.837.276c-.47-.07-.802-.48-.968-.925a2.501 2.501 0 1 0-3.214 3.214c.446.166.855.497.925.968a.979.979 0 0 1-.276.837l-1.61 1.61a2.404 2.404 0 0 1-1.705.707 2.402 2.402 0 0 1-1.704-.706l-1.568-1.568a1.026 1.026 0 0 0-.877-.29c-.493.074-.84.504-1.02.968a2.5 2.5 0 1 1-3.237-3.237c.464-.18.894-.527.967-1.02a1.026 1.026 0 0 0-.289-.877l-1.568-1.568A2.402 2.402 0 0 1 1.998 12c0-.617.236-1.234.706-1.704L4.23 8.77c.24-.24.581-.353.917-.303.515.077.877.528 1.073 1.01a2.5 2.5 0 1 0 3.259-3.259c-.482-.196-.933-.558-1.01-1.073-.05-.336.062-.676.303-.917l1.525-1.525A2.402 2.402 0 0 1 12 1.998c.617 0 1.234.236 1.704.706l1.568 1.568c.23.23.556.338.877.29.493-.074.84-.504 1.02-.968a2.5 2.5 0 1 1 3.237 3.237c-.464.18-.894.527-.967 1.02z"/></svg>`,
}

const githubLink = 'https://github.com/wgzhao/addax'
</script>

<template>
  <div class="landing-page">
    <!-- ===================== HERO ===================== -->
    <section class="hero">
      <div class="hero-gradient"></div>
      <div class="hero-glow"></div>
      <div class="container hero-layout">
        <div class="hero-content">
          <a class="hero-badge" :href="toUrl('introduction')">
            <span class="dot"></span>
            {{ copy.badge }}
            <span class="badge-arrow">→</span>
          </a>
          <h1>
            {{ copy.heroTitle1 }}<br />
            <span class="grad">{{ copy.heroTitle2 }}</span>
          </h1>
          <p class="hero-sub">{{ copy.heroSub }}</p>
          <div class="hero-actions">
            <a class="btn btn-primary btn-lg" :href="toUrl('quick-start')">{{ copy.ctaPrimary }} →</a>
            <a class="btn btn-ghost-light btn-lg" :href="toUrl('plugins')">{{ copy.ctaSecondary }}</a>
          </div>
          <p class="hero-note">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="rgba(255,255,255,0.72)" stroke-width="2">
              <path d="M20 6L9 17l-5-5" />
            </svg>
            {{ copy.heroNote }}
          </p>
        </div>

        <!-- 交互式 CLI & 场景预览终端 -->
        <div class="hero-terminal">
          <div class="ht-bar">
            <div class="dots"><span></span><span></span><span></span></div>
            <div class="ht-tabs" role="tablist">
              <button
                v-for="s in heroScenarios"
                :key="s.id"
                type="button"
                role="tab"
                :aria-selected="activeScenarioId === s.id"
                class="ht-tab"
                :class="{ active: activeScenarioId === s.id }"
                @click="activeScenarioId = s.id"
              >
                <span class="tab-dot" :style="{ background: s.color }"></span>
                {{ s.label }}
              </button>
            </div>
          </div>

          <div class="ht-body">
            <div class="ht-meta">
              <span class="ht-badge">{{ activeScenario.badge }}</span>
              <button type="button" class="copy-btn" @click="copyHeroCmd">
                {{ heroCopied ? (isZh ? '已复制' : 'Copied') : (isZh ? '复制命令' : 'Copy') }}
              </button>
            </div>
            <pre class="ht-cmd"><code><span class="prompt">$</span> {{ activeScenario.cmd }}</code></pre>
            <div class="ht-divider"></div>
            <pre class="ht-out"><code v-for="(line, idx) in activeScenario.output" :key="idx" :class="{ highlight: line.startsWith('Average') || line.includes('SUCCESS') }">{{ line || ' ' }}
</code></pre>
          </div>
        </div>
      </div>
    </section>

    <!-- ===================== GLOBAL STATS ===================== -->
    <section class="global-stats">
      <div class="container">
        <div class="gs-grid">
          <div class="gs-item" v-for="s in copy.stats" :key="s.label">
            <div class="num">{{ s.num }}</div>
            <div class="lab">{{ s.label }}</div>
          </div>
        </div>
      </div>
    </section>

    <!-- ===================== FEATURES ===================== -->
    <section class="section features">
      <div class="container">
        <div class="features-head">
          <span class="eyebrow">{{ copy.featuresEyebrow }}</span>
          <h2 class="h2">{{ copy.featuresTitle }}</h2>
        </div>
        <div class="feature-grid">
          <a v-for="f in copy.features" :key="f.title" class="feature-card" :href="toUrl(f.slug)">
            <div class="fc-icon"><span v-html="featureIcons[f.icon]"></span></div>
            <h3>{{ f.title }}</h3>
            <p>{{ f.desc }}</p>
            <span class="fc-link">{{ f.linkText }} →</span>
          </a>
        </div>
      </div>
    </section>

    <!-- ===================== CODE SHOWCASE ===================== -->
    <section class="section showcase">
      <div class="container">
        <div class="showcase-grid">
          <div class="showcase-text">
            <span class="eyebrow">{{ copy.codeEyebrow }}</span>
            <h2 class="h2">{{ copy.codeTitle }}</h2>
            <p>{{ copy.codeDesc }}</p>
            <ul class="showcase-list">
              <li v-for="p in copy.codePoints" :key="p.strong">
                <span class="check">
                  <svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3">
                    <path d="M20 6L9 17l-5-5" />
                  </svg>
                </span>
                <div>
                  <strong>{{ p.strong }}</strong> · <span class="muted">{{ p.text }}</span>
                </div>
              </li>
            </ul>
          </div>

          <div class="code-block">
            <div class="code-head">
              <div class="dots"><span></span><span></span><span></span></div>
              <div class="code-tabs">
                <button
                  type="button"
                  class="code-tab"
                  :class="{ active: codeTab === 'json' }"
                  @click="codeTab = 'json'"
                >
                  job.json
                </button>
                <button
                  type="button"
                  class="code-tab"
                  :class="{ active: codeTab === 'gen' }"
                  @click="codeTab = 'gen'"
                >
                  {{ isZh ? 'CLI 运行' : 'CLI Usage' }}
                </button>
              </div>
              <button type="button" class="copy-btn" @click="copyShowcaseCode">
                {{ codeCopied ? (isZh ? '已复制' : 'Copied') : (isZh ? '复制' : 'Copy') }}
              </button>
            </div>
            <div class="code-body">
              <pre v-if="codeTab === 'json'"><code v-html="jobJsonHighlighted"></code></pre>
              <pre v-else><code>{{ isZh ? genCmdRaw : genCmdRawEn }}</code></pre>
            </div>
          </div>
        </div>
      </div>
    </section>


    <!-- ===================== CONNECTORS ===================== -->
    <section class="section connectors">
      <div class="container">
        <div class="features-head">
          <span class="eyebrow">{{ isZh ? '连接器生态' : 'Connector ecosystem' }}</span>
          <h2 class="h2">{{ copy.connectorsTitle }}</h2>
          <p class="lead">{{ copy.connectorsDesc }}</p>
        </div>

        <div class="category-tabs" role="tablist">
          <button
            v-for="tab in categoryTabs"
            :key="tab.id"
            type="button"
            role="tab"
            :aria-selected="activeCategory === tab.id"
            class="cat-tab"
            :class="{ active: activeCategory === tab.id }"
            @click="activeCategory = tab.id"
          >
            {{ tab.label }}
          </button>
        </div>

        <div class="connectors-grid">
          <a
            v-for="item in filteredConnectors"
            :key="item.name"
            class="connector-item"
            :href="toUrl(item.slug)"
            :title="`${item.name} (${item.mode})`"
          >
            <span class="connector-mode" :class="item.mode === 'R/W' ? 'rw' : item.mode === 'R' ? 'r' : 'w'">
              {{ item.mode }}
            </span>
            <div class="connector-logo-bg">
              <img :src="`/images/logos/${item.logo}.svg`" :alt="item.name" loading="lazy" />
            </div>
            <span class="connector-name">{{ item.name }}</span>
          </a>
        </div>

        <div class="connectors-cta">
          <a class="btn btn-primary" :href="toUrl('plugins')">{{ copy.connectorsCta }} →</a>
        </div>
      </div>
    </section>

    <!-- ===================== WORKFLOW ===================== -->
    <section class="section workflow">
      <div class="container">
        <div class="features-head">
          <span class="eyebrow">{{ isZh ? '快速上手' : 'Get started' }}</span>
          <h2 class="h2">{{ copy.workflowTitle }}</h2>
        </div>
        <div class="workflow-grid">
          <template v-for="(step, i) in copy.workflowSteps" :key="step.num">
            <div class="workflow-step">
              <div class="step-number">{{ step.num }}</div>
              <div class="step-icon" v-html="stepIcons[i]"></div>
              <h3>{{ step.title }}</h3>
              <p>{{ step.desc }}</p>
            </div>
            <div v-if="i < copy.workflowSteps.length - 1" class="workflow-arrow">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </div>
          </template>
        </div>
      </div>
    </section>

    <!-- ===================== RESOURCES ===================== -->
    <section class="section resources">
      <div class="container">
        <div class="features-head">
          <span class="eyebrow">{{ isZh ? '继续探索' : 'Keep exploring' }}</span>
          <h2 class="h2">{{ copy.resourcesTitle }}</h2>
        </div>
        <div class="resources-grid">
          <a v-for="r in copy.resources" :key="r.title" class="resource-card" :href="toUrl(r.slug)">
            <div class="resource-head">
              <span class="resource-icon" v-html="resourceIcons[r.icon]"></span>
              <h3>{{ r.title }}</h3>
            </div>
            <p>{{ r.desc }}</p>
            <span class="resource-arrow">→</span>
          </a>
        </div>
      </div>
    </section>

    <!-- ===================== CTA ===================== -->
    <section class="cta">
      <div class="container">
        <h2>{{ copy.ctaTitle }}</h2>
        <p>{{ copy.ctaDesc }}</p>
        <div class="cta-actions">
          <a class="btn btn-light btn-lg" :href="toUrl('quick-start')">{{ copy.ctaPrimary }} →</a>
          <a class="btn btn-ghost-light btn-lg" :href="githubLink" target="_blank" rel="noopener">GitHub</a>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.landing-page {
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  color: var(--vp-c-text-2);
  line-height: 1.6;
}
.landing-page :deep(a) { text-decoration: none; }
.container { width: 100%; max-width: 1200px; margin: 0 auto; padding: 0 24px; }
.section { padding: 88px 0; }
.eyebrow { display: inline-block; font-size: 13px; font-weight: 600; letter-spacing: 0.06em; text-transform: uppercase; color: var(--vp-c-brand-1); margin-bottom: 10px; }
.h2 { font-size: clamp(1.75rem, 3.2vw, 2.35rem); font-weight: 700; letter-spacing: -0.02em; line-height: 1.18; color: var(--vp-c-text-1); margin: 0; }
.lead { font-size: 1.0625rem; color: var(--vp-c-text-2); margin-top: 14px; max-width: 620px; margin-left: auto; margin-right: auto; }
.lead-left { font-size: 1.0625rem; color: var(--vp-c-text-2); margin-top: 12px; max-width: 680px; }
.features-head { text-align: center; max-width: 680px; margin: 0 auto 48px; }

/* Buttons */
.btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; font-family: inherit; font-size: 15px; font-weight: 600; line-height: 1; padding: 11px 18px; border-radius: 6px; border: none; cursor: pointer; transition: all .15s ease; white-space: nowrap; }
.btn-primary { background: var(--vp-c-brand-1); color: #fff; box-shadow: 0 4px 14px 0 rgba(69,115,251,0.36); }
.btn-primary:hover { background: var(--vp-c-brand-2); color: #fff; transform: translateY(-1px); box-shadow: 0 6px 18px 0 rgba(69,115,251,0.48); }
.btn-light { background: #fff; color: var(--vp-c-brand-1); }
.btn-light:hover { background: #f6f4ff; color: var(--vp-c-brand-2); }
.btn-ghost-light { background: rgba(255,255,255,0.06); color: #fff; border: 1px solid rgba(255,255,255,0.35); }
.btn-ghost-light:hover { background: rgba(255,255,255,0.14); color: #fff; border-color: rgba(255,255,255,0.6); }
.btn-lg { padding: 14px 24px; font-size: 15.5px; }

/* ===== HERO ===== */
.hero { position: relative; padding: 72px 0 80px; overflow: hidden; background: #0A2540; }
.hero-gradient {
  position: absolute; inset: -45% -5% auto -5%; height: 980px;
  transform: skewY(-10deg); transform-origin: 0;
  background:
    radial-gradient(49% 65% at 50% 35%, rgba(0,212,255,0.88) 0%, rgba(0,212,255,0) 70%),
    radial-gradient(80% 60% at 70% 30%, rgba(69,115,251,0.85) 0%, rgba(69,115,251,0) 60%),
    radial-gradient(60% 80% at 25% 45%, rgba(124,92,255,0.65) 0%, rgba(124,92,255,0) 65%),
    linear-gradient(90deg, #0A2540 0%, #162864 40%, #3a64e8 75%, #00c4ee 100%);
}
.hero-glow { position: absolute; top: 8%; left: 50%; transform: translateX(-50%); width: 800px; height: 360px; background: radial-gradient(ellipse at center, rgba(124,92,255,0.35) 0%, transparent 70%); pointer-events: none; }
.hero-layout { position: relative; z-index: 2; display: grid; grid-template-columns: 1.05fr 1fr; gap: 44px; align-items: center; }
.hero-content { max-width: 600px; }
.hero-badge { display: inline-flex; align-items: center; gap: 8px; background: rgba(255,255,255,0.14); border: 1px solid rgba(255,255,255,0.26); color: #fff; font-size: 13px; font-weight: 600; padding: 6px 14px; border-radius: 999px; margin-bottom: 20px; backdrop-filter: blur(6px); transition: background .15s ease; }
.hero-badge:hover { background: rgba(255,255,255,0.22); color: #fff; }
.hero-badge .dot { width: 6px; height: 6px; border-radius: 50%; background: #00FFB2; box-shadow: 0 0 8px #00FFB2; }
.hero-badge .badge-arrow { opacity: 0.75; }
.hero h1 { color: #fff; font-size: clamp(2.25rem, 4.4vw, 3.45rem); font-weight: 800; letter-spacing: -0.03em; line-height: 1.12; margin: 0 0 18px; }
.hero h1 .grad { background: linear-gradient(90deg, #7be8ff, #c0a8ff 55%, #ff9fdc); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; }
.hero-sub { color: rgba(255,255,255,0.88); font-size: clamp(1rem, 1.5vw, 1.15rem); line-height: 1.6; margin: 0 0 28px; }
.hero-actions { display: flex; flex-wrap: wrap; gap: 12px; margin-bottom: 24px; }
.hero-note { color: rgba(255,255,255,0.72); font-size: 13.5px; display: flex; align-items: center; gap: 6px; margin: 0; }

/* Interactive Hero Terminal */
.hero-terminal { background: #0d1526; border: 1px solid rgba(255,255,255,0.14); border-radius: 12px; box-shadow: 0 24px 56px -12px rgba(4, 12, 32, 0.65); overflow: hidden; }
.ht-bar { display: flex; align-items: center; gap: 12px; padding: 10px 14px; background: rgba(255,255,255,0.04); border-bottom: 1px solid rgba(255,255,255,0.08); flex-wrap: wrap; }
.ht-bar .dots { display: flex; gap: 6px; flex-shrink: 0; }
.ht-bar .dots span { width: 10px; height: 10px; border-radius: 50%; }
.ht-bar .dots span:nth-child(1){background:#FF5F57}
.ht-bar .dots span:nth-child(2){background:#FEBC2E}
.ht-bar .dots span:nth-child(3){background:#28C840}
.ht-tabs { display: flex; flex-wrap: wrap; gap: 4px; flex: 1; }
.ht-tab { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px; border-radius: 6px; border: 1px solid transparent; background: transparent; color: rgba(255,255,255,0.65); font-size: 12px; font-weight: 500; cursor: pointer; transition: all .15s ease; }
.ht-tab:hover { color: #fff; background: rgba(255,255,255,0.06); }
.ht-tab.active { color: #fff; background: rgba(69,115,251,0.28); border-color: rgba(124,92,255,0.5); }
.ht-tab .tab-dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; }
.ht-body { padding: 16px 18px 18px; font-family: 'SF Mono','Fira Code','JetBrains Mono',Consolas,monospace; }
.ht-meta { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.ht-badge { font-size: 11.5px; font-weight: 600; color: #7be8ff; background: rgba(0,212,255,0.12); padding: 3px 9px; border-radius: 999px; font-family: inherit; }
.copy-btn { font-family: inherit; font-size: 12px; font-weight: 500; color: rgba(255,255,255,0.75); background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.14); border-radius: 5px; padding: 3px 10px; cursor: pointer; transition: all .15s ease; }
.copy-btn:hover { color: #fff; background: rgba(255,255,255,0.16); }
.ht-cmd { margin: 0; font-size: 12.5px; line-height: 1.65; color: #e6edf3; white-space: pre-wrap; word-break: break-word; }
.ht-cmd .prompt { color: #00FFB2; user-select: none; }
.ht-divider { height: 1px; background: rgba(255,255,255,0.09); margin: 14px 0; }
.ht-out { margin: 0; font-size: 12px; line-height: 1.65; color: rgba(227,232,238,0.72); overflow-x: auto; }
.ht-out code { display: block; font-family: inherit; }
.ht-out code.highlight { color: #00FFB2; font-weight: 600; }

/* ===== GLOBAL STATS ===== */
.global-stats { background: var(--vp-c-bg-soft); border-top: 1px solid var(--vp-c-divider); border-bottom: 1px solid var(--vp-c-divider); padding: 48px 0; }
.gs-grid { display: grid; grid-template-columns: repeat(4,1fr); gap: 24px; }
.gs-item { text-align: center; }
.gs-item .num { font-size: clamp(1.85rem, 3.4vw, 2.75rem); font-weight: 800; letter-spacing: -0.03em; background: linear-gradient(120deg, var(--vp-c-brand-1), var(--vp-c-brand-3)); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; line-height: 1.05; }
.gs-item .lab { font-size: 14px; color: var(--vp-c-text-2); margin-top: 8px; }

/* ===== FEATURES ===== */
.features { background: var(--vp-c-bg); }
.feature-grid { display: grid; grid-template-columns: repeat(4,1fr); gap: 20px; }
.feature-card { background: var(--vp-c-bg); border: 1px solid var(--vp-c-divider); border-radius: 12px; padding: 26px; transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease; display: flex; flex-direction: column; color: inherit; }
.feature-card:hover { transform: translateY(-4px); box-shadow: 0 13px 27px -5px rgba(50,50,93,0.12), 0 8px 16px -8px rgba(0,0,0,0.14); border-color: var(--vp-c-brand-1); }
.fc-icon { width: 44px; height: 44px; border-radius: 10px; display: flex; align-items: center; justify-content: center; margin-bottom: 18px; background: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); }
.fc-icon :deep(svg) { width: 22px; height: 22px; }
.feature-card h3 { font-size: 1.125rem; font-weight: 700; color: var(--vp-c-text-1); margin: 0 0 10px; letter-spacing: -0.015em; }
.feature-card p { font-size: 14.5px; line-height: 1.6; color: var(--vp-c-text-2); margin: 0 0 16px; flex: 1; }
.fc-link { font-size: 14px; font-weight: 600; color: var(--vp-c-brand-1); }

/* ===== SHOWCASE / CODE ===== */
.showcase { background: var(--vp-c-bg-soft); }
.showcase-grid { display: grid; grid-template-columns: 1fr 1.15fr; gap: 56px; align-items: center; }
.showcase-text h2 { margin-bottom: 14px; }
.showcase-text p { color: var(--vp-c-text-2); margin-bottom: 18px; font-size: 15.5px; }
.showcase-list { display: flex; flex-direction: column; gap: 14px; margin-top: 22px; list-style: none; padding: 0; }
.showcase-list li { display: flex; gap: 12px; align-items: flex-start; font-size: 14.5px; color: var(--vp-c-text-1); }
.showcase-list .check { flex-shrink: 0; width: 20px; height: 20px; border-radius: 50%; background: var(--vp-c-brand-1); display: flex; align-items: center; justify-content: center; margin-top: 2px; }
.showcase-list .check svg { width: 11px; height: 11px; }
.showcase-list strong { font-weight: 600; }
.showcase-list .muted { color: var(--vp-c-text-2); font-weight: 400; }

.code-block { background: #0d1526; border: 1px solid rgba(255,255,255,0.1); border-radius: 12px; overflow: hidden; box-shadow: 0 20px 50px -10px rgba(15,23,42,0.28); font-family: 'SF Mono','Fira Code','JetBrains Mono',Consolas,monospace; font-size: 13px; line-height: 1.65; }
.code-head { display: flex; align-items: center; gap: 10px; padding: 10px 14px; background: rgba(255,255,255,0.04); border-bottom: 1px solid rgba(255,255,255,0.08); }
.code-head .dots { display: flex; gap: 6px; }
.code-head .dots span { width: 10px; height: 10px; border-radius: 50%; }
.code-head .dots span:nth-child(1){background:#FF5F57}
.code-head .dots span:nth-child(2){background:#FEBC2E}
.code-head .dots span:nth-child(3){background:#28C840}
.code-tabs { display: flex; gap: 4px; margin-left: 6px; margin-right: auto; }
.code-tab { font-family: inherit; font-size: 12px; font-weight: 600; color: rgba(255,255,255,0.6); background: transparent; border: 1px solid transparent; border-radius: 6px; padding: 3px 10px; cursor: pointer; transition: all .15s; }
.code-tab:hover { color: #fff; }
.code-tab.active { color: #fff; background: rgba(124,92,255,0.25); border-color: rgba(124,92,255,0.45); }
.code-body { padding: 18px 20px; overflow-x: auto; }
.code-body pre { margin: 0; }
.code-body code { color: #E3E8EE; }
:deep(.tok-key) { color: #c792ea; }
:deep(.tok-str) { color: #c3e88d; }
:deep(.tok-num) { color: #f78c6c; }
:deep(.tok-punc) { color: #89ddff; }


/* ===== CONNECTORS ===== */
.connectors { background: var(--vp-c-bg); }
.category-tabs { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-bottom: 32px; }
.cat-tab { padding: 8px 16px; border-radius: 999px; font-size: 13.5px; font-weight: 500; color: var(--vp-c-text-2); background: var(--vp-c-bg-soft); border: 1px solid var(--vp-c-divider); cursor: pointer; transition: all .15s ease; }
.cat-tab:hover { border-color: var(--vp-c-brand-1); color: var(--vp-c-brand-1); }
.cat-tab.active { background: var(--vp-c-brand-1); color: #fff; border-color: var(--vp-c-brand-1); }

.connectors-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(126px, 1fr)); gap: 14px; }
.connector-item { position: relative; display: flex; flex-direction: column; align-items: center; gap: 10px; padding: 22px 12px 16px; border-radius: 12px; background: var(--vp-c-bg-soft); border: 1px solid var(--vp-c-divider); color: inherit; transition: transform .2s ease, border-color .2s ease, box-shadow .2s ease; }
.connector-item:hover { transform: translateY(-3px); border-color: var(--vp-c-brand-1); box-shadow: 0 8px 24px rgba(69,115,251,0.12); background: var(--vp-c-bg); }
.connector-mode { position: absolute; top: 8px; right: 8px; font-size: 10px; font-weight: 700; padding: 1px 6px; border-radius: 4px; letter-spacing: 0.02em; }
.connector-mode.rw { background: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); }
.connector-mode.r { background: rgba(0,200,150,0.14); color: #059669; }
.connector-mode.w { background: rgba(124,92,255,0.14); color: var(--vp-c-brand-accent); }
.connector-logo-bg { width: 100%; height: 52px; display: flex; align-items: center; justify-content: center; border-radius: 8px; background: #ffffff; border: 1px solid var(--vp-c-divider); padding: 8px 12px; }
:global(.dark) .connector-logo-bg { background: rgba(255, 255, 255, 0.92); border-color: rgba(255, 255, 255, 0.16); }
.connector-logo-bg img { max-height: 32px; max-width: 100%; width: auto; height: auto; object-fit: contain; }
.connector-name { font-size: 13px; font-weight: 500; color: var(--vp-c-text-1); text-align: center; }
.connectors-cta { text-align: center; margin-top: 40px; }

/* ===== WORKFLOW ===== */
.workflow { background: var(--vp-c-bg-soft); }
.workflow-grid { display: grid; grid-template-columns: 1fr; gap: 20px; align-items: center; }
.workflow-step { position: relative; padding: 30px 26px; border-radius: 16px; background: var(--vp-c-bg); border: 1px solid var(--vp-c-divider); transition: transform .2s ease, box-shadow .2s ease; }
.workflow-step:hover { transform: translateY(-2px); box-shadow: 0 13px 27px -5px rgba(50,50,93,0.1); }
.step-number { position: absolute; top: 16px; right: 20px; font-size: 36px; font-weight: 800; line-height: 1; letter-spacing: -2px; background: linear-gradient(135deg, var(--vp-c-brand-1), var(--vp-c-brand-3)); -webkit-background-clip: text; background-clip: text; -webkit-text-fill-color: transparent; opacity: 0.85; }
.step-icon { width: 44px; height: 44px; display: flex; align-items: center; justify-content: center; border-radius: 10px; background: var(--vp-c-brand-soft); margin-bottom: 16px; color: var(--vp-c-brand-1); }
.step-icon :deep(svg) { width: 22px; height: 22px; }
.workflow-step h3 { font-size: 19px; font-weight: 600; color: var(--vp-c-text-1); margin: 0 0 8px; }
.workflow-step p { font-size: 14px; line-height: 1.6; color: var(--vp-c-text-2); margin: 0; }
.workflow-arrow { display: none; color: var(--vp-c-brand-1); opacity: 0.7; }
@media (min-width: 768px) {
  .workflow-grid { grid-template-columns: 1fr auto 1fr auto 1fr; gap: 16px; }
  .workflow-arrow { display: flex; align-items: center; justify-content: center; }
  .workflow-arrow svg { width: 22px; height: 22px; }
}

/* ===== RESOURCES ===== */
.resources { background: var(--vp-c-bg); }
.resources-grid { display: grid; grid-template-columns: 1fr; gap: 16px; }
@media (min-width: 640px) { .resources-grid { grid-template-columns: repeat(2,1fr); } }
.resource-card { position: relative; display: block; padding: 26px; border-radius: 14px; background: var(--vp-c-bg-soft); border: 1px solid var(--vp-c-divider); color: inherit; transition: transform .2s ease, border-color .2s ease, box-shadow .2s ease; overflow: hidden; }
.resource-card::after { content: ''; position: absolute; top: 0; left: 0; bottom: 0; width: 3px; background: linear-gradient(180deg, var(--vp-c-brand-1), var(--vp-c-brand-3)); opacity: 0.35; transition: opacity .2s; }
.resource-card:hover { transform: translateY(-3px); border-color: color-mix(in srgb, var(--vp-c-brand-1) 45%, var(--vp-c-divider)); box-shadow: 0 12px 32px rgba(69,115,251,0.08); }
.resource-card:hover::after { opacity: 1; }
.resource-head { display: flex; align-items: center; gap: 14px; margin-bottom: 10px; }
.resource-icon { flex-shrink: 0; width: 40px; height: 40px; display: flex; align-items: center; justify-content: center; border-radius: 10px; background: var(--vp-c-brand-soft); color: var(--vp-c-brand-1); }
.resource-icon :deep(svg) { width: 20px; height: 20px; }
.resource-card h3 { font-size: 18.5px; font-weight: 600; color: var(--vp-c-text-1); margin: 0; }
.resource-card p { font-size: 14px; line-height: 1.6; color: var(--vp-c-text-2); margin: 0; }
.resource-arrow { position: absolute; bottom: 22px; right: 22px; font-size: 18px; color: var(--vp-c-brand-1); opacity: 0; transform: translateX(-4px); transition: opacity .2s, transform .2s; }
.resource-card:hover .resource-arrow { opacity: 1; transform: translateX(0); }

/* ===== CTA ===== */
.cta { position: relative; overflow: hidden; background: #0A2540; padding: 88px 0; text-align: center; }
.cta::before { content: ''; position: absolute; inset: 0; background: radial-gradient(50% 70% at 30% 30%, rgba(69,115,251,0.4), transparent 60%), radial-gradient(50% 70% at 75% 60%, rgba(0,212,255,0.3), transparent 60%), radial-gradient(60% 80% at 50% 50%, rgba(124,92,255,0.35), transparent 65%); }
.cta .container { position: relative; z-index: 1; }
.cta h2 { color: #fff; font-size: clamp(1.85rem, 3.8vw, 2.75rem); font-weight: 700; letter-spacing: -0.025em; margin: 0 0 14px; }
.cta p { color: rgba(255,255,255,0.84); font-size: 1.125rem; max-width: 560px; margin: 0 auto 28px; }
.cta-actions { display: flex; gap: 12px; justify-content: center; flex-wrap: wrap; }

/* ===== RESPONSIVE ===== */
@media (max-width: 1024px) {
  .hero-layout { grid-template-columns: 1fr; gap: 36px; }
  .hero-content { max-width: 100%; }
  .feature-grid { grid-template-columns: repeat(2,1fr); }
  .showcase-grid { grid-template-columns: 1fr; gap: 36px; }
}
@media (max-width: 640px) {
  .section { padding: 60px 0; }
  .hero { padding: 56px 0 64px; }
  .feature-grid { grid-template-columns: 1fr; }
  .gs-grid { grid-template-columns: repeat(2,1fr); gap: 24px; }
  .cta { padding: 64px 0; }
}

/* ===== REDUCED MOTION ===== */
@media (prefers-reduced-motion: reduce) {
  .btn,
  .feature-card,
  .connector-item,
  .workflow-step,
  .resource-card,
  .resource-arrow {
    transition: none;
  }
  .btn-primary:hover,
  .feature-card:hover,
  .connector-item:hover,
  .workflow-step:hover,
  .resource-card:hover {
    transform: none;
  }
}
</style>
