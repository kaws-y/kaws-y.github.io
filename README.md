# kaws-y.github.io — 知识花园（Knowledge Garden）

> 基于 Jekyll + GitHub Pages 的纯静态个人站点：博客文章 + 软考高级「系统架构设计师」备考知识库（14 章知识库 + 7 个案例专题）。
> 已从 Hux Blog 模板全面迁移到自研 **KG（Knowledge Garden）UI**：暗色唯一模式、模块化导航、三栏阅读器、站内搜索、收藏/进度、PWA 离线。
>
> 本文件在 `_config.yml` 的 `exclude` 中，**不会发布到站点**。

---

## 一、一图看懂：请求是怎么变成页面的

```
浏览器
  │
  │  访问 https://kaws-y.github.io/xxx/
  ▼
GitHub Pages（用户站点，push master 即自动构建）
  │  jekyll build：Liquid 模板 + Markdown + _data/kg.yml
  ▼
全静态 HTML / CSS / JS（构建期完成，无服务端、无数据库）
  │
  ├── 运行期 JS（assets/kg/js/）：导航、搜索、收藏、阅读进度（暗色唯一，无主题切换）
  ├── 第三方（按需）：Gitalk 评论、MathJax 公式
  └── Service Worker（sw.js）：PWA 离线缓存（静态资源 cache-first，HTML network-first）
```

**核心心智模型**：`_data/kg.yml`（结构） + `_posts/ & docs/`（内容） + `_layouts/ & _includes/`（模板） + `assets/kg/`（样式脚本） = 站点。改导航/栏目改 kg.yml，加内容放 _posts 或 docs，改外观改 assets/kg/css。

---

## 二、技术栈与项目分层

### 2.1 分层总览（自上而下）

| 层 | 位置 | 职责 | 说明 |
| --- | --- | --- | --- |
| **① 配置层** | `_config.yml` | 站点全局配置 | 标题/URL/插件(jekyll-paginate、jekyll-sitemap)/exclude/评论开关 |
| **② 数据层** | `_data/kg.yml` | 站点的「信息架构」 | 品牌名、4 大模块、专题（track）、首页精选、书架/友链。**栏目结构的唯一真相源** |
| **③ 内容层** | `_posts/`、`docs/`、`pages/` | 正文 | `_posts` 博客（带 front matter）；`docs/架构师知识库` 知识库文档（layout: doc）；`pages/*.html` 模块落地页/文库/地图等 |
| **④ 模板层** | `_layouts/`、`_includes/` | 页面骨架 | 8 个布局 + kg/ 组件（面包屑解析、图标、搜索框、文档列表） |
| **⑤ 表现层** | `assets/kg/` | 新 UI 的 CSS/JS | tokens（变量）→ base/components/pages/home/prose 分文件；JS 无框架（原生 ES5 风格）+ three.js（首页 3D） |
| **⑥ 资源层** | `img/`、`img-post/`、`files/` | 图片/附件 | `files/` 下 PDF 可直链下载 |
| **⑦ 质量层** | `.github/workflows/ci.yml`、`scripts/` | CI 门禁 | 构建 + Markdown lint + 断链 + 空文章拦截（见 3.3） |

> 旧 Hux 主题的 `css/ js/ less/ fonts/ Gruntfile.js package.json` 已全部删除，`node_modules` 不再入库。

### 2.2 布局继承链（模板层）

```
default.html ── 引入 head.html / nav.html / footer.html / kg/search.html + kg.js
   ├── home.html     首页：hero + 3D 场景(space.js) + 精选 + 模块入口
   ├── module.html   模块页（/ruankao/ /agi/ /life/ /reading/）：页头 + 按 track 自动列文档
   ├── reader.html   阅读页三栏：左系列导航 / 中正文 / 右目录，底部移动端 dock
   │     ├── post.html   博客文章（_posts，含评论/作者/日期）
   │     └── doc.html    知识库文档（docs/，含考点/优先级 pill）
   ├── page.html     通用页（2-tags / 3-about / 1-resources，导航「更多」下拉）
   └── keynote.html  幻灯片式（旧主题保留）

offline.html / sw.js / feed.xml / search*.json / robots.txt 为独立模板（layout: null）
```

### 2.3 关键机制：模块归属解析

`_includes/kg/resolve.html` 决定「一篇文章/文档属于哪个模块哪个专题」，两种方式：

1. 文档 front matter 显式声明：`module: ruankao` + `track: chapters`（docs/ 知识库文档用这种）；
2. 无 front matter 时按 `_data/kg.yml` 各 track 的 `posts: [slug...]` 列表反查（博客精讲笔记用这种）。

首页精选卡同理：`post: slug` 找博客、`path: docs/...` 找知识库页（新 UI 推荐后者）。

---

## 三、目录结构详解（新手版）

```
kaws-y.github.io/
├── _config.yml               # ① 站点配置：URL、插件(jekyll-paginate/jekyll-sitemap)、exclude、gitalk 开关
├── index.html                #   首页入口（layout: home）
├── 1-resources.html          #   资料索引页（layout: page）
├── 2-tags.html / 3-about.html#   标签云 / 关于页
├── search.json               #   轻量搜索索引（标题/标签/摘要，首屏加载）
├── search-content.json       #   全文索引（输入搜索词后按需加载）
├── feed.xml                  #   RSS：全部博客 + 知识库文档（全文）
├── sw.js / offline.html      #   Service Worker（构建期注入版本号）/ 独立离线页
├── robots.txt / 404.html     #   sitemap.xml 由 jekyll-sitemap 自动生成
├── CNAME                     #   自定义域名（当前为空）
│
├── _data/kg.yml              # ② ★ 信息架构唯一真相源：modules / featured / books / links
├── _data/ruankao.yml         #   软考考试场次（倒计时）/ 科目 / 官方通知匹配规则
├── _data/ruankao_quiz/       #   软考题库：chNN.yml 每章一个文件
├── pages/                    # ③ 模块与功能落地页
│   ├── ruankao.html / agi.html / life.html / reading.html   # 模块页（layout: module）
│   ├── ruankao-quiz.html     #   软考题库 /ruankao/quiz/（章节练习 / 随机组卷 / 错题本）
│   ├── library.html / map.html / shelf.html / handbook.html # 文库 / 知识地图 / 我的书架 / 手册
│
├── _posts/                   # ③ ★ 博客文章：YYYY-MM-DD-标题.md
│                             #   front matter: layout: post, title, subtitle, date, tags, 可选 mathjax
├── docs/架构师知识库/        # ③ ★ 备考知识库
│   ├── 01~14-*.md            #   layout: doc + module/track/order/priority/note
│   ├── 案例专题/             #   7 个实战专题
│   └── wiki/                 #   原始 PDF/txt（exclude，不发布）
│
├── _layouts/                 # ④ 布局：default/home/module/reader/post/doc/page/keynote
├── _includes/
│   ├── head.html / nav.html / footer.html          #   页头(样式)/导航(含「更多」下拉)/页脚
│   └── kg/                   #   组件：resolve(归属解析)/track-docs(文档列表)/icon/entry/tile/search
│
├── assets/kg/                # ⑤ ★ 新 UI
│   ├── css/                  #   tokens(设计变量,暗色唯一) → base → components → pages → home → prose
│   ├── js/                   #   kg.js(运行时核心) home/space(3D) reader library map ruankao(倒计时) quiz(题库)
│   └── vendor/               #   three.module.min.js / md5.min.js
│
├── img/  img-post/  files/   # ⑥ 图片 / 配图 / PDF
├── .github/workflows/ci.yml  # ⑦ CI：内容检查 / Markdown lint / 构建 + 断链
├── scripts/                  #   check-content.py / check-links.py / check-quiz.py / content-allowlist.txt（exclude）
├── .markdownlint-cli2.jsonc  #   宽松 lint 规则（只拦真实错误）
├── pwa/manifest.json
├── tools/fetch_ruankao.py              #   软考官网通知爬虫（零依赖 Python）
├── .github/workflows/fetch-ruankao.yml #   每周一自动爬取并提交 docs/ruankao/notices.json
├── _prep.ps1 等 *.ps1        #   本地辅助脚本（图标生成/探测）
└── README.md                 #   本文件（exclude）
```

### 3.1 存储约定速查

| 要加什么 | 去哪里 | 结果 |
| --- | --- | --- |
| 新博客文章 | `_posts/2026-XX-XX-标题.md`（`layout: post`） | `/YYYY/MM/DD/标题/`，自动进对应模块的 track 与搜索索引 |
| 新知识库章节 | `docs/架构师知识库/NN-名称.md`（`layout: doc, module: ruankao, track: chapters`） | 三栏阅读页，左侧系列导航自动收录 |
| 新模块/栏目 | `_data/kg.yml` 加 module + `pages/xx.html` 建 `layout: module` 落地页 | 导航栏自动出现 |
| 首页精选 | `_data/kg.yml` featured（`post:` 或 `path:`） | 首页精选卡 |
| 文章配图 | `img-post/`，正文相对路径引用 | 随页面发布 |

### 3.2 发布流程

```bash
jekyll serve                          # 本地预览 http://localhost:4000
git add -A && git commit && git push  # push master → GitHub Pages 自动构建，1~2 分钟线上可见
```

只有 `jekyll-paginate`、`jekyll-sitemap` 等 Pages 白名单插件可用（部署仍由 Pages 托管端构建；CI 只做检查）。
注意：Pages 默认启用 `jekyll-relative-links`，文档间可直接写 `[x](01-软件工程.md)`；本地 Jekyll 4 不带此插件，本地断链检查会把这类链接报错，以 CI 结果为准。

### 3.3 CI 质量门禁（`.github/workflows/ci.yml`）

push master / PR 时并行跑三个 job，任一失败即标红：

| Job | 做什么 | 本地等价命令 |
| --- | --- | --- |
| content | `_posts/*.md`、`docs/**/*.md` 必须有 front matter + `title`，正文 ≥ 50 字；题库 YAML 结构校验 | `python scripts/check-content.py` / `python scripts/check-quiz.py` |
| markdown | markdownlint（仅空链接、`#标题` 缺空格、强调/链接内多余空格等真错误） | `npx markdownlint-cli2` |
| build | 用 Pages 同款 `actions/jekyll-build-pages` 构建，再检查站内链接与锚点 | `jekyll build && python scripts/check-links.py _site` |

尚未完成的草稿写进 `scripts/content-allowlist.txt` 即降级为警告；补完内容后删掉对应行。

### 3.4 软考模块（倒计时 + 笔记 / 题库）

- **入口**：`/ruankao/`（笔记：倒计时 + 官方动态 + 复习路线 + 三个专题）与 `/ruankao/quiz/`（题库），两页顶部用同一组标签切换。
- **倒计时**：日期来自 `_data/ruankao.yml` 的 `sessions`。官方日期未公布时填往年惯例并标 `estimated: true`（页面显示「预计」）。
  浏览器加载 `docs/ruankao/notices.json`（由 `tools/fetch_ruankao.py` 生成，`fetch-ruankao.yml` 每周一自动更新）后，
  标题含 `notices.match` 关键词的通知里如有「YYYY年M月D日至YYYY年M月D日」且与预估相差 45 天内，自动替换为官方日期并显示「官方」。
  新的一年请在 `sessions` 追加场次；过期场次可保留，页面自动跳到下一场。
- **复习阶段**：距考试 ≥120 天高亮第一轮，60~119 天第二轮，其余第三轮 / 冲刺。
- **题库**：每章一个 `_data/ruankao_quiz/chNN.yml`，知识库章节页会自动出现「本章练习」按钮（按 `doc` 路径匹配），也可用 `/ruankao/quiz/?ch=N` 直达。
  做题记录存在浏览器 `localStorage`（`kg:quiz`），最后一次答错的题进入错题本。

```yaml
chapter: 1
title: 软件工程
doc: docs/架构师知识库/01-软件工程.md     # 对应笔记，必须存在
questions:
  - id: ch01-001                          # 全库唯一
    level: 1                              # 1 基础 / 2 进阶 / 3 综合（计算题）
    tags: [生命周期模型]
    q: "题干，支持 `code` 与 **加粗**"
    options: ["选项一", "选项二", "选项三", "选项四"]   # 固定 4 项，不写 A. 前缀
    answer: B                             # 多选写成 [A, C]
    explain: "解析：……"
```

---

## 四、现状诊断：可优化项分析

### 4.1 双 UI 并存，遗留资产拖累（✅ 已解决）

旧 Hux 主题文件、`node_modules`、旧风格页面与亮色主题均已清理；`.gitignore` 已补全。

### 4.2 前端运行时（优先级：中）

- `kg.js` 为单文件 ~550 行核心运行时（导航/搜索/收藏/本地列表），功能耦合，可按模块拆分；
- 评论 Gitalk 依赖 GitHub OAuth + unpkg CDN，境内加载不稳且 clientSecret 明文进仓库（Gitalk 机制如此，本身风险有限但可换 giscus 消除）；
- 无图片懒加载统一处理；头图 GIF（`img/*.gif`）体积大；
- ✅ `sw.js` 已重写：静态资源 cache-first、HTML network-first、新风格离线页。

### 4.3 内容与构建（优先级：中低）

- `_posts` 2026-07-20 系列 14 篇「精讲笔记」与 `docs/` 知识库 14 章内容主题重叠，两套来源（post/doc）长期双轨维护成本高（doc 已有 `note:` 字段指向对应笔记，方向正确）；
- ✅ Markdown 构建期校验已由 CI 承担（lint / 断链 / 空文章）；
- `feed.xml` 全量全文约 1.5MB，后续可改为仅摘要或限制条数；`docs/` 文档无 `date:`，在 RSS 中以构建时间为发布时间；
- 中文 slug 的 URL 百分号编码较长，分享体验一般。

### 4.4 站点基建（优先级：按需）

- 未绑定自定义域名（CNAME 为空），境内访问 GitHub Pages 慢的根本解是域名 + Cloudflare CDN；
- Analytics 预留未启用，无任何访问数据可看。

---

## 五、升级方案（建议路线图）

### 阶段一：清仓（✅ 已完成）

`.gitignore` 补全、`node_modules` 取消跟踪、删除旧主题文件、`sw.js` 重写。

### 阶段二：旧页面统一新 UI（✅ 大部分完成）

1. ✅ `1-resources.html / 2-tags.html / 3-about.html` 已迁到 `layout: page` 新风格，导航收进「更多」下拉；
2. 标签页接搜索数据源 `search.json` 做成新 UI 的 chip 云；
3. 头图 GIF 转 WebM/WebP，JPG/PNG 批量压缩（Squoosh / `cjpeg -quality 70`）。

### 阶段三：架构精修（2~3 天）

1. `kg.js` 按域拆为 nav/search/local 等模块（保持零依赖原生 JS），`home.js` 的 three.js 改为 IntersectionObserver 进入视口才初始化；
2. 图片统一 `loading="lazy" decoding="async"`（在 `kg/prose` 渲染层处理）；
3. 评论切换 giscus（GitHub Discussions，无 clientSecret、无自建 OAuth App）。

### 阶段四：数据与增长（按需）

1. 绑定域名 + Cloudflare CDN；
2. 启用轻量统计（Cloudflare Web Analytics 或 GA4）；
3. 若需阅读量/点赞等动态能力 → 浏览器端直连 Supabase（anon key + RLS，方案细节见 git 历史版 README 第五节，原则不变：前端只放 anon key、写操作走 RPC、绝不放 service_role）。

---

## 六、后续新增功能设想

| 功能 | 思路 | 难度 |
| --- | --- | --- |
| **备考刷题模式** | 知识库章节内嵌选择题块（Markdown 自定义语法或 include 组件），`reader.js` 解析成可点选的即时反馈卡片，错题存 localStorage | 中 |
| **间隔复习提醒** | 基于「收藏 + 阅读进度」数据，在书架页按遗忘曲线（1/3/7/15 天）生成复习队列 | 中 |
| **全文搜索升级** | ✅ 已拆为轻量索引 + 按需全文；下一步可换 lunr.js 本地索引（中文需分词预处理，构建期 Actions 生成） | 中高 |
| **RSS 全量输出** | ✅ `feed.xml` 已输出全部博客 + 知识库文档全文 | 低 |
| **暗色唯一模式下的打印样式** | `@media print` 反白正文，方便 PDF 打印备考 | 低 |
| **知识地图可视化** | `map.html` 升级为交互式图谱（D3/mermaid 构建期渲染），章节↔考点↔真题关联 | 高 |
| **双链与反向链接** | 文档间 `[[wiki 链接]]`（构建期 Liquid/插件解析），阅读页右栏显示反向链接 | 高（受 Pages 插件白名单限制，需 Actions 构建） |
| **PWA 增强** | ✅ 读过的页面自动缓存、新风格 `offline.html`（列出可离线阅读的页面）；后续可加「整章预下载」按钮 | 中 |
| **系列阅读进度环** | 模块页每个 track 显示整体完成度（localStorage 进度聚合） | 低 |
| **GitHub Actions 质量门禁** | ✅ 已加检查型 CI；如需「失败即阻止部署」，可改为 Actions 构建 + `actions/deploy-pages` 部署 | 中 |

---

## 七、本地开发

```bash
# 依赖：Ruby + Jekyll 4.x + jekyll-paginate + jekyll-sitemap
jekyll serve                              # 预览 http://localhost:4000
jekyll build --destination _site_verify   # 构建自检（用后删除）
python scripts/check-content.py           # 空文章 / front matter 检查
python scripts/check-links.py _site_verify   # 站内断链检查（.md 链接报错属本地误报，见 3.2）

# 新 UI 样式/脚本：直接改 assets/kg/css|js（无编译步骤，注意浏览器缓存由 ?v= 时间戳参数击穿）
# 辅助脚本：_gen-icons.ps1 / _prep.ps1（PowerShell，按需手动运行）
```

改 `assets/kg/` 后必须让 `site.time` 变化（重新 build 即可），否则 CDN/浏览器可能用旧缓存。

---

## 致谢

1. 模板演化链：[BY](https://github.com/qiubaiying/qiubaiying.github.io) ← [Hux](https://github.com/Huxpro/huxpro.github.io)，在此基础上完成了 KG（Knowledge Garden）自研 UI 全面重构。
2. 感谢 Jekyll、GitHub Pages、Three.js。

## License

遵循 MIT 许可证，详见 [LICENSE](https://github.com/kaws-y/kaws-y.github.io/blob/master/LICENSE)。
