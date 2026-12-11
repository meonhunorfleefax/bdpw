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
