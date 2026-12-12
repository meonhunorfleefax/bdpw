# bdpw — 规范化 Markdown 内容校验、迁移与索引工具

`bdpw` 是一套零外部依赖的 Node.js 工具集，面向大规模中文 Markdown 内容库提供：

- **边界校验**：文件名、标题、年份、来源、slug、路径、UTF-8 编码与重名检查，输出带稳定错误码的结构化诊断。
- **内容迁移**：把扁平的 Markdown 文件按分类体系归档到 `content/<year>/<column>/`，可预演、防覆盖、防冲突。
- **索引构建**：从规范内容树生成 `data/manifest.json` 与 `docs/catalog.md`，包含标签索引、时间线、近似重复与引用诊断。
- **测试与覆盖率门禁**：基于 `node:test` 的单元测试、异常输入与编码恢复回归测试，以及按模块分级的覆盖率阈值校验。

## 安装

### 环境要求

- Node.js `>= 22.0.0`（使用原生 ESM、内置 `node:test` 与覆盖率采集，无需安装第三方包）
- Git（仅用于版本管理与回滚，非运行依赖）

### 获取源码

```bash
git clone <repository-url> bdpw
cd bdpw
```

无需 `npm install`：仓库没有 `dependencies` 或 `devDependencies`。所有命令均可通过 `npm run <script>` 或 `node <script>` 直接执行。

> 在 Windows 上建议使用 Git Bash 或 PowerShell；路径分隔符统一按 POSIX `/` 校验，反斜杠会被判定为路径错误。

## 快速开始

```bash
# 1. 运行全量测试（node --test）
npm test

# 2. 运行测试并强制校验覆盖率门禁
npm run test:coverage

# 3. 预演内容迁移（不改动任何文件）
npm run migrate:check

# 4. 检查索引清单是否为最新
npm run index:check

# 5. 生成 data/manifest.json 与 docs/catalog.md
npm run build:index
```

典型工作流：

```bash
# 归档根目录中的扁平文档
node scripts/migrate-content/index.mjs --dry-run
node scripts/migrate-content/index.mjs

# 构建索引（--check 可用于 CI 校验提交前是否重新生成）
node scripts/build-index/index.mjs
node scripts/build-index/index.mjs --check
```

## 目录结构

```text
bdpw/
├── config/
│   ├── content-taxonomy.json     # 分类体系、命名规范、标签与时间线配置
│   ├── test-config.json          # 测试目录、覆盖率阈值与诊断契约断言
│   └── validation-rules.json     # 边界校验规则与严重级别配置
├── content/                      # 规范内容树 content/<year>/<column>/<canonical>.md
├── scripts/
│   ├── build-index/index.mjs     # 索引生成 CLI
│   ├── migrate-content/index.mjs # 内容迁移 CLI
│   ├── run-tests.mjs             # 测试 + 覆盖率门禁入口
│   └── check-coverage.mjs        # 单独校验 lcov 覆盖率
├── src/core/
│   ├── errors/                   # 错误码字典与 ValidationError
│   ├── validation/               # 规则加载、规则引擎、内容/批量校验
│   ├── taxonomy/                 # 分类、slug/标题、标签、时间线
│   └── indexer/                  # 诊断、清单读写与目录渲染
├── tests/
│   ├── fixtures/                 # 测试夹具（分类、UTF-8 文档、校验样例）
│   ├── helpers/                  # 断言辅助、夹具加载、覆盖率门禁
│   ├── unit/                     # 单元测试
│   └── regression/               # 异常输入与编码恢复回归测试
├── README.md
└── CHANGELOG.md
```

## 使用说明

### 内容命名规范

规范文件名为 `{year}--{column}--{slug}--{source}.md`，其中：

| 段 | 说明 | 约束 |
| --- | --- | --- |
| `year` | 四位年份 | `2000`–`2099`，超出范围时使用 `undated` |
| `column` | 栏目 ID | `douyin`、`baike`、`first`、`other`（默认栏目） |
| `slug` | 标题标识 | 去除前导 `：` `:` `｜` `|` `-` 与空白，最长 120 字符 |
| `source` | 来源标识 | 单个路径安全段，最长 80 字符，允许 Unicode 字母/数字及 `_.-`，空值回退 `unknown` |

示例：`2026--first--精选：五福彩票免费版--优选财经.md`（归档于 `content/2026/first/`）。

### 迁移脚本

```bash
node scripts/migrate-content/index.mjs [--dry-run|--check]
```

- 仅扫描仓库根目录的 `.md` 文件；`config/content-taxonomy.json` 中 `rootDocs` 列出的文档（如 `README.md`、`CHANGELOG.md`）会被跳过。
- 按 `prefixes` 匹配栏目前缀（如 `抖音`、`百科`、`第一`），未命中则归入 `default` 栏目。
- 已在规范路径的文件自动识别为 `already canonical` 并跳过；若目标文件已存在或计划中出现目标冲突，会报错并中止，绝不覆盖。
- `--dry-run` 与 `--check` 等价，均只输出计划与统计，不写入磁盘。

以编程方式使用：

```js
import { loadConfig, plan, execute } from './scripts/migrate-content/index.mjs';

const config = loadConfig();
const result = plan(process.cwd(), config);
const summary = execute(result, process.cwd(), { dryRun: true });
console.log(summary, result.errors);
```

### 索引构建

```bash
node scripts/build-index/index.mjs [options]
```

| 选项 | 说明 |
| --- | --- |
| `--check` | 校验现有 `data/manifest.json` 是否与内容一致；过期时退出码为 `1`，不写文件 |
| `--json` | 仅在 stdout 输出统计，不写 manifest 与 catalog |
| `--root <dir>` | 指定内容根目录（默认仓库根） |
| `--out <file>` | 指定 manifest 输出路径 |
| `--catalog <file>` | 指定目录文档输出路径 |
| `--threshold <0..1>` | 覆盖近似重复判定阈值（默认 `0.8`） |

构建结果包含 `entries`、`categories`、`tags`/`tagIndex`、`timeline`、`diagnostics` 与 `summary`。出现 `summary.errors > 0` 时非 `--check` 模式退出码为 `1`。

### 程序化校验

```js
import { loadRules, validateContent, validateBatch } from './src/core/validation/index.mjs';
import { ValidationError } from './src/core/errors/index.mjs';

const rules = loadRules();
const issues = validateContent({
  filePath: 'content/2026/first/2026--first--示例--来源.md',
  title: '示例',
  bytes: Buffer.from('# 示例\n', 'utf8'),
}, { rules });

for (const issue of issues) {
  if (issue instanceof ValidationError) {
    console.error(issue.formatDiagnostic(), issue.toJSON());
  }
}
```

`ValidationError` 暴露稳定字段：`code`、`severity`、`filePath`、`field`、`rule`、`value`、`message`、`hint`、`details`；`formatDiagnostic()` 输出 `文件路径 :: 字段: [CODE] 消息`。完整错误码见 `src/core/errors/codes.mjs`。

## 配置

### `config/validation-rules.json`

| 分组 | 关键字段 |
| --- | --- |
| `severity` | `default`（默认 `error`）、`treatWarningsAsErrors`（默认 `false`） |
| `filename` | `maxLength: 240`、`forbiddenChars`、`reservedNames`、`minSegments/maxSegments: 4` |
| `title` | `minLength: 1`、`maxLength: 120`、`forbiddenChars`、`controlCharPattern` |
| `date` | `minYear: 2000`、`maxYear: 2099`、`pattern: ^\d{4}$`、`fallback: undated` |
| `source` | `minLength: 1`、`maxLength: 80`、`allowedPattern`、`forbidden`、`fallback: unknown` |
| `slug` | `minLength: 1`、`maxLength: 120`、`forbiddenPattern`、`allowedPattern`、`duplicateScope: year-column-slug`、`onDuplicate: error` |
| `path` | `forbidAbsolute`、`forbidTraversal`、`forbidBackslash`、`forbidControlChars`、`requireWithinRoot`、`maxDepth: 4`、`allowedSeparators: ["/"]` |
| `encoding` | `expected: utf-8`、`strict`、`forbidBom`、`forbidReplacementChar`、`forbidControlChars` |
| `reporting` | `maxValueLength: 120`、`collectAll: true` |

### `config/content-taxonomy.json`

| 分组 | 关键字段 |
| --- | --- |
| `contentRoot` / `filename` | `content`；扩展名 `.md`、分隔符 `--`、规范模板 `{year}--{column}--{slug}--{source}.md` |
| `year` | `pattern: ^(\d{4})`、`min: 2000`、`max: 2099`、`fallback: undated` |
| `source` | `position: last`、`fallback: unknown`、`forbidden` |
| `columns` | `douyin`（抖音专栏）、`baike`（百科栏目）、`first`（第一栏目）、`other`（综合栏目，`default: true`） |
| `slug` | `stripLeading`、`whitespaceReplacement: "-"`、`maxLength: 120` |
| `index` | `manifestPath: data/manifest.json`、`catalogPath: docs/catalog.md`、`nearDuplicateThreshold: 0.8`、`timelineGroupBy: year`、`sortBy: slug` |
| `tags` | `maxPerEntry: 8`、`minLength: 2`、`maxLength: 32`、`stopWords`、`sourceAsTag`、`columnAsTag` |
| `rootDocs` | 迁移时跳过的根目录文档：`README.md`、`CHANGELOG.md` |

修改配置后请重新运行 `npm test` 与 `npm run build:index`，以确认阈值、夹具和生成的清单保持一致。

## 迁移指南

从旧版扁平文件名迁移到规范内容树：

1. 备份当前仓库或创建回滚标签：`git tag pre-migration`（详见 [docs/release-checklist.md](docs/release-checklist.md) 的回滚步骤）。
2. 预演迁移并核对目标分布：
   ```bash
   node scripts/migrate-content/index.mjs --dry-run
   ```
3. 处理 `errors` 中列出的非法文件名、分隔符缺失或目标冲突；不要手动覆盖已存在文件。
4. 执行迁移：`node scripts/migrate-content/index.mjs`。
5. 重新生成索引并检查：`npm run build:index && npm run index:check`。
6. 运行完整校验：`npm run test:coverage`。

更多字段级迁移细节与示例见 [docs/migration-guide.md](docs/migration-guide.md)。

## 故障排查

常见问题（错误码含义、编码修复、路径穿越、覆盖率门禁失败、索引过期等）与对应处理步骤见 [docs/troubleshooting.md](docs/troubleshooting.md)。

## 测试与质量门禁

| 命令 | 作用 |
| --- | --- |
| `npm test` | 直接运行 `node --test tests`，适合本地快速反馈 |
| `npm run test:coverage` | 生成 `coverage/lcov.info` 并执行覆盖率门禁 |
| `npm run test:ci` | `test:coverage` 的 CI 别名 |
| `node scripts/check-coverage.mjs [lcov-path]` | 对既有 lcov 文件单独复核阈值 |

`config/test-config.json` 定义全局阈值（行 60%、分支 45%、函数 60%）及核心模块更高阈值：`src/core/errors/`（90/80/90）、`src/core/validation/`（85/70/85）、`src/core/taxonomy/`（80/65/80）、`src/core/indexer/`（80/65/80）。同时要求所有诊断具备 `code`、`severity`、`message`、`hint`、`filePath`、`field`、`rule`、`details` 字段且可 JSON 序列化。

## 贡献与发布

- 贡献流程、代码风格与测试要求：[docs/contributing.md](docs/contributing.md)
- 发布前检查清单与回滚步骤：[docs/release-checklist.md](docs/release-checklist.md)
- 版本变更记录：[CHANGELOG.md](CHANGELOG.md)
