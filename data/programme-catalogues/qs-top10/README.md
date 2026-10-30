# QS 前10院校硕士专业抓取

以 QS World University Rankings 2027 前10名院校为范围，抓取日期 2026-10-17。

每校一个 JSON，包含 entries（可供学生选择的硕士项目）、coverage（来源及覆盖范围）、audit（目录计数、排除项和申请限制等核查信息）。仅保存公开项目资料，不含学生资料、登录信息或密钥。

授课型、研究型及正式职业硕士均可纳入；本科连读、博士、证书及纯文凭排除。限制申请人背景的项目以 admissionsNote 记录。具体招生状态仍以官网为准。

合并文件为 ../qs-top10.json。更新本地专业目录：

```sh
node --import ./tests/register.mjs --experimental-strip-types scripts/import-programme-catalogue.mjs --replace-schools data/programme-catalogues/qs-top10.json
```

此命令仅替换这10所学校的专业，保留其他学校。完整数量与目录范围见 ../../../docs/programme-catalogue-top10.md。
