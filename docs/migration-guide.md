# 迁移指南

本指南说明如何将旧版扁平 Markdown 文档迁移到 `bdpw` 的规范内容树，以及升级配置或错误码契约时的兼容处理。

## 1. 迁移前准备

1. 确认 Node.js 版本 `>= 22.0.0`：
   ```bash
   node -v
   ```
2. 创建回滚标签并确认工作区干净：
   ```bash
   git status --short
   git tag pre-migration-$(date +%Y%m%d)
   ```
3. 备份根目录 Markdown 文件（可选但推荐）：
   ```bash
   mkdir -p .backup/pre-migration
   cp *.md .backup/pre-migration/
   ```
   > `.backup/` 不会被迁移脚本扫描（脚本只读取仓库根目录的 `.md` 文件），但建议迁移完成后删除或加入 `.gitignore`。

## 2. 规范命名与目录布局

迁移目标由 `config/content-taxonomy.json` 决定：

```text
content/<year>/<column>/{year}--{column}--{slug}--{source}.md
```

- `year`：四位年份（`2000`–`2099`）；不满足时回退 `undated`。
- `column`：按栏目前缀匹配，未命中则使用 `default: true` 的 `other`：
  - `douyin` ← `抖音`
  - `baike` ← `百科`
  - `first` ← `第一`
  - `other` ← 默认
- `slug`：去除前导 `：` `:` `｜` `|` `-` 及空白，空白压缩为 `-`，最长 120 字符。
- `source`：最后一个 `--` 之后的来源字段；空值回退 `unknown`，禁止 `/`、`\`、`..`、`\u0000`。

示例：

| 源文件 | 目标路径 |
| --- | --- |
| `2026抖音专题发布：61彩票大厅welcome--先锋财经.md` | `content/2026/douyin/2026--douyin--专题发布：61彩票大厅welcome--先锋财经.md` |
| `2026百科课堂：61彩排日记--金鹰财经.md` | `content/2026/baike/2026--baike--课堂：61彩排日记--金鹰财经.md` |
| `2026第一应用：百瑞彩票--百度文化.md` | `content/2026/first/2026--first--应用：百瑞彩票--百度文化.md` |
| `三分钟看懂：2023彩票下载--格局财经.md` | `content/undated/other/undated--other--三分钟看懂：2023彩票下载--格局财经.md` |

## 3. 预演迁移

```bash
npm run migrate:check
# 或等价命令
node scripts/migrate-content/index.mjs --dry-run
```

输出包含：

- `[migrate-content] DRY RUN: X to move, Y already canonical, Z root docs skipped, N errors`
- `[migrate-content] buckets: {"2026/first":12,...}`：按 `year/column` 统计的目标分布。

`errors` 中常见原因：

| 原因 | 含义 | 处理 |
| --- | --- | --- |
| `Unsupported file (expected .md)` | 非 Markdown 文件 | 移出根目录或转成 `.md` |
| `Missing "--" delimiter in ...` | 缺少分隔符 | 补齐 `--{source}` |
| `destination collision with ...` | 两个源文件映射到同一目标 | 修改其中一个文件的标题或来源段 |
| `Refusing to overwrite existing file` | 目标已存在规范文件 | 核对内容后手动决定保留哪份，不要强制覆盖 |

## 4. 执行迁移

预演无错误后执行：

```bash
node scripts/migrate-content/index.mjs
```

脚本采用「先复制、再删除源文件」的方式，并在写入前检查目标是否存在；若任一计划存在错误，`execute()` 会直接抛出 `Migration aborted`，不会产生部分迁移。

