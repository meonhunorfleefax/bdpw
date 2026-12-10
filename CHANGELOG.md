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

