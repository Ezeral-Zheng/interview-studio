# Vercel 部署与支付宝预检

日期：2026-11-07（北京时间）。Vercel 沙箱预览版与 Cloudflare 后台已发布，完成公网接口和私有上传验收；尚未完成付款成功、真实通知、退款及正式收款验收。

## 选择的结构

Vercel 托管 React 前端静态资源，同源 `/api` 通过 Vercel 路由到独立 Cloudflare Worker；D1 保存订单及任务账本，R2 保持材料私有，Cron 消费现有持久任务。沿用现有业务实现，不迁移本地学生材料或测试订单到线上。

原项目原生 Next.js 构建遇到 `cloudflare:workers` 协议错误。因此新增独立前端构建入口，复用现有 React 组件；原本地 Vinext 预览保持原启动方式。Vercel 不运行 Cloudflare 虚拟模块，也不以函数请求承载整份报告生成。

`npm run build:vercel` 生成 Build Output API v3 的 `.vercel/output/`，要求服务端变量 `INTERVIEW_API_ORIGIN`（后台 HTTPS origin）及 `INTERVIEW_ORIGIN_SECRET`（32随机字节的64位十六进制字符串）。密钥只进入私有服务端路由配置，不进入静态JS或HTML。API路由覆盖客户端同名认证头；所有API响应禁止CDN缓存。前端不保存数据库、模型或支付私钥。

`npm run build:backend` 生成 `outputs/cloudflare-backend/`。将 `deploy/cloudflare/wrangler.example.jsonc` 中的绑定替换为实际D1/R2，执行 drizzle 的0000至0004迁移，配置私有密钥后再发布Worker。不要将示例数据库ID用于部署；不要把本地Wrangler目录当作线上数据库。

后台要求 `AUTH_MODE=email`、`AUTH_LOCAL_PREVIEW=false`，不接受Sites请求头身份；同源判断使用服务端配置的 `APP_PUBLIC_URL`，不信任请求任意选择的转发主机。登录Cookie、文件字节、支付宝通知原文均保留。未经共享密钥认证的后台直连请求被拒绝。Vercel同源API代理已实测10MB上传，并从R2取回核对SHA-256一致；120秒代理超时、长任务和报告完整闭环尚需单独验收。

Cron每分钟检查持久任务。发布前应核实Cloudflare套餐的CPU与Cron限制，验证后台长任务、重试和租约恢复。邮箱、DeepSeek、TikHub及百度解析密钥按实际能力配置；缺少服务凭证时不得宣称完整产品可用。

## 支付宝真实沙箱预检

使用本机已有的支付宝沙箱凭证，通过现有 `lib/alipay.ts` 和官方SDK执行，未打印、提交或上传私钥：

- 向 `openapi-sandbox.dl.alipaydev.com` 实际发起 `alipay.trade.query`，HTTP200，支付宝响应验签通过。构造的不存在订单返回 `40004 / ACQ.TRADE_NOT_EXIST`，验证了本次请求的联网、应用凭证和签名接受情况，不表示付款成功。
- 实际提交RSA2签名的 `alipay.trade.page.pay` 沙箱请求（0.01元），收到HTTP302，目标为官方 `unitradeprod-sandbox.dl.alipaydev.com` 收银台。未完成付款，不涉及真实资金。
- 最初本地沙箱配置未包含公网 `notify_url`；部署后已配置直接Worker通知地址，避免Vercel预览登录保护拦截。目前未提供正式环境AppID、收款方ID、私钥、公钥及生产开通结果，正式收款未验证。

下一步公网闭环：取得固定HTTPS站点地址 → `APP_PUBLIC_URL`设为该地址 → `ALIPAY_NOTIFY_URL`设为 `/api/payments/webhooks/alipay` 的完整地址 → 沙箱付款 → 通知验签及核对app_id/订单号/金额/收款方 → 订单只更新一次 → 主动查询补偿及测试退款。浏览器回跳不能作为支付成功依据。支付通知路径不得被Vercel登录保护或Cloudflare挑战页拦截。

正式收款前换成同一正式应用的完整凭证，并核对产品签约生效状态。保持测试和正式账目隔离。当前 `TEST_PAYMENTS_ENABLED=false` 配置示例避免把开发用模拟付款公开为正式收款。

## 域名与账号

阿里云注册域名后可以按Vercel实际给出的DNS记录绑定站点并启用HTTPS。注册商不改变服务器所在地；Vercel仍为境外托管，不能因此承诺大陆稳定访问。收费运营应采用符合商业用途的Vercel套餐，Hobby仅限官方允许的个人非商业使用。

Vercel工作区授权已生效，已创建 `interview-studio` 项目（`prj_0Yt1sO41qS8oO8SYAdMBnzzzjyAh`），构建运行时固定为已验证的Node22。当前Vercel的GitHub连接尚不能访问此私有仓库；首次部署可使用受控源文件上传，自动Git部署另需该仓库的读取授权。Cloudflare OAuth已完成，D1、私有R2和后台Worker均已发布。Vercel预览保留登录保护，可生成临时分享链接；首次发布不代表已启用Git自动部署。

参考：

- [Vercel中国大陆访问说明](https://vercel.com/kb/guide/accessing-vercel-hosted-sites-from-mainland-china)
- [Vercel路由与外部来源](https://vercel.com/docs/routing/rewrites)
- [Build Output API配置](https://vercel.com/docs/build-output-api/configuration)
- [Vercel代理120秒限制](https://vercel.com/docs/limits#proxied-request-timeout)
- [Vercel Hobby用途限制](https://vercel.com/docs/plans/hobby)
- [支付宝网页应用收款接入](https://aipay.alipay.com/docs/vibe-pay/ai-web-app-payment-qianyi/ai-web-app-payment-integration-guide.html)

## 本地候选验收

前端 Vercel Build Output API v3 构建、后台构建、Worker发布 dry-run、TypeScript与迁移源码ESLint通过。新增5项代理与认证测试验证Cookie/回调原文不变、跨站请求被拒绝、伪造Sites身份无效、同名来源认证头被覆盖、10MB字节流完整。全部290项业务回归测试通过。

隔离测试资料的浏览器验收：Vercel前端包展示83题总结，未观察到页面脚本错误；390px无横向溢出；支付回跳链接正确指向原订单。用于验收的共享来源密钥未进入静态JS/CSS。以上为本地候选验证，不包含公网代理、付款或回调成功的结论。

## 首次发布执行记录

Cloudflare OAuth已成功，线上预览数据库 `interview-studio` 已创建，5个迁移均已应用。该数据库用于沙箱联调，正式收款应使用独立生产资源，不在同一账本上切换支付环境。R2最初返回10042，用户已在控制台启用订阅；私有桶 `interview-studio-private-preview` 已创建并验证上传、读取字节及删除。

为避免要求用户再次配置另一GitHub账号的安装权限，首次Vercel发布采用一次性私有归档构建：GitHub生成绑定确切提交、短期有效的下载地址，作为Vercel加密构建变量传入；Vercel仅取得该次源代码归档，不获得GitHub访问令牌。隔离引导程序核对仓库、完整提交及解包路径，拒绝覆盖现有本地源码，并在依赖安装前移除下载凭证。后续自动Git部署仍需私有仓库的读取授权。

沙箱环境在网页与付款按钮明确显示。预览环境可让支付宝直接POST后台的唯一通知路径 `/api/payments/webhooks/alipay`，以避免Vercel预览登录保护拦截机器通知；此路径仍由原支付处理器执行RSA2验签和订单、金额、收款方核对，伪造通知测试拒绝通过，其余后台路径继续要求Vercel来源密钥。通知地址应保持HTTPS且由服务端配置，不携带Vercel预览访问凭据。

## 后台运行时修复

实际发布复现了SDK依赖的CommonJS外部 `require(node:assert)` 无法在Worker模块中加载；仅完成静态编译或dry-run不能发现该初始化错误。新增 `verify:backend`，对完整后台产物在隔离workerd中实际启动，拒绝未认证请求并关闭运行时，不调用收费服务。该检查修复前失败、修复后通过。

后台构建采用Rolldown官方 `esmExternalRequirePlugin` 将Node内置模块的外部require转换为静态ESM导入，移除冲突的外部模块配置，保留SDK验签与支付业务规则。Rolldown及Miniflare列为明确的开发依赖。远端Worker已成功通过验证并发布到预览环境，R2私有桶已创建；前端与完整支付链路继续验收。


## 公网预览验收记录

- 前端：`https://interview-studio-617916061-1620s-projects.vercel.app/studio`，Vercel deployment `dpl_FanndPpuCveKwqmooBhTvrnt46KM`，target `staging`（preview环境），状态READY。部署源码提交 `e1b8309871c342aefed321a698c602224331c425`；构建约23秒。
- 后台：`https://interview-studio-preview-api.617916061.workers.dev`，Worker版本 `5a42cb35-3300-40f4-bfbf-7bafacca157b`；APP_PUBLIC_URL为上述稳定前端origin。
- 公网bootstrap HTTP200，沙箱标识与两组项目数据正常；API响应no-store。Vercel覆盖伪造来源头，后台未经认证直连403，匿名订单401，普通用户后台权限403。
- 使用直接写入D1的临时虚构QA会话验证订单接口，不属于邮箱登录验收。10MB合成PDF通过Vercel上传R2，从私有桶取回SHA-256一致；未付款读取409，匿名访问401，材料和草稿随后删除。
- 已部署Worker生成RSA2签名的支付宝沙箱收银台表单，回跳与通知地址正确；从Worker实际执行主动查询HTTP200，未付款订单仍pending。伪造通知HTTP400，通知路径GET仍403；尚不能据此宣称真实付款回调已跑通。
- 桌面及390px移动端页面加载，未观察到JS异常或水平溢出。
- 本次源代码回归297/297通过，TypeScript通过，后台产物隔离workerd实际启动通过。一次性归档下载构建凭据在成功后替换为失效值；共享后台密钥仅在服务端路由，未进入前端静态包。

已配置TikHub和百度解析，以及现有支付宝沙箱凭证。Resend发信凭证已补齐并完成QQ邮箱实收测试，当前使用resend.dev测试发件地址，仅可向Resend注册邮箱发送；学生开放还需验证自有发信域名。DeepSeek凭证仍缺失，个性化生成尚不可交付验收；不应开放真实付费投放。仍需完成真实沙箱付款通知/退款、模型报告全流程、邮件投递及正式支付宝签约与生产凭证配置。正式支付必须使用独立生产账本，不能把此沙箱数据库直接改为正式环境。

沙箱收银台浏览器实测两次均到达官方 `unitradeprod-sandbox.dl.alipaydev.com`，但页面返回 `SYSTEM_ERROR / 系统有点儿忙，一会儿再试试`，未出现可付款界面。应用ID、公钥、私钥、收款方与同一份本地沙箱配置匹配；原因尚未确定，不将此现象归因于已确认的支付宝故障。未完成买家付款、成功通知或退款。


## Resend验证码接入记录（2026-11-07）

用户选定Resend，已将EMAIL_API_KEY和EMAIL_FROM作为Cloudflare后台运行时秘密配置，并同步到已忽略且权限0600的本地运行配置；未提交凭证到Git或写入Vercel静态资源。

当前发件地址为 `面试研习室 <onboarding@resend.dev>`，用于尚未购买域名时的账号内测试。通过Vercel线上同源API调用 `/api/auth/code`，HTTP200，邮件服务配置标记为true、本地验证码预览为false、响应不包含验证码，10分钟有效。用户明确确认其注册QQ邮箱已收到验证码，因此发信与该次投递已验证。尚未完成真实浏览器验证码登录验证，不据此宣称所有邮箱或完整登录链路已验收。

面向学生开放前，在Resend验证自有发信域名，按其控制台配置DNS后替换EMAIL_FROM；先验证QQ、163、Gmail等实际投递与完整登录。使用resend.dev时的收件限制参见[Resend官方说明](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)。
