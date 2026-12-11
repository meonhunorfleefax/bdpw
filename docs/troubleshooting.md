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

