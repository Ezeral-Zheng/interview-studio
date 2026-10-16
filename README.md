# 面试研习室 / Interview Studio

按《平台方案 V3》搭建的学生准备空间和运营管理后台。两端共用持久数据库、私人文件存储与订单状态；报告通过系统检查后自动交付。

## 当前交付

- 学生端：学校/专业名称及简称搜索、脱敏面试邀请选填、登录上传PS/CV与补充经历、付款后解析、自动双语报告、来源题卡、练习标记、历史版本、修订、反馈、退款申请、删除个人资料、打印/另存PDF。
- 管理后台：运营概览、逐条小红书帖子链接保存与题目关联、面经库来源和题目编辑/合并、专业接单与首次建库、订单报告、任务重试/取消、反馈回复、测试退款、价格服务说明和DeepSeek加密配置。
- 数据：已整理导入港理AFA的26条来源和港科TLE的15条来源；来源数量不等于独立面试人数。已有项目不调用TikHub重新采集。
- 新专业：管理员确认接单后可下单，付款后共享一次限额建库；通过归属与覆盖检查才用于报告，不足时保留结果并提示处理。并发等待订单在建库完成后分批恢复。
- DeepSeek：接入官方Chat Completions及模型连接检查；密钥可由管理员在后台保存，使用服务端密钥加密。未配置时真实个人材料明确失败，不会返回虚构报告。

当前验收环境使用 **测试支付与明确标注的虚构资料**，没有真实资金收退。用户选择先验收测试流程，DeepSeek密钥稍后配置。生产收款渠道仍需经营主体/商户配置；真实DeepSeek生成质量须配置后单独验证。

## 本地运行

要求 Node >=22.13。工作目录为本文件所在的app目录。

```sh
npm run install:ci
npm run build
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_robust_loki.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_sticky_franklin_richards.sql
npm run dev -- --port 5178 --hostname 127.0.0.1
```

首次初始化才运行已有迁移；已有本地数据库不重复执行建表迁移。之后的新迁移按生成顺序执行。端口占用时改用空闲端口。

- 学生端：`http://127.0.0.1:5178/studio`
- 管理端：`http://127.0.0.1:5178/admin`
- 官网与样例：`http://127.0.0.1:5178/`

本地Sites预览提供专用模拟登录，点击登录即可使用Seedy测试身份。该模拟登录不会包含在生产构建中。私有测试站使用Sites的真实ChatGPT登录；管理员权限由服务端允许列表设置，仅站点所有者拥有后台访问权。

本地秘密在忽略的`.dev.vars`中；字段名见`.env.example`，不要提交实际值。线上使用Sites运行时环境变量。`APP_ENCRYPTION_KEY`必须稳定，否则需重新输入已保存的DeepSeek密钥。不要把密钥放进前端代码或可下载的报告。

## 测试流程

1. 登录准备室，选择AFA或TLE，创建订单。
2. 点击“填入虚构资料”，确认PS/CV均显示已上传；此时未提取个人正文。
3. 点击“确认测试支付并生成”，报告经检查后自动交付，不需要管理员批准。
4. 查看双语题卡、每题可点击的小红书帖子链接和个人材料依据，标记已练习，打开打印版另存PDF（同样保留逐条链接）。
5. 从报告创建修订，再继续处理；切换历史版本，打印版应显示相同版本。
6. 从订单反馈并申请测试退款；后台回复反馈，处理退款，再回学生端查看结果。
7. 后台“服务设置”可保存DeepSeek密钥并检查连接。配置后上传自行准备的脱敏材料，单独验证真实生成。

## 自动化检查

```sh
npm run typecheck
npm test
npm run build
```

测试使用真实SQL状态机、Node内存SQLite的D1适配和私人对象存储适配。外部DeepSeek与TikHub仅在测试边界使用假网络响应，不消耗真实采集/模型费用。覆盖鉴权、未付款隐私、测试支付幂等、自动交付、来源/事实引用、退款竞态、输入版本、租约恢复、用量预算、历史导出、一次性采集及多订单恢复。

## 文件结构

- `app/components/studio.tsx`：学生流程；`report.tsx`：报告与题卡；`admin.tsx`：后台。
- `app/api/[...path]/route.ts`：受Sites身份保护的统一API入口。
- `lib/api.ts`、`store.ts`：接口、D1事务与状态变更。
- `lib/process.ts`、`model.ts`、`core.ts`：任务、DeepSeek生成和系统检查。
- `lib/parser.ts`：付款后TXT、DOCX、PDF与基础EML解析；图片/扫描件缺少OCR时明确请求可读材料。
- `lib/collection.ts`：唯一建库任务、请求预算、归属和覆盖检查。
- `lib/seed.ts`、`scripts/seed-research.py`：安全历史素材与人工核对的题目来源映射。
- `db/schema.ts`、`drizzle/`：数据库结构及不可变迁移。
- `tests/`：流程、权限、状态、并发与来源回归测试。
- `docs/backend-runtime.md`：运行机制、预算、资料清理与生产接入边界。

## 运行边界

文件保存在私有R2，结构化数据存D1。当前Worker在发起处理的POST中执行任务并注册`waitUntil`，进度落库并可轮询；中断任务可按租约恢复。正式无人值守规模运行需补Cloudflare Queue/Workflow及自动租约恢复，不能把请求尾部执行等同于持久队列。

图片与扫描件尚无OCR服务；会提示改交可读PDF、DOCX或文本。导出采用浏览器打印/另存PDF，网页明确如此标注。自动保存期限和备份过期策略尚未启用，当前不承诺某个自动清理天数；学生可主动删除材料和派生内容，必要支付账目按业务范围保留。
