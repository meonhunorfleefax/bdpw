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
