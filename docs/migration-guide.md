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

