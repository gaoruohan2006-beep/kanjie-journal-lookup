# 刊界

一个可直接查询中科院分区、JCR 分区、新锐分区、影响因子及期刊资料的浅色系网站。

## 在线访问

- GitHub Pages：<https://gaoruohan2006-beep.github.io/kanjie-journal-lookup/>
- Sites：<https://kanjie-journal-lookup.gaoruohan2006.chatgpt.site>

## 数据范围

- 中科院期刊分区表 2025：21,772 条
- JCR 2025 / JIF 2025：22,643 条（2026 年发布）
- 新锐期刊分区表 2026：22,299 条
- 合并期刊目录：23,051 条

数据主要来自 [hitfyd/ShowJCR](https://github.com/hitfyd/ShowJCR) 提供的社区年度镜像，并按 ISSN 优先合并。数据仅供学习、选刊初筛和科研检索参考；正式投稿、毕业审核、职称评审或科研管理请以各官方平台为准。

## 本地运行

```bash
npm ci
npm run dev
```

构建 GitHub Pages 静态版本：

```bash
npm run build:pages
```

输出位于 `pages-dist/`。推送到 `main` 后，GitHub Actions 会自动部署 GitHub Pages。

## 技术结构

- React / TypeScript
- Next.js + vinext：Sites 版本
- Vite 静态构建：GitHub Pages 版本
- GitHub Actions：自动发布
