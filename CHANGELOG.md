# 变更日志

本项目遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/) 风格，版本遵循语义化版本规范。所有日期以 `YYYY-MM-DD` 记录，当前发布日期为 **2026-12-20**。

## [1.0.0] - 2026-12-20

首个正式发布版本：完成内容分类迁移、边界校验、索引构建、回归测试与发布文档体系。

### 新增

- **里程碑 1 — 分类与迁移**：新增 `config/content-taxonomy.json` 与 `scripts/migrate-content/index.mjs`，支持按 `year--column--slug--source.md` 归档扁平文档，具备 `--dry-run`/`--check` 预演、根目录文档跳过、目标冲突检测与拒绝覆盖。
- **里程碑 2 — 校验基础设施**：新增 `config/validation-rules.json`、`src/core/errors/`（错误码字典、`ValidationError` 结构化诊断）与 `src/core/validation/`（规则加载、规则引擎、单文件与批量校验）。
- **里程碑 3 — 分类与索引**：新增 `src/core/taxonomy/`（分类判定、slug/标题规范化、标签提取、时间线）与 `src/core/indexer/`（近似重复与引用诊断、清单读写、目录渲染），以及 `scripts/build-index/index.mjs`（`--check`、`--json`、`--root`、`--out`、`--catalog`、`--threshold`）。
- **里程碑 4 — 测试基础设施**：新增 `config/test-config.json`、`package.json` 脚本入口、`tests/fixtures/`、`tests/helpers/` 与 `run-tests.mjs`/`check-coverage.mjs` 覆盖率门禁。
- **里程碑 5 — 单元测试扩展**：覆盖错误码、规则引擎、分类体系、索引构建、流水线与测试基础设施自检。
- **里程碑 6 — 校验修复与严格模式**：按文件名基名判断保留名、兼容配置回退年份、允许控制字符规则从编码配置回退、支持 `collectAll` 与 `treatWarningsAsErrors` 配置、按严重级别拆分错误与告警。
- **里程碑 7 — 异常输入与编码恢复回归**：新增 `tests/regression/anomalous-inputs.test.mjs` 与 `tests/regression/encoding-recovery.test.mjs`，覆盖非法路径、空内容、缺失字段、BOM、非法 UTF-8 字节、U+FFFD 与混合编码降级处理。
- **里程碑 8 — 文档收尾与发布规范**：完善 `README.md`、新增 `CHANGELOG.md` 与 `docs/migration-guide.md`、`docs/troubleshooting.md`、`docs/contributing.md`、`docs/release-checklist.md`。

### 破坏性变更

- **文件名结构强制为 4 段**：必须严格匹配 `{year}--{column}--{slug}--{source}.md`（`minSegments = maxSegments = 4`）。旧版扁平文件名需先通过 `scripts/migrate-content/index.mjs` 迁移，否则触发 `E_FILENAME_SEGMENTS` / `E_FILENAME_DELIMITER`。
- **文件名长度与字符集收紧**：文件名上限 240 字符，禁止 `\u0000 / \ : * ? " < > |` 与 Windows 保留设备名（`CON`、`PRN`、`AUX`、`NUL`、`COM1`–`COM9`、`LPT1`–`LPT9`）；保留名按首段判定，避免误伤合法长文件名。
- **路径统一为 POSIX 相对路径**：禁止绝对路径、`..`/`.` 穿越段、反斜杠与控制字符，路径深度上限为 4（`content/<year>/<column>/<file>.md`），触发 `E_PATH_*` 系列错误。
- **编码严格要求无 BOM UTF-8**：禁止 UTF-8 BOM、U+FFFD 替换字符与裸控制字符（制表符、LF、CRLF 除外），触发 `E_ENCODING_*` 系列错误；旧版非 UTF-8 或带 BOM 文件必须重新保存。
- **年份与来源回退语义固定**：四位年份仅接受 `2000`–`2099`，其他情况归入 `undated`；空来源归入 `unknown`，来源不得包含 `/`、`\`、`..` 或 `\u0000`。
- **Slug 唯一性按 `year-column-slug` 作用域强制校验**：同一年份与栏目下重复 slug 触发 `E_SLUG_DUPLICATE` 并导致索引构建失败（退出码 `1`）。
- **诊断契约固化**：异常统一抛出 `ValidationError`，必须携带稳定 `code` 及 `severity`、`message`、`hint`、`filePath`、`field`、`rule`、`details` 且可 JSON 序列化；调用方不能再依赖自由文本消息做分支判断。
- **构建失败返回非零退出码**：`build-index` 在 `summary.errors > 0` 或 `--check` 检测到清单过期时返回 `1`；`migrate-content` 在计划存在错误时中止并返回 `1`。
- **测试入口变更**：`npm test` 使用 `node --test tests`；覆盖率门禁通过 `npm run test:coverage` 执行，阈值在 `config/test-config.json` 中按模块强制，不再接受无覆盖率门槛的静默通过。

### 修复

- 修正内容校验中基于完整文件名判断保留名的误判，改为仅检查首段（里程碑 6）。
- 修正年份校验在配置回退值（`undated`）下的误报，并统一内容文件名提取方式（里程碑 6）。
- 修正严格告警模式下 `treatWarningsAsErrors` 的有效性判定与结果分组（里程碑 6）。
- 修正索引清单对异常/部分生成文件的可恢复性，支持清理后完整重建（里程碑 7）。

### 迁移提示

从旧版升级时请按 [docs/migration-guide.md](docs/migration-guide.md) 执行：先备份并打回滚标签，再依次运行 `npm run migrate:check` → `node scripts/migrate-content/index.mjs` → `npm run build:index` → `npm run test:coverage`。若迁移过程中出现目标冲突或编码错误，先修复源文件再重试，切勿覆盖既有规范文件。

[1.0.0]: CHANGELOG.md
