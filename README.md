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

