# 本地 Git 版本管理

仓库目录：`/Users/etheraaa/Documents/ChatGPT/Tikhub相关/interview-prep-platform/app`

## 当前版本点

- 保存日期：2026-10-30
- 标签：`snapshot-2026-10-30`
- 内容：当前面试准备报告产品的应用代码、学校与专业目录、专业分类、港新官方缩写核对数据、文档解析接入和作者卡片。
- 本次提交不包含密钥、学生原始材料、运行数据库、依赖、构建结果及临时研究文件。
- 此版本保存在本地 Git 仓库。

查看历史：

```sh
git log --oneline --decorate -10
```

查看当前版本与这一版的差异：

```sh
git diff snapshot-2026-10-30
```

需要返回这一版时，先保存当前未提交的改动，再从标签创建恢复分支：

```sh
git switch -c codex/restore-20261030 snapshot-2026-10-30
```

以后每轮修改完成后新增提交，保留连续历史；可以直接让 Codex“保存当前版本”或“回到 snapshot-2026-10-30”。
