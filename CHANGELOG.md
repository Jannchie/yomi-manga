## v0.3.8

[v0.3.7...v0.3.8](https://github.com/Jannchie/yomi-manga/compare/v0.3.7...v0.3.8)

### :sparkles: Features

- **web**: 中文界面的 `COSPLAY` 分类改名为「写真」；为英文同人志、英文单行本、英文短篇杂志、中文 3D 漫画、其他 3D 漫画补上中日英三种语言的名称 - By [Jannchie](mailto:jannchie@gmail.com) in [b14fdc9](https://github.com/Jannchie/yomi-manga/commit/b14fdc9)

## v0.3.7

[v0.3.6...v0.3.7](https://github.com/Jannchie/yomi-manga/compare/v0.3.6...v0.3.7)

### :sparkles: Features

- **api**: 记录作品的收录时间 `manga_meta.ingested_at`（入库时取第一张图片的 mtime，之后重新同步不覆盖），列表默认按收录时间倒序，再按发布时间、id 倒序，并加了对应索引；列表和详情接口返回 `ingestedAt`、`publishedAt` - By [Jannchie](mailto:jannchie@gmail.com) in [cc8a3b4](https://github.com/Jannchie/yomi-manga/commit/cc8a3b4)
- **web**: 作品卡片显示收录日期，阅读页的作品信息显示收录日期和发布日期 - By [Jannchie](mailto:jannchie@gmail.com) in [9f0ccb6](https://github.com/Jannchie/yomi-manga/commit/9f0ccb6)

### :wrench: Chores

- 新增一次性脚本 `scripts/backfill-ingested-at.py`，用第一张图片的 mtime 为存量作品补收录时间 - By [Jannchie](mailto:jannchie@gmail.com) in [7f1e403](https://github.com/Jannchie/yomi-manga/commit/7f1e403)

## v0.3.6

[v0.3.5...v0.3.6](https://github.com/Jannchie/yomi-manga/compare/v0.3.5...v0.3.6)

### :sparkles: Features

- **api**: 入库时为每本作品的封面计算 arthash 占位（圆形 24 个，102 字节），存入 `manga_meta.cover_hash`，列表和详情接口返回 `coverHash`；旧数据库启动时自动加列 - By [Jannchie](mailto:jannchie@gmail.com) in [0a533e0](https://github.com/Jannchie/yomi-manga/commit/0a533e0)
- **web**: 列表页和阅读页的封面在加载完成前先显示 arthash 解码出的占位，加载完再淡入真图 - By [Jannchie](mailto:jannchie@gmail.com) in [be98955](https://github.com/Jannchie/yomi-manga/commit/be98955)

### :wrench: Chores

- 新增一次性脚本 `scripts/backfill-cover-hash.py`，从服务器的缩略图缓存为存量作品补算封面 hash - By [Jannchie](mailto:jannchie@gmail.com) in [88b9b01](https://github.com/Jannchie/yomi-manga/commit/88b9b01)

## v0.3.5

[v0.3.4...v0.3.5](https://github.com/Jannchie/yomi-manga/compare/v0.3.4...v0.3.5)

### :construction_worker: CI

- 推送版本 tag 时由 GitHub Actions 构建 Docker 镜像并发布到 `ghcr.io/jannchie/yomi-manga`，不再在生产服务器上构建 - By [Jannchie](mailto:jannchie@gmail.com) in [976c585](https://github.com/Jannchie/yomi-manga/commit/976c585)

## v0.3.4

[v0.3.3...v0.3.4](https://github.com/Jannchie/yomi-manga/compare/v0.3.3...v0.3.4)

### :zap: Performance

- **web**: 阅读页默认直接请求原图，只有宽度超过 2400px 的页（跨页、超大扫描）请求 `w=1600&format=webp&q=80`，避免服务器逐页缩放拖慢翻页 - By [Jannchie](mailto:jannchie@gmail.com) in [40ccd9d](https://github.com/Jannchie/yomi-manga/commit/40ccd9d)

## v0.3.3

[v0.3.2...v0.3.3](https://github.com/Jannchie/yomi-manga/compare/v0.3.2...v0.3.3)

### :zap: Performance

- **web**: 阅读页按优先级加载图片：当前页优先，其后预加载下方 3 页、上方 1 页，同时最多 3 个请求，离开窗口的请求会被取消；打开作品时不再一次并发请求二十多张大图 - By [Jannchie](mailto:jannchie@gmail.com) in [d25feaf](https://github.com/Jannchie/yomi-manga/commit/d25feaf)

## v0.3.2

[v0.3.1...v0.3.2](https://github.com/Jannchie/yomi-manga/compare/v0.3.1...v0.3.2)

### :package: Build

- 在 pnpm-workspace.yaml 中用 allowBuilds 声明只允许 better-sqlite3 运行构建脚本，修复新版 pnpm 下 Docker 镜像构建失败 - By [Jannchie](mailto:jannchie@gmail.com) in [06490ab](https://github.com/Jannchie/yomi-manga/commit/06490ab)

## v0.3.1

[v0.3.0...v0.3.1](https://github.com/Jannchie/yomi-manga/compare/v0.3.0...v0.3.1)

### :package: Build

- 移除运行时未使用的 unstorage 依赖（连带 chokidar 4.0.3），新版 pnpm 在信任策略下也能构建镜像；`@jannchie/*` 自有包不受最低发布时长限制 - By [Jannchie](mailto:jannchie@gmail.com) in [10211a8](https://github.com/Jannchie/yomi-manga/commit/10211a8)

## v0.3.0

[v0.2.2...v0.3.0](https://github.com/Jannchie/yomi-manga/compare/v0.2.2...v0.3.0)

### :sparkles: Features

- **web**: 新增设计 token、中日文分别适配的字体栈（标题按假名自动选日文字形）和浅色 / 深色 / 跟随系统主题切换 - By [Jannchie](mailto:jannchie@gmail.com) in [6ee2f8e](https://github.com/Jannchie/yomi-manga/commit/6ee2f8e)
- **web**: 新增自绘下拉菜单、分页（支持跳页）和评分组件，图标统一使用 jannchie icons - By [Jannchie](mailto:jannchie@gmail.com) in [ecffd26](https://github.com/Jannchie/yomi-manga/commit/ecffd26)
- **web**: 重新设计书库页和阅读页：封面网格、分类筛选、搜索快捷键，阅读页自动隐藏顶栏、页码跳转、进度条、页宽调节和全屏 - By [Jannchie](mailto:jannchie@gmail.com) in [bde421a](https://github.com/Jannchie/yomi-manga/commit/bde421a)

### :art: Refactors

- **web**: 精简共用组件和样式，阅读页滚动处理改为每帧一次，图片加载状态不再触发重渲染 - By [Jannchie](mailto:jannchie@gmail.com) in [e4797d6](https://github.com/Jannchie/yomi-manga/commit/e4797d6)

### :lipstick: Styles

- 用 oxfmt 格式化全仓并修复 oxlint 警告 - By [Jannchie](mailto:jannchie@gmail.com) in [f645609](https://github.com/Jannchie/yomi-manga/commit/f645609)
- **web**: 布局统一到同一组栏线和基线，图标与内容边线对齐 - By [Jannchie](mailto:jannchie@gmail.com) in [bdab41f](https://github.com/Jannchie/yomi-manga/commit/bdab41f)
- **web**: 书库页和阅读页共用同一个顶栏 - By [Jannchie](mailto:jannchie@gmail.com) in [c2825cd](https://github.com/Jannchie/yomi-manga/commit/c2825cd)
- **web**: 移除鼠标悬停效果 - By [Jannchie](mailto:jannchie@gmail.com) in [f5342af](https://github.com/Jannchie/yomi-manga/commit/f5342af)

### :wrench: Chores

- 用 oxlint 和 oxfmt 替换 ESLint - By [Jannchie](mailto:jannchie@gmail.com) in [336bb0c](https://github.com/Jannchie/yomi-manga/commit/336bb0c)

## v0.2.2

[v0.2.1...v0.2.2](https://github.com/Jannchie/yomi-manga/compare/v0.2.1...v0.2.2)

### :art: Refactors

- **api,web**: split api routes and ui logic into separate modules - By [Jannchie](mailto:jannchie@gmail.com) in [8c59f40](https://github.com/Jannchie/yomi-manga/commit/8c59f40)

### :lipstick: Styles

- **web**: adjust layout and CSS variables for manga grid visuals - By [Jannchie](mailto:jannchie@gmail.com) in [3bddd87](https://github.com/Jannchie/yomi-manga/commit/3bddd87)

## v0.2.1

[v0.2.0...v0.2.1](https://github.com/Jannchie/yomi-manga/compare/v0.2.0...v0.2.1)

### :adhesive_bandage: Fixes

- **web**: improve layout markup && add iOS safari scroll fallbacks - By [Jannchie](mailto:jannchie@gmail.com) in [945fbe3](https://github.com/Jannchie/yomi-manga/commit/945fbe3)

## v0.2.0

[v0.1.0...v0.2.0](https://github.com/Jannchie/yomi-manga/compare/v0.1.0...v0.2.0)

### :sparkles: Features

- **web**: merge extracted bracket tags into manga tags - By [Jannchie](mailto:jannchie@gmail.com) in [ce98ae8](https://github.com/Jannchie/yomi-manga/commit/ce98ae8)

### :wrench: Chores

- bump deps && tighten docker push safety - By [Jannchie](mailto:jannchie@gmail.com) in [6e553ff](https://github.com/Jannchie/yomi-manga/commit/6e553ff)

## v0.1.0

[879962ee4e5e602ff4e9dc2240a6b4aaab8e870e...v0.1.0](https://github.com/Jannchie/yomi-manga/compare/879962ee4e5e602ff4e9dc2240a6b4aaab8e870e...v0.1.0)

### :sparkles: Features

- **api**: add image concurrency limiter && docker build/push script - By [Jannchie](mailto:jannchie@gmail.com) in [04e7abb](https://github.com/Jannchie/yomi-manga/commit/04e7abb)
- **docker**: add docker compose, nginx and supervisord runtime - By [Jannchie](mailto:jannchie@gmail.com) in [b4c8fbf](https://github.com/Jannchie/yomi-manga/commit/b4c8fbf)
- **manga-list**: support 4-column grid on xl screens - By [Jannchie](mailto:jannchie@gmail.com) in [6e8f14b](https://github.com/Jannchie/yomi-manga/commit/6e8f14b)
- **manga-list**: add search functionality to manga list - By [Jannchie](mailto:jannchie@gmail.com) in [90705c0](https://github.com/Jannchie/yomi-manga/commit/90705c0)
- **manga-viewer**: show tags and category in viewer && add tag navigation - By [Jannchie](mailto:jannchie@gmail.com) in [bad3e7f](https://github.com/Jannchie/yomi-manga/commit/bad3e7f)
- **rating**: add manga rating feature - By [Jannchie](mailto:jannchie@gmail.com) in [eceb4d3](https://github.com/Jannchie/yomi-manga/commit/eceb4d3)
- **sync**: add fast sync mode with page-size caching - By [Jannchie](mailto:jannchie@gmail.com) in [b6fd932](https://github.com/Jannchie/yomi-manga/commit/b6fd932)
- **ui**: introduce auxline UI components and integrate throughout - By [Jannchie](mailto:jannchie@gmail.com) in [cad69f1](https://github.com/Jannchie/yomi-manga/commit/cad69f1)
- **web**: add icons and dynamic document titles - By [Jannchie](mailto:jannchie@gmail.com) in [85dfcea](https://github.com/Jannchie/yomi-manga/commit/85dfcea)
- **web**: add skeleton loaders and default 2-column layout - By [Jannchie](mailto:jannchie@gmail.com) in [861d1cc](https://github.com/Jannchie/yomi-manga/commit/861d1cc)
- **web**: add i18n support and responsive grid layout - By [Jannchie](mailto:jannchie@gmail.com) in [5b8aa2a](https://github.com/Jannchie/yomi-manga/commit/5b8aa2a)

### :art: Refactors

- **web**: remove unused type filter classes - By [Jannchie](mailto:jannchie@gmail.com) in [e520f34](https://github.com/Jannchie/yomi-manga/commit/e520f34)

### :memo: Documentation

- **readme**: add purpose section to readme && style manga list buttons - By [Jannchie](mailto:jannchie@gmail.com) in [69b468f](https://github.com/Jannchie/yomi-manga/commit/69b468f)
- add repository guidelines and update readme - By [Jannchie](mailto:jannchie@gmail.com) in [88413cf](https://github.com/Jannchie/yomi-manga/commit/88413cf)

### :wrench: Chores

- add dockerfiles and docker docs - By [Jannchie](mailto:jannchie@gmail.com) in [8ffb745](https://github.com/Jannchie/yomi-manga/commit/8ffb745)
