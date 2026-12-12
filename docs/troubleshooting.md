# 故障排查

本文按症状列出常见错误、诊断码与处理步骤。所有校验异常均为 `ValidationError`，可调用 `formatDiagnostic()` 或 `toJSON()` 获取完整上下文。

## 1. 文件名与目录结构

| 诊断码 | 典型原因 | 处理 |
| --- | --- | --- |
| `E_FILENAME_EXTENSION` | 文件不是 `.md` | 仅将 Markdown 文档放入 `content/`，或调整 `config/validation-rules.json` 的扩展名约定 |
| `E_FILENAME_DELIMITER` | 文件名缺少 `--` | 补齐 `{year}--{column}--{slug}--{source}.md` 的四段结构 |
| `E_FILENAME_SEGMENTS` | 段数不是 4（标题或来源中含有 `--`） | 将标题内的 `--` 改为 `-` 或中文破折号，并确认仅用三个 `--` 分隔 |
| `E_FILENAME_TOO_LONG` | 超过 240 字符 | 缩短 slug 或 source；slug 上限 120、source 上限 80 |
| `E_FILENAME_FORBIDDEN_CHAR` | 含 `\u0000 / \ : * ? " < > \|` | 移除文件系统保留字符后重命名 |
| `E_FILENAME_RESERVED` | 首段为 `CON`、`PRN`、`AUX`、`NUL`、`COM1`–`COM9`、`LPT1`–`LPT9` | 为文件名添加年份或前缀，例如 `2026--first--...` |
| `E_PATH_TOO_DEEP` | 路径超过 4 层 | 保持 `content/<year>/<column>/<filename>.md` |
| `E_PATH_OUTSIDE_ROOT` | 路径脱离 `content/` | 使用相对路径，不要使用符号链接或上级目录 |

## 2. 路径安全

| 诊断码 | 原因 | 处理 |
| --- | --- | --- |
| `E_PATH_ABSOLUTE` | 传入盘符路径或 `/` 开头路径 | 改为相对仓库根的路径，如 `content/2026/first/...` |
| `E_PATH_TRAVERSAL` | 路径包含 `.` 或 `..` 段 | 规范化路径并确保位于 `content/` 内 |
| `E_PATH_INVALID_SEPARATOR` | 使用 Windows 反斜杠 `\` | 统一替换为 `/` |
| `E_PATH_CONTROL_CHAR` | 路径含 NUL 或其他控制字符 | 从文件名中移除不可见字符（常见于从网页复制的标题） |

## 3. 编码与内容

| 诊断码 | 原因 | 处理 |
| --- | --- | --- |
| `E_ENCODING_INVALID_UTF8` | 文件含 GBK/GB18030 等遗留字节序列 | 用编辑器或 `iconv -f GB18030 -t UTF-8` 转存为 UTF-8（无 BOM） |
| `E_ENCODING_BOM` | 文件以 `EF BB BF` 开头 | 以「UTF-8 无 BOM」重新保存 |
| `E_ENCODING_REPLACEMENT_CHAR` | 解码结果含 U+FFFD | 原始字节已损坏，需从源文本重新生成文件，不能仅删除替换字符 |
| `E_ENCODING_CONTROL_CHAR` | 含裸控制字节（如 `\x00`、`\x1B`） | 移除控制字符；制表符、LF、CRLF 允许保留 |
| `E_TITLE_EMPTY` / `E_TITLE_TOO_LONG` / `E_TITLE_CONTROL_CHAR` | 标题为空、超过 120 字符或含非法字符 | 修正标题或 slug，移除 `\u0000`、U+FFFD 与控制字符 |

编码修复示例（Git Bash）：

```bash
iconv -f GB18030 -t UTF-8 input.md > output.md
# 去除 BOM（若存在）
python3 -c "p='output.md'; d=open(p,'rb').read(); open(p,'wb').write(d[3:] if d.startswith(b'\xef\xbb\xbf') else d)"
```

## 4. 年份、来源与重复

| 诊断码 | 原因 | 处理 |
| --- | --- | --- |
| `E_DATE_OUT_OF_RANGE` / `E_DATE_INVALID_FORMAT` | 年份不在 `2000`–`2099` 或非四位数字 | 使用四位年份，或归入 `undated` 回退桶 |
| `E_SOURCE_FORBIDDEN` / `E_SOURCE_INVALID_CHAR` / `E_SOURCE_TOO_LONG` | 来源含路径片段、非法字符或超过 80 字符 | 仅保留来源名称（字母、数字、`_.-`、Unicode 文字） |
| `E_SOURCE_EMPTY` | 来源为空（告警） | 追加 `--{source}`；如确需回退，可忽略或开启 `treatWarningsAsErrors` |
| `E_SLUG_EMPTY` / `E_SLUG_TOO_LONG` | slug 为空或超过 120 字符 | 在栏目与来源之间填写有意义的标题 |
| `E_SLUG_DUPLICATE` | 同一 `year-column-slug` 作用域内重复 | 修改标题、年份或栏目以区分 |

## 5. 索引构建

| 症状 | 原因与处理 |
| --- | --- |
| `[build-index] ... (out of date)` 且退出码 `1` | `--check` 发现 `data/manifest.json` 与当前内容树不一致；运行 `npm run build:index` 重新生成后提交 |
| `E_INDEX_MANIFEST_INVALID` | 清单结构损坏或被手工编辑；删除 `data/manifest.json` 后重新执行 `npm run build:index` |
| `E_INDEX_DUPLICATE_REF` | 两个条目解析出相同 `id` 或 `filePath`；按提示中的 `otherFile` 重命名 |
| `E_INDEX_MISSING_REF` | 正文中存在指向不存在文件的 Markdown 链接；恢复目标文件或移除链接 |
| `E_INDEX_NEAR_DUPLICATE` | 归一化 slug 相似度达到阈值（默认 `0.8`）；合并或区分两条内容，必要时用 `--threshold` 调整 |
| `E_INDEX_TITLE_ANOMALY` / `E_INDEX_FILENAME_UNPARSEABLE` | 标题含分隔符泄漏或异常字符；规范化文件名（见 [migration-guide.md](migration-guide.md)） |

部分生成或中断的清单可通过清理后完整重建恢复：

```bash
rm -f data/manifest.json docs/catalog.md
npm run build:index
npm run index:check
```

## 6. 测试与覆盖率门禁

| 症状 | 原因与处理 |
| --- | --- |
| `Cannot find module '.../tests'` | 使用了不兼容的 `node --test tests`（部分 Node 版本将目录当模块）；使用 `npm test` 或 `node --test "tests/**/*.test.mjs"` |
| `--test-reporter must match the number of specified --test-reporter-destination` | Node 版本对多 reporter 目标参数解析不一致；确认使用 Node `>= 22`，并以 `npm run test:coverage` 执行 |
| `global lines: X% < 60%` 或某模块低于阈值 | 查看 `coverage/lcov.info` 定位未覆盖分支并补充测试；阈值定义在 `config/test-config.json` |
| `Coverage trace not found at coverage/lcov.info` | 先运行 `npm run test:coverage` 生成 trace，再运行 `node scripts/check-coverage.mjs` |
| 断言提示 `diagnostic missing field "..."` | 新抛出的异常不是 `ValidationError` 或缺少必需字段；使用 `ERROR_CODES` 与 `ValidationError` 构造诊断 |

## 7. 迁移脚本

| 症状 | 原因与处理 |
| --- | --- |
| `Invalid taxonomy config ... missing "..."` | `config/content-taxonomy.json` 缺少必需键、栏目 ID 重复或没有 `default` 栏目；修复配置后重试 |
| `Migration aborted: N error(s)` | 计划中存在非法文件名或目标冲突；按输出逐条修复，脚本保证未写入任何文件 |
| `Refusing to overwrite existing file` | 目标规范文件已存在；核对内容后保留其一，不要强制覆盖 |

若以上步骤仍无法解决，请按 [docs/contributing.md](docs/contributing.md) 提交可复现的最小样例与诊断输出。
