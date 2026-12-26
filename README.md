# Addax 文档（`next` — Go 引擎）

Addax Go 引擎（`next` 分支）官方文档站源码，基于 VitePress 构建，提供中英双语文档。

## 目录结构

| 路径 | 用途 |
| --- | --- |
| `docs/src/` | 当前 Go 引擎文档（中文根路径 + `en/` 英文路径） |
| `docs/archive/` | 后续 CalVer 发布版本的冻结快照目录 |
| `docs/public/` | 公共静态素材与图片 |
| `.vitepress/` | VitePress 站点配置与自定义主题 |

## 本地开发

```bash
npm install
npm run dev      # 本地预览
npm run build    # 构建静态站点至 .vitepress/dist
```
