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

