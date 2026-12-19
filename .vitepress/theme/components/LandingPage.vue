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
    cmd: `bin/addax.sh gen mysql://root@10.0.0.12:3306/ods --table orders \\
  --to clickhouse://default@10.0.0.20:8123/dw --table orders \\
  --channel 4 --output job/orders.json && bin/addax.sh job/orders.json`,
    output: [
      '[INFO] Probed 18 columns (PK: id), encrypted password with ${enc:...}',
      '[INFO] Job started with 4 channels (mysqlreader -> clickhousewriter)',
      'Total read records   :  1,284,532',
      'Total write records  :  1,284,532  (0 errors)',
      'Average speed        :  42,817 rec/s  |  38.6 MB/s  |  30.0s',
    ],
  },
  {
    id: 'mysql-hdfs',
    label: 'MySQL → HDFS (ORC)',
    color: '#00c896',
    badge: isZh.value ? '入湖同步' : 'Lake ingestion',
    cmd: `bin/addax.sh gen mysql://root@10.0.0.12:3306/ods --table users \\
  --to hdfs://namenode:8020/warehouse/ods/users \\
  --file-type orc --compress SNAPPY --output job/users_hdfs.json`,
    output: [
      '[INFO] Mapped 12 source columns to Hive ORC schema',
      '[INFO] Writing /warehouse/ods/users/users__part0.orc (SNAPPY)',
      'Total read records   :  856,210',
      'Total write records  :  856,210  (0 errors)',
      'Average speed        :  53,513 rec/s  |  61.2 MB/s  |  16.0s',
    ],
  },
  {
    id: 'pg-iceberg',
    label: 'PostgreSQL → Iceberg',
    color: '#7c5cff',
    badge: isZh.value ? '现代数据湖' : 'Lakehouse',
    cmd: `bin/addax.sh job/pg_to_iceberg.json \\
  -p "-Dbiz_date_short=20261211 -Dchannel=8"`,
    output: [
      '[INFO] Connected postgresqlreader -> icebergwriter (REST Catalog)',
      '[INFO] Partitioned write: dt=20261211, format=PARQUET',
      'Total read records   :  3,420,000',
      'Total write records  :  3,420,000  (0 errors)',
      'Average speed        :  68,400 rec/s  |  84.5 MB/s  |  50.0s',
    ],
  },
  {
    id: 'server-api',
    label: 'HTTP Server API',
    color: '#00d4ff',
    badge: isZh.value ? '服务化调度' : 'Server mode',
    cmd: `curl -X POST 'http://localhost:10601/api/submit?biz_date=20261211' \\
  -H 'Content-Type: application/json' --data-binary @job/orders.json`,
    output: [
      'HTTP/1.1 200 OK',
      '{ "taskId": "8f3c2a1d-9b4e-4c1a-8e2f-7d6b5a4c3e21" }',
      '',
      '# GET /api/status?taskId=8f3c2a1d-9b4e-4c1a-8e2f-7d6b5a4c3e21',
      '{ "status": "SUCCESS", "result": "Job executed.", "error": "" }',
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

const genCmdRaw = `# 自动探测源表结构、主键并加密密码，秒级生成上方完整 JSON
bin/addax.sh gen mysql://root@10.0.0.12:3306/ods --table orders \\
  --to clickhouse://default@10.0.0.20:8123/dw --table orders \\
  --password-env SRC_PASS \\
  --channel 4 \\
  --output job/orders.json

# 运行作业
bin/addax.sh job/orders.json`

const genCmdRawEn = `# Probe source schema & primary key, encrypt password, and emit ready-to-run JSON
bin/addax.sh gen mysql://root@10.0.0.12:3306/ods --table orders \\
  --to clickhouse://default@10.0.0.20:8123/dw --table orders \\
  --password-env SRC_PASS \\
  --channel 4 \\
  --output job/orders.json

# Run the job
bin/addax.sh job/orders.json`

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
  { name: 'SAP HANA', logo: 'sap', category: 'rdbms', mode: 'R/W', slug: 'reader/hanareader' },
  { name: 'Greenplum', logo: 'greenplum', category: 'rdbms', mode: 'W', slug: 'writer/greenplumwriter' },
  { name: 'Sybase', logo: 'sybase', category: 'rdbms', mode: 'R/W', slug: 'reader/sybasereader' },
  { name: 'SQLite', logo: 'sqlite', category: 'rdbms', mode: 'R/W', slug: 'reader/sqlitereader' },
  { name: 'Access', logo: 'access', category: 'rdbms', mode: 'R/W', slug: 'reader/accessreader' },
  { name: 'DBF', logo: 'dbase', category: 'rdbms', mode: 'R/W', slug: 'reader/dbfreader' },
  { name: 'RDBMS (JDBC)', logo: 'db2', category: 'rdbms', mode: 'R/W', slug: 'reader/rdbmsreader' },
  // OLAP
  { name: 'Google BigQuery', logo: 'bigquery', category: 'olap', mode: 'R/W', slug: 'reader/bigqueryreader' },
  { name: 'ClickHouse', logo: 'clickhouse', category: 'olap', mode: 'R/W', slug: 'reader/clickhousereader' },
  { name: 'Apache Doris', logo: 'doris', category: 'olap', mode: 'R/W', slug: 'reader/dorisreader' },
  { name: 'StarRocks', logo: 'starrocks', category: 'olap', mode: 'W', slug: 'writer/starrockswriter' },
  { name: 'Databend', logo: 'databend', category: 'olap', mode: 'R/W', slug: 'reader/databendreader' },
  { name: 'DuckDB', logo: 'duckdb', category: 'olap', mode: 'R/W', slug: 'reader/duckdbreader' },
  // Lake & File
  { name: 'Apache Iceberg', logo: 'iceberg', category: 'lake', mode: 'R/W', slug: 'reader/icebergreader' },
  { name: 'Delta Lake', logo: 'deltalake', category: 'lake', mode: 'R/W', slug: 'reader/deltalakereader' },
  { name: 'Apache Paimon', logo: 'paimon', category: 'lake', mode: 'R/W', slug: 'reader/paimonreader' },
  { name: 'Apache Hive', logo: 'hive', category: 'lake', mode: 'R', slug: 'reader/hivereader' },
  { name: 'Apache Kudu', logo: 'kudu', category: 'lake', mode: 'R/W', slug: 'reader/kudureader' },
  { name: 'HDFS', logo: 'hdfs', category: 'lake', mode: 'R/W', slug: 'reader/hdfsreader' },
  { name: 'Amazon S3', logo: 's3', category: 'lake', mode: 'R/W', slug: 'reader/s3reader' },
  { name: 'Excel', logo: 'excel', category: 'lake', mode: 'R/W', slug: 'reader/excelreader' },
  { name: 'FTP / SFTP', logo: 'ftp', category: 'lake', mode: 'R/W', slug: 'reader/ftpreader' },
  { name: 'JSON File', logo: 'json', category: 'lake', mode: 'R', slug: 'reader/jsonfilereader' },
  { name: 'Text / CSV', logo: 'stream', category: 'lake', mode: 'R/W', slug: 'reader/txtfilereader' },
  { name: 'HTTP / REST', logo: 'http', category: 'lake', mode: 'R', slug: 'reader/httpreader' },
  // NoSQL & Search
  { name: 'Elasticsearch', logo: 'elasticsearch', category: 'nosql', mode: 'R/W', slug: 'reader/elasticsearchreader' },
  { name: 'MongoDB', logo: 'mongodb', category: 'nosql', mode: 'R/W', slug: 'reader/mongodbreader' },
  { name: 'Redis', logo: 'redis', category: 'nosql', mode: 'R/W', slug: 'reader/redisreader' },
  { name: 'Cassandra', logo: 'cassandra', category: 'nosql', mode: 'R/W', slug: 'reader/cassandrareader' },
  { name: 'HBase 2.0+', logo: 'hbase', category: 'nosql', mode: 'R/W', slug: 'reader/hbase20xreader' },
  // Time-series & Streaming
  { name: 'Apache Kafka', logo: 'kafka', category: 'stream', mode: 'R/W', slug: 'reader/kafkareader' },
  { name: 'TDengine', logo: 'tdengine', category: 'stream', mode: 'R/W', slug: 'reader/tdenginereader' },
  { name: 'InfluxDB 2', logo: 'influxdata', category: 'stream', mode: 'R/W', slug: 'reader/influxdb2reader' },
  { name: 'Apache IoTDB', logo: 'iotdb', category: 'stream', mode: 'R/W', slug: 'reader/iotdbreader' },
]

const activeCategory = ref<ConnectorCategory>('all')

const categoryTabs = computed(() => [
  { id: 'all' as const, label: isZh.value ? '全部 (36)' : 'All (36)' },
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
      badge: '开源异构数据同步引擎 · Apache 2.0 协议',
      heroTitle1: '异构数据源，',
      heroTitle2: '一份 JSON 搞定同步',
      heroSub:
        '快速、通用的开源 ETL 引擎，内置 74 个读写插件，覆盖 36+ 数据库、数据湖与消息流。支持 bin/addax.sh gen 自动探测生成配置，也支持 HTTP 服务端异步调度。',
      ctaPrimary: '快速开始',
      ctaSecondary: '查看插件矩阵',
      heroNote: '支持 Docker / 一键脚本 · 无需编写代码 · 开箱即用',
      stats: [
        { num: '74', label: '内置读写插件' },
        { num: '36+', label: '支持的数据源' },
        { num: '8+ 年', label: '持续活跃维护' },
        { num: '0 代码', label: '声明式 JSON 同步' },
      ],
      featuresEyebrow: '核心能力',
      featuresTitle: '从配置生成到生产运维，全链路覆盖',
      features: [
        {
          icon: 'plugin',
          title: '74 个开箱即用连接器',
          desc: '覆盖 MySQL、Oracle、ClickHouse、BigQuery、Doris、Iceberg、Delta Lake、Paimon、HDFS、Kafka、Elasticsearch 等主流存储，按需自由组合。',
          slug: 'plugins',
          linkText: '浏览插件总览',
        },
        {
          icon: 'spark',
          title: 'bin/addax.sh gen 一键生成配置',
          desc: '自动探测源表结构、主键与列类型，内置密码加密，把编写 JSON 的时间从分钟级降到秒级。',
          slug: 'gen',
          linkText: '了解 bin/addax.sh gen',
        },
        {
          icon: 'transform',
          title: '传输中实时数据转换',
          desc: '内置脱敏、补全、过滤、替换与类型转换，并支持 Groovy 自定义逻辑，轻松应对真实业务中的脏数据。',
          slug: 'transformer',
          linkText: '了解数据转换',
        },
        {
          icon: 'server',
          title: 'CLI 与 HTTP Server 双模式',
          desc: '命令行直接运行，或通过 Server API 提交 JSON/YAML 作业，独立 JVM 进程隔离并输出完整统计报告。',
          slug: 'server',
          linkText: '了解服务端模式',
        },
      ],
      codeEyebrow: '声明式配置',
      codeTitle: '一份 JSON，或一行命令自动生成',
      codeDesc:
        '使用统一的 JSON 结构声明 reader、writer 与流控策略；在 master 分支中，connection 统一为简洁对象结构，配合 ${enc:...} 加密凭据即可安全上生产。',
      codePoints: [
        { strong: '强类型传输', text: '列级类型校验与脏数据阈值控制，提前拦截异常记录' },
        { strong: '自动生成配置', text: 'bin/addax.sh gen 探测表结构与主键，自动填入 splitPk' },
        { strong: '可观测统计报告', text: '每次运行输出读写行数、吞吐速度与错误率统计' },
      ],
      connectorsTitle: '覆盖主流数据技术栈',
      connectorsDesc: '点击任意数据源卡片，直达对应插件的配置示例与参数说明。',
      connectorsCta: '查看完整读写插件矩阵',
      workflowTitle: '三步跑通数据同步',
      workflowSteps: [
        { num: '01', title: '安装 Addax', desc: '通过 Docker 镜像、一键安装脚本或发行包快速就绪。' },
        { num: '02', title: '生成或编写 JSON', desc: '用 bin/addax.sh gen 自动探测表结构生成配置，或按模板自定义。' },
        { num: '03', title: '运行与监控', desc: '通过 bin/addax.sh 或 HTTP Server 执行，查看统计报告。' },
      ],
      resourcesTitle: '继续深入了解',
      resources: [
        { title: '项目简介与架构', desc: '了解 Addax 的星型传输架构、TaskGroup 调度与核心优势', slug: 'introduction', icon: 'book' },
        { title: '快速开始', desc: '几分钟内完成安装并运行第一个数据同步作业', slug: 'quick-start', icon: 'rocket' },
        { title: '作业配置规范', desc: '掌握 setting、content、core 与变量替换的完整写法', slug: 'job-setup', icon: 'code' },
        { title: '插件开发指南', desc: '基于标准接口为内部数据源开发自定义 Reader / Writer', slug: 'plugin-development', icon: 'puzzle' },
      ],
      ctaTitle: '开始构建你的数据同步管道',
      ctaDesc: '几分钟内安装 Addax，用一行命令或一份 JSON 跑通第一个同步作业。',
    }
  }
  return {
    badge: 'Open-source heterogeneous ETL engine · Apache 2.0',
    heroTitle1: 'Heterogeneous sources,',
    heroTitle2: 'one JSON to sync them all',
    heroSub:
      'A fast, versatile open-source ETL engine with 74 built-in reader & writer plugins across 36+ databases, data lakes, and streams. Auto-generate configs with bin/addax.sh gen or submit jobs via HTTP Server.',
    ctaPrimary: 'Quick Start',
    ctaSecondary: 'Browse Plugins',
    heroNote: 'Docker & one-line installer · Zero code · Ready out of the box',
    stats: [
      { num: '74', label: 'Reader & writer plugins' },
      { num: '36+', label: 'Data sources' },
      { num: '8+ yrs', label: 'Active maintenance' },
      { num: 'Zero code', label: 'Declarative JSON sync' },
    ],
    featuresEyebrow: 'Core capabilities',
    featuresTitle: 'From config generation to production operations',
    features: [
      {
        icon: 'plugin',
        title: '74 ready-to-use connectors',
        desc: 'Cover MySQL, Oracle, ClickHouse, BigQuery, Doris, Iceberg, Delta Lake, Paimon, HDFS, Kafka, Elasticsearch, and more — mix and match freely.',
        slug: 'plugins',
        linkText: 'Browse plugin matrix',
      },
      {
        icon: 'spark',
        title: 'Auto-generate with bin/addax.sh gen',
        desc: 'Probe source schemas, primary keys, and column types automatically with built-in password encryption in seconds.',
        slug: 'gen',
        linkText: 'Explore bin/addax.sh gen',
      },
      {
        icon: 'transform',
        title: 'In-flight data transformation',
        desc: 'Built-in masking, padding, filtering, replacement, and Groovy custom logic for messy real-world data.',
        slug: 'transformer',
        linkText: 'Learn about transforms',
      },
      {
        icon: 'server',
        title: 'CLI & HTTP Server modes',
        desc: 'Run from the shell or submit JSON/YAML jobs over REST with isolated JVM processes and full stats reports.',
        slug: 'server',
        linkText: 'Explore Server mode',
      },
    ],
    codeEyebrow: 'Declarative config',
    codeTitle: 'One JSON file — or generate it in one command',
    codeDesc:
      'Declare reader, writer, and flow control in a clean JSON structure. On master, connection is unified as a single object with ${enc:...} encrypted credentials.',
    codePoints: [
      { strong: 'Strong-typed transport', text: 'Column-level type validation and error-limit thresholds catch dirty data early' },
      { strong: 'Schema-aware generator', text: 'bin/addax.sh gen probes columns and primary keys to fill splitPk automatically' },
      { strong: 'Observable stats reports', text: 'Every run emits read/write counts, throughput, and error metrics' },
    ],
    connectorsTitle: 'Connect to your entire data stack',
    connectorsDesc: 'Click any data source card to jump straight to its plugin configuration and parameter reference.',
    connectorsCta: 'View full Reader / Writer matrix',
    workflowTitle: 'Get started in 3 steps',
    workflowSteps: [
      { num: '01', title: 'Install Addax', desc: 'Start with Docker, the one-line installer, or a release tarball.' },
      { num: '02', title: 'Generate or write JSON', desc: 'Use bin/addax.sh gen to probe schemas automatically, or customize a template.' },
      { num: '03', title: 'Run & observe', desc: 'Execute via bin/addax.sh or HTTP Server and inspect the stats report.' },
    ],
    resourcesTitle: 'Dive deeper into Addax',
    resources: [
      { title: 'Introduction & Architecture', desc: 'Learn the star-topology design, TaskGroup scheduling, and core advantages', slug: 'introduction', icon: 'book' },
      { title: 'Quick Start', desc: 'Install Addax and run your first synchronization job in minutes', slug: 'quick-start', icon: 'rocket' },
      { title: 'Job Configuration', desc: 'Master setting, content, core overrides, and runtime variables', slug: 'job-setup', icon: 'code' },
      { title: 'Plugin Development', desc: 'Build custom Reader or Writer plugins for internal systems', slug: 'plugin-development', icon: 'puzzle' },
    ],
    ctaTitle: 'Start building your data pipeline',
    ctaDesc: 'Install Addax in minutes and run your first sync job with a single command or JSON file.',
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
                  bin/addax.sh gen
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
