import type { HeadConfig } from 'vitepress'
import { defineVersionedConfig } from '@viteplus/versions'

const readerPlugins = [
  { path: 'reader/bigqueryreader', name: 'BigQuery Reader' },
  { path: 'reader/cassandrareader', name: 'Cassandra Reader' },
  { path: 'reader/clickhousereader', name: 'ClickHouse Reader' },
  { path: 'reader/databendreader', name: 'Databend Reader' },
  { path: 'reader/db2reader', name: 'DB2 Reader' },
  { path: 'reader/dbfreader', name: 'DBF Reader' },
  { path: 'reader/dmreader', name: 'DM (达梦) Reader' },
  { path: 'reader/dorisreader', name: 'Doris Reader' },
  { path: 'reader/elasticsearchreader', name: 'Elasticsearch Reader' },
  { path: 'reader/excelreader', name: 'Excel Reader' },
  { path: 'reader/ftpreader', name: 'FTP / SFTP Reader' },
  { path: 'reader/greenplumreader', name: 'Greenplum Reader' },
  { path: 'reader/hanareader', name: 'HANA Reader' },
  { path: 'reader/hdfsreader', name: 'HDFS Reader' },
  { path: 'reader/hivereader', name: 'Hive Reader' },
  { path: 'reader/httpreader', name: 'HTTP Reader' },
  { path: 'reader/influxdb2reader', name: 'InfluxDB 2 Reader' },
  { path: 'reader/iotdbreader', name: 'IoTDB Reader' },
  { path: 'reader/jdbcbridgereader', name: 'JDBC Bridge Reader' },
  { path: 'reader/jsonfilereader', name: 'JSON File Reader' },
  { path: 'reader/kafkareader', name: 'Kafka Reader' },
  { path: 'reader/kingbasereader', name: 'Kingbase (人大金仓) Reader' },
  { path: 'reader/mongodbreader', name: 'MongoDB Reader' },
  { path: 'reader/mysqlreader', name: 'MySQL Reader' },
  { path: 'reader/oceanbasereader', name: 'OceanBase Reader' },
  { path: 'reader/oraclereader', name: 'Oracle Reader' },
  { path: 'reader/postgresqlreader', name: 'PostgreSQL Reader' },
  { path: 'reader/rdbmsreader', name: 'RDBMS Reader' },
  { path: 'reader/redisreader', name: 'Redis Reader' },
  { path: 'reader/s3reader', name: 'S3 Reader' },
  { path: 'reader/sqlitereader', name: 'SQLite Reader' },
  { path: 'reader/sqlserverreader', name: 'SQL Server Reader' },
  { path: 'reader/starrocksreader', name: 'StarRocks Reader' },
  { path: 'reader/streamreader', name: 'Stream Reader' },
  { path: 'reader/sybasereader', name: 'Sybase Reader' },
  { path: 'reader/tdenginereader', name: 'TDengine Reader' },
  { path: 'reader/txtfilereader', name: 'Text File Reader' },
]

const writerPlugins = [
  { path: 'writer/bigquerywriter', name: 'BigQuery Writer' },
  { path: 'writer/cassandrawriter', name: 'Cassandra Writer' },
  { path: 'writer/clickhousewriter', name: 'ClickHouse Writer' },
  { path: 'writer/databendwriter', name: 'Databend Writer' },
  { path: 'writer/db2writer', name: 'DB2 Writer' },
  { path: 'writer/dbfwriter', name: 'DBF Writer' },
  { path: 'writer/dmwriter', name: 'DM (达梦) Writer' },
  { path: 'writer/doriswriter', name: 'Doris Writer' },
  { path: 'writer/elasticsearchwriter', name: 'Elasticsearch Writer' },
  { path: 'writer/excelwriter', name: 'Excel Writer' },
  { path: 'writer/ftpwriter', name: 'FTP / SFTP Writer' },
  { path: 'writer/greenplumwriter', name: 'Greenplum Writer' },
  { path: 'writer/hanawriter', name: 'HANA Writer' },
  { path: 'writer/hdfswriter', name: 'HDFS Writer' },
  { path: 'writer/httpwriter', name: 'HTTP Writer' },
  { path: 'writer/influxdb2writer', name: 'InfluxDB 2 Writer' },
  { path: 'writer/iotdbwriter', name: 'IoTDB Writer' },
  { path: 'writer/jdbcbridgewriter', name: 'JDBC Bridge Writer' },
  { path: 'writer/jsonfilewriter', name: 'JSON File Writer' },
  { path: 'writer/kafkawriter', name: 'Kafka Writer' },
  { path: 'writer/kingbasewriter', name: 'Kingbase (人大金仓) Writer' },
  { path: 'writer/mongodbwriter', name: 'MongoDB Writer' },
  { path: 'writer/mysqlwriter', name: 'MySQL Writer' },
  { path: 'writer/oceanbasewriter', name: 'OceanBase Writer' },
  { path: 'writer/oraclewriter', name: 'Oracle Writer' },
  { path: 'writer/postgresqlwriter', name: 'PostgreSQL Writer' },
  { path: 'writer/rdbmswriter', name: 'RDBMS Writer' },
  { path: 'writer/rediswriter', name: 'Redis Writer' },
  { path: 'writer/s3writer', name: 'S3 Writer' },
  { path: 'writer/sqlitewriter', name: 'SQLite Writer' },
  { path: 'writer/sqlserverwriter', name: 'SQL Server Writer' },
  { path: 'writer/starrockswriter', name: 'StarRocks Writer' },
  { path: 'writer/streamwriter', name: 'Stream Writer' },
  { path: 'writer/sybasewriter', name: 'Sybase Writer' },
  { path: 'writer/tdenginewriter', name: 'TDengine Writer' },
  { path: 'writer/txtfilewriter', name: 'Text File Writer' },
]

const enReaderNavItems = readerPlugins.map(plugin => ({
  text: plugin.name,
  link: `/en/${plugin.path}`
}))

const zhReaderNavItems = readerPlugins.map(plugin => ({
  text: plugin.name,
  link: `/${plugin.path}`
}))

const enWriterNavItems = writerPlugins.map(plugin => ({
  text: plugin.name,
  link: `/en/${plugin.path}`
}))

const zhWriterNavItems = writerPlugins.map(plugin => ({
  text: plugin.name,
  link: `/${plugin.path}`
}))

const enNav = [
  { text: 'Home', link: '/en/' },
  { text: 'Quickstart', link: '/en/quick-start' },
  { text: 'Docs', link: '/en/introduction' },
  { text: 'Plugins', link: '/en/plugins' },
  { component: 'VersionSwitcher' },
]

const enSidebar = [
  { text: 'Getting Started', items: [
    { text: 'Introduction', link: '/en/introduction' },
    { text: 'Quick Start', link: '/en/quick-start' },
    { text: 'Migrating from Java', link: '/en/migration' },
  ]},
  { text: 'Core Guides', items: [
    { text: 'Job Configuration', link: '/en/job-setup' },
    { text: 'Transformer', link: '/en/transformer' },
    { text: 'Encrypt Password', link: '/en/encrypt-password' },
    { text: 'Shared JDBC Bridge', link: '/en/jdbc-bridge' },
  ]},
  { text: 'Operations', items: [
    { text: 'Command Line', link: '/en/commandline' },
    { text: 'Logging & Stats', link: '/en/statistic-report' },
  ]},
  { text: 'Plugins', items: [
    { text: 'Plugins Overview', link: '/en/plugins' },
    { text: 'Reader Plugins', collapsed: true, items: enReaderNavItems },
    { text: 'Writer Plugins', collapsed: true, items: enWriterNavItems },
  ]},
  { text: 'Developer', items: [
    { text: 'Plugin Development', link: '/en/plugin-development' },
    { text: 'Debugging', link: '/en/debug' },
  ]}
]

const zhNav = [
  { text: '首页', link: '/' },
  { text: '快速开始', link: '/quick-start' },
  { text: '文档', link: '/introduction' },
  { text: '插件', link: '/plugins' },
  { component: 'VersionSwitcher' },
]

const zhSidebar = [
  { text: '入门', items: [
    { text: '简介', link: '/introduction' },
    { text: '快速开始', link: '/quick-start' },
    { text: '从 Java 版迁移', link: '/migration' },
  ]},
  { text: '核心配置', items: [
    { text: '作业配置', link: '/job-setup' },
    { text: '数据转换', link: '/transformer' },
    { text: '密码加密', link: '/encrypt-password' },
    { text: '共享 JDBC Bridge', link: '/jdbc-bridge' },
  ]},
  { text: '运行与运维', items: [
    { text: '命令行', link: '/commandline' },
    { text: '日志与统计', link: '/statistic-report' },
    { text: 'SQLite 部署与备份', link: '/sqlite-backup' },
  ]},
  { text: '插件参考', items: [
    { text: '插件总览', link: '/plugins' },
    { text: '读取插件', collapsed: true, items: zhReaderNavItems },
    { text: '写入插件', collapsed: true, items: zhWriterNavItems },
  ]},
  { text: '开发者', items: [
    { text: '插件开发', link: '/plugin-development' },
    { text: '源码调试', link: '/debug' },
  ]}
]

const SITE_URL = 'https://next.addax.wgzhao.com'
const SITE_TITLE = 'Addax Documentation'
const SOCIAL_IMAGE = `${SITE_URL}/images/social-preview.png`

// Chat clients and search engines read these before any page content, so this is
// the first thing a shared link says about Addax. The image is the same card the
// GitHub repo uses, so a link to either surface looks identical.
const socialMeta: HeadConfig[] = [
  // Without a declared icon every page load also requests /favicon.ico, which
  // this site does not serve and which shows up as a console 404.
  ['link', { rel: 'icon', type: 'image/svg+xml', href: '/images/logo.svg' }],
  ['meta', { property: 'og:type', content: 'website' }],
  ['meta', { property: 'og:site_name', content: 'Addax' }],
  ['meta', { property: 'og:image', content: SOCIAL_IMAGE }],
  ['meta', { property: 'og:image:width', content: '1280' }],
  ['meta', { property: 'og:image:height', content: '640' }],
  ['meta', { property: 'og:image:alt', content: 'Addax — Any source. Any target. Fast.' }],
  ['meta', { name: 'twitter:card', content: 'summary_large_image' }],
  ['meta', { name: 'twitter:image', content: SOCIAL_IMAGE }],
]

// https://vitepress.dev/reference/site-config
export default defineVersionedConfig({
  // @viteplus/versions folds this into its own root, so sources/archive below
  // resolve to docs/src and docs/archive. Keeping .vitepress at the repo root
  // also keeps `vitepress build` and .vitepress/dist, which is what the
  // Cloudflare Pages VitePress preset expects.
  srcDir: 'docs',
  // Shared Markdown fragments are included by pages, not rendered on their own.
  srcExclude: ['**/_partials/**'],
  versionsConfig: {
    // The root serves docs/src, which tracks the Addax master branch, so it is
    // labelled after that branch rather than "latest" — the old mkdocs site sent
    // / to the newest release and kept master at /develop/, and reusing "latest"
    // here would imply the root is a released version when it is not.
    //
    // It also cannot be a released version number: @viteplus/versions builds its
    // version list from the archive subfolders only, and the switcher renders
    // currentVersion separately whenever you are not on it, so a version number
    // that also exists in the archive would be listed twice on every archived page.
    current: 'next',
    // Stay on @viteplus/versions 2.x: v3 publishes every version under its own
    // segment and turns `/` into a redirect to `/next/`, which would break
    // every existing Addax docs URL and the clean-URL contract in the README.
    sources: 'src',
    archive: 'archive',
    versionSwitcher: false
  },
  title: SITE_TITLE,
  description: 'A high-throughput, pure-Go offline batch data ingestion engine with 73 built-in reader & writer plugins across RDBMS, OLAP, HDFS/S3, and NoSQL sources',
  // Vercel already 308-redirects /page.html to /page, so without this the sitemap
  // and every og:url would point at a redirect instead of the served URL.
  cleanUrls: true,
  head: socialMeta,
  markdown: {
    // VitePress 2 derives width/height from local images automatically, so the
    // only thing left is to keep long pages from fetching every screenshot at
    // once. Lazy loading starts below-the-fold images only as they scroll in.
    image: { lazyLoad: true },
    container: {
      // Registered here so each locale can give it its own title; a container
      // registered per locale is not supported.
      customContainers: { success: '成功' },
    },
  },
  locales: {
    root: {
      label: ' 中文',
      lang: 'zh',
      // Build-time strings baked into the markdown: container titles and the
      // code block copy button. Without these the Chinese pages show the
      // English defaults TIP / WARNING / Details.
      markdown: {
        container: {
          tipLabel: '提示',
          infoLabel: '信息',
          warningLabel: '警告',
          dangerLabel: '危险',
          detailsLabel: '详细信息',
          noteLabel: '注意',
          importantLabel: '重要',
          cautionLabel: '谨慎',
        },
        codeCopyButton: {
          tooltipText: '复制代码',
          copiedText: '已复制',
        },
      },
      themeConfig: {
        // https://vitepress.dev/reference/default-theme-config
        logo: '/images/logo.svg',
        nav: zhNav,
        sidebar: zhSidebar,
        search: {
          provider: 'local',
          options: {
            translations: {
              button: { buttonText: '搜索', buttonAriaLabel: '搜索文档' },
              modal: {
                displayDetails: '显示详细列表',
                resetButtonTitle: '重置搜索',
                backButtonTitle: '关闭搜索',
                noResultsText: '没有找到结果',
                footer: {
                  selectText: '选择',
                  selectKeyAriaLabel: '回车',
                  navigateText: '切换',
                  navigateUpKeyAriaLabel: '上箭头',
                  navigateDownKeyAriaLabel: '下箭头',
                  closeText: '关闭',
                  closeKeyAriaLabel: 'Esc',
                },
              },
            },
          },
        },
        socialLinks: [
          { icon: 'github', link: 'https://github.com/wgzhao/addax' }
        ]
      }
    },
    en: {
      label: 'English',
      lang: 'en',
      markdown: {
        container: {
          customContainers: { success: 'Success' },
        },
        codeCopyButton: {
          tooltipText: 'Copy code',
          copiedText: 'Copied',
        },
      },
      themeConfig: {
        logo: '/images/logo.svg',
        nav: enNav,
        sidebar: enSidebar,
        search: { provider: 'local' },
        // The root theme config carries the Chinese UI strings; every visible
        // label has to be repeated here or English pages inherit them.
        outline: {
          level: [2, 3],
          label: 'On this page'
        },
        docFooter: {
          prev: 'Previous page',
          next: 'Next page'
        },
        returnToTopLabel: 'Return to top',
        sidebarMenuLabel: 'Menu',
        darkModeSwitchLabel: 'Appearance',
        lastUpdated: {
          text: 'Last updated',
          formatOptions: { dateStyle: 'medium', forceLocale: true }
        },
        footer: {
          message: 'Released under the <a href="https://github.com/wgzhao/Addax/blob/next/LICENSE">Apache License 2.0</a>.',
          copyright: 'Copyright © 2019-present <a href="https://github.com/wgzhao">Steven Zhao</a>'
        },
        socialLinks: [
          { icon: 'github', link: 'https://github.com/wgzhao/addax' }
        ]
      }
    }
  },
  mermaid:{
    //mermaidConfig !theme here works for light mode since dark theme is forced in dark mode
  },
  sitemap: {
    hostname: SITE_URL
  },
  transformHead({ pageData, title, description }) {
    // Match the URLs VitePress puts in the sitemap: index.md collapses to the
    // directory, every other page drops its extension.
    const path = pageData.relativePath.replace(/(^|\/)index\.md$/, '$1').replace(/\.md$/, '')
    const url = `${SITE_URL}/${path}`
    // VitePress appends the site title; a share card reads better without it.
    const suffix = ` | ${SITE_TITLE}`
    const ogTitle = title.endsWith(suffix) ? title.slice(0, -suffix.length) : title
    return [
      ['meta', { property: 'og:title', content: ogTitle }],
      ['meta', { property: 'og:description', content: description }],
      ['meta', { property: 'og:url', content: url }],
      ['meta', { property: 'og:locale', content: path.startsWith('en/') ? 'en_US' : 'zh_CN' }],
      ['meta', { name: 'twitter:title', content: ogTitle }],
      ['meta', { name: 'twitter:description', content: description }],
    ]
  },
  lastUpdated: true,
  themeConfig: {
    // The local search provider is resolved from this site-level themeConfig
    // (locales only tune its translations), so it has to be declared here or
    // the navbar renders no search button at all.
    search: { provider: 'local' },
    outline: {
      level: [2, 3],
      label: '本页目录'
    },
    docFooter: {
      prev: '上一页',
      next: '下一页'
    },
    returnToTopLabel: '回到顶部',
    sidebarMenuLabel: '菜单',
    darkModeSwitchLabel: '主题',
    lastUpdated: {
      text: '最后更新于',
      // Without forceLocale the date follows the visitor's browser language,
      // so an English page can show a Chinese date (and the reverse).
      formatOptions: { dateStyle: 'medium', forceLocale: true }
    },
    // Mark links that leave addax.wgzhao.com, and give warnings and cautions
    // distinct severity colors instead of GitHub's shared red.
    externalLinkIcon: true,
    gradedContainers: true,
    footer: {
      message: '基于 <a href="https://github.com/wgzhao/Addax/blob/next/LICENSE">Apache License 2.0</a> 发布。',
      copyright: 'Copyright © 2019-present <a href="https://github.com/wgzhao">Steven Zhao</a>'
    }
  }
})
