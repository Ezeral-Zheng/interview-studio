# 面试研习室：中国大陆直连部署调研

调研日期：2026-10-31。用户已确认：目前只有本地网站与支付宝沙箱。本文件是部署建议，尚未执行服务器购买、备案、商户签约、生产迁移或真实资金测试。

## 建议选择

正式站优先部署在阿里云或腾讯云的中国大陆地域，使用自有备案域名、HTTPS、常驻 Node 服务、国内私有对象存储和独立后台任务进程。首期采用单机持久 SQLite，保留现有 SQLite SQL 与订单状态机；规模扩大时再评估数据库迁移。

建议优先评估阿里云杭州/上海地域，腾讯云上海/广州地域可作为同等架构备选。选择阿里云是部署和运维的便利取舍，支付宝接口本身不要求服务器购买在阿里云。

这里的“国内内网”按“中国大陆用户无需代理即可访问的公网网站”理解。如果实际是学校或企业的封闭局域网，需要重新设计公网支付通知入口；仅有局域网地址的服务不能直接接收支付宝公网回调。

## 三条路径比较

| 路径 | 国内访问与上线条件 | 对本项目的影响 | 判断 |
| --- | --- | --- | --- |
| 大陆服务器＋备案域名 | 站点在大陆提供服务，先完成适用备案和手续；可直接服务国内用户，仍须实测运营商网络 | 迁移 Cloudflare 运行时、数据库、文件存储；保留支付业务 | 正式收款首选 |
| 香港服务器＋自有域名 | 香港托管一般不要求大陆服务器对应的 ICP 备案，但跨境链路的时延和稳定性须实测；支付产品及经营手续另行核实 | 同样需要适配运行环境；不能解决所有业务资格问题 | 可评估验证用途，不作为本项目首选 |
| 继续当前 Sites/Cloudflare 架构 | 自定义域名不能单独保证大陆访问体验；Cloudflare 中国网络另有企业订阅条件 | 代码改动可能较少，但国内数据位置、D1、登录及网络仍需核实 | 当前阶段不建议作为正式站默认方案 |

大陆与境外托管的备案区别见[阿里云官方说明](https://www.alibabacloud.com/help/zh/icp-filing/basic-icp-service/product-overview/icp-filing-requirements-for-a-regular-website)。Cloudflare 中国网络需要 Enterprise 加购，不是普通套餐换域名即可启用，见[接入条件](https://developers.cloudflare.com/china-network/get-started/)。其产品清单还说明 R2 存储桶不能建在中国大陆；不能把“中国 CDN 节点”等同于本项目数据和应用已全部落地大陆，见[产品及限制](https://developers.cloudflare.com/china-network/reference/available-products/)。

## 当前代码决定了哪些工作

以下结论来自当前工作区代码，不是仅按 README 推测。README 中部分“未接正式支付”“尚无自动清理”的描述落后于现有实现，不能直接作为上线状态证明。

| 部分 | 当前实现证据 | 大陆部署建议 |
| --- | --- | --- |
| Web 运行环境 | `vite.config.ts` 使用 vinext、Cloudflare Vite 插件与 Sites 插件；`package.json` 的 start 是本地 Wrangler | 首选评估标准 Next.js Node 部署，保留 React 页面和业务模块；转换构建入口并验证兼容性，不能直接执行现有 start 当生产服务 |
| 环境与 API | `app/api/[...path]/route.ts`、`db/index.ts` 导入 `cloudflare:workers`；沙箱页面也有运行时导入 | 改成服务端环境加载和国内存储适配；清理生产路径中的 Sites 专用能力 |
| 数据库 | `lib/store.ts` 使用 D1 的 prepare/bind/batch；SQL 含 SQLite JSON、rowid、INSERT OR IGNORE | 首期使用磁盘 SQLite，编写生产适配器，完整保留 batch 原子事务、changes 返回值与唯一约束。不要直接换 MySQL 并假设 SQL 全兼容 |
| 私人材料 | `RuntimeEnv.BUCKET` 是 R2，上传、解析结果及删除经该接口处理 | 迁到国内私有 OSS/COS，适配 get/put/delete；学生通过有权限校验的应用接口读取，材料桶不公开 |
| 登录 | `AUTH_MODE=site` 依赖 Sites 的 ChatGPT 身份；已有 `AUTH_MODE=email` | 正式站改用自己的邮箱验证码登录；当前邮件适配器固定请求 Resend，建议接入国内邮件服务并测试 QQ/163 等实际投递 |
| IP 限流 | `lib/auth.ts` 读取 `CF-Connecting-IP` | 迁移后由可信 Nginx 写入真实来源 IP，删除客户端伪造头；相应调整限流取值，避免所有访客落入 unknown |
| 后台处理 | 已有 `work_queue`、租约恢复、维护接口和 `scripts/run-maintenance.mjs` | 由 systemd/Docker 重启策略持续运行独立进程；启用 `BACKGROUND_PROCESSING=true`，不能依赖用户一直开着网页 |
| 支付 | `lib/alipay.ts` 使用 `alipay-sdk`、page.pay、RSA2；`lib/payments.ts` 有账本和验签核对 | 保留现有渠道和业务规则，验证 Node 下的 SDK transport；迁移只应改变部署配置和必要适配 |

`tests/harness.ts` 已有内存 SQLite 对 D1 接口的测试适配，说明可以沿该接口减少改动，但它不是可直接上线的生产数据库实现。持久化、并发锁、备份恢复、进程退出和磁盘故障仍需单独处理。

## 首期部署结构

```text
国内用户浏览器
  → 自有域名 / HTTPS 443
  → Nginx
  → Node Web 服务（仅监听本机端口）
      ├─ SQLite（持久数据盘；订单、账本、任务、登录）
      ├─ 国内私有 OSS/COS（PS、CV、解析结果）
      ├─ 国内邮件服务（验证码）
      ├─ 支付宝生产网关
      ├─ DeepSeek / 百度解析
      └─ TikHub（部署地域实测可达性）

独立维护进程 → 本机受令牌保护的 maintenance 接口
支付宝服务器 → 公网 HTTPS 支付通知接口 → 落账及任务入队
```

Node Web 和维护进程都必须可自动启动、异常重启。SQLite 只放持久磁盘并做一致性备份，首期保持单台应用主机；多机共享数据库之前另做架构调整。对象存储和数据库备份应独立于应用容器生命周期，并演练恢复。

应用可以适配标准 Next.js 自托管；Next 官方也建议在应用前部署 Nginx 等反向代理，见[自托管指南](https://nextjs.org/docs/app/guides/self-hosting)。这是迁移目标，尚未验证当前项目直接使用 next build 能通过。

Nginx 需要保留正确外部域名和 HTTPS 信息，使同源校验、Secure Cookie 和支付返回地址一致。内部维护请求需能容纳现有最长 650 秒的请求等待，或后续改为本机直接调用任务执行器；学生页面请求和支付回调不应等待整份报告生成。静态文件可以缓存，用户 API、报告和支付状态禁止共享缓存。

## 支付宝兼容性与生产切换

当前接口是 `alipay.trade.page.pay`，与官方 AI 网页应用收款指南的基础收款路径一致。迁到国内 Node 服务并不要求改换收款产品或收款平台。官方指南当前明确支持个人收款场景；是否能开通、可用额度和需要的主体资料，以用户账号的官方申请结果为准，不能把沙箱应用视为已获生产资格。见[官方接入指南](https://aipay.alipay.com/docs/vibe-pay/ai-web-app-payment-qianyi/ai-web-app-payment-integration-guide.html)。

建议配置示意（example.com 为占位域名，秘密均放服务端，不放前端变量）：

```dotenv
APP_PUBLIC_URL=https://example.com
ALIPAY_NOTIFY_URL=https://example.com/api/payments/webhooks/alipay
ALIPAY_ENV=production
AUTH_MODE=email
AUTH_LOCAL_PREVIEW=false
TEST_PAYMENTS_ENABLED=false
BACKGROUND_PROCESSING=true
```

另需填写同一生产应用的 `ALIPAY_APP_ID`、`ALIPAY_SELLER_ID`、应用私钥和支付宝公钥，以及稳定的 `APP_ENCRYPTION_KEY`、维护令牌、管理员白名单和各服务凭证。沙箱凭证不能用来收取真实资金。

迁移时保留这些支付行为：

1. 公网通知地址直接接受 POST，不要求登录、Cookie、验证码或浏览器脚本；不要在通知路径上加人机验证或登录跳转。
2. 先验签，再核对应用、商户、订单、金额与交易状态；重复通知只能落账和发放一次。
3. 返回页只展示查询状态，不能单凭用户“跳回网站”标记已支付。
4. 支付回调先完成短事务落账与任务入队，成功后返回既有纯文本响应；报告由后台处理。
5. 保留主动查单、退款查询及稳定退款请求号；未知结果先对账，不能当作资金已退回。
6. 国内域名及实际业务地址按该生产产品后台要求登记或审核；没有变更应用身份的需求时，不因迁移主机重建另一套支付身份。

当前 SDK 增加了用于 Workers 的 fetch transport，并保留额外响应检查。Node 迁移时应先验证该适配；若调整传输层，保留签名、响应验证及现有异常处理，不能只删除 transport 就认定兼容。官方提供 [Node SDK](https://github.com/alipay/alipay-sdk-nodejs-all)，本项目使用的正是该 SDK。

## 域名、备案和经营手续

先确认自己准备以个人还是经营主体运营，再安排域名实名、备案和生产收款申请；尽量让域名、实际运营者与收款申请信息保持清楚一致。新域名应选择支持实名和备案的后缀及注册渠道。

大陆服务器对外开站前需完成相应 ICP 备案。若已在其他厂商备案，还要核对接入备案。购买服务器前确认套餐支持备案，避免买到不能用于备案验证的产品；见[阿里云备案前准备](https://help.aliyun.com/zh/icp-filing/basic-icp-service/user-guide/overview)。

ICP备案、经营性 ICP 许可和公安联网备案用途不同。付费 AI 面试报告是否涉及经营性互联网信息服务或其他业务要求，应按实际服务范围向属地主管部门及接入商核实，不能仅凭“接了支付宝”就判断一定需要或一定不需要某项许可。支付宝自己的[经营上线手续说明](https://aipay.alipay.com/docs/website-app-filing)也是按经营性业务给出指引，不能把支付产品资格替代网站经营手续。

## 成本参考

首期按低访问量、模型在外部 API 执行考虑，建议从 2 核 4 GB Linux 实例评估；它是起步配置，不是并发或容量保证。大型目录数据的构建最好在独立构建环境完成，部署后再测运行内存和磁盘增长。

作为公开价格锚点，腾讯云官方调价公告列出的大陆通用型 2 核 4 GB、90 GB SSD、6 Mbps、800 GB 月流量套餐为 80 元/月，见[官方公告](https://cloud.tencent.com/document/product/1207/119345)。这是公告刊例，不代表当前账号最终结算价；阿里云与腾讯云均应以购买页的地域、续费、带宽及备案条件核价。

建议先预留 **100–300 元/月基础设施预算**，这是本调研的规划估算，不是云厂商报价。范围包括一台小型服务器、少量私有存储和备份、低量邮件及域名摊销。模型、TikHub、百度 OCR、支付手续费另计；使用独立托管数据库或更高带宽会增加费用。首期无需仅为该站采购 Kubernetes 集群或复杂多机架构。

## 推荐执行顺序

1. 核实支付宝现有“AI 网页应用收款”生产申请入口、账号资格和需要的主体资料。当前仅有沙箱，先确认实际能走通的生产路径，再确定备案主体。
2. 选域名与同一运营主体，选择支持备案的大陆服务器套餐，提交适用备案材料。审核期间继续本地开发，不把未备案站点作为公开正式服务。
3. 在独立部署分支完成 Node、SQLite、OSS/COS、邮件与可信代理适配，保留现有页面、付款状态机和后台任务设计。
4. 初始化全部数据库迁移，导入经过核对的学校专业与面经数据；测试订单和沙箱交易不要混入生产账本。必要的历史配置通过受控迁移导入。
5. 备案及相关手续完成后接入域名与 HTTPS，部署 Web 和维护服务，验证重启恢复、材料访问权限、备份和日志。
6. 准备清楚的服务说明、价格、报告样例、交付方式及退款规则，按官方流程提交生产支付审核并配置生产凭证。
7. 在用户明确授权的金额和范围内完成一次小额真实付款、回调、交付、退款和对账验证；这一步会发生真实资金操作，不能以本地测试替代。
8. 用关闭代理的大陆网络测试：电信/联通/移动或多个实际目标网络，覆盖打开页面、验证码、上传、PC/手机付款、异步生成、下载及历史查询。全部通过后再正式推广。

## 尚需上线实测的事项

- **TikHub**：现有代码访问 `api.tikhub.io`，尚未从拟选大陆地域验证连通性、超时和额度。新专业的首次建库依赖该服务；已有题库的报告仍需模型等服务可用。
- **邮件**：接入商配置正确不等于 QQ/163 等邮箱一定及时收到验证码，要测实际投递和垃圾箱情况。
- **支付宝**：沙箱成功不证明生产申请通过、生产签名可用、公网通知可达或真实退款完成。
- **框架与数据**：当前是 vinext/Workers 构建，迁移 Next.js Node 的兼容性、SQLite 事务及实际负载尚未验证。
- **后台恢复**：现有维护接口是代码能力；线上须有独立进程持续运行且心跳正常，才能承诺关掉网页后继续处理。

## 补充：与 Vercel 的对比

2026-10-31 用户补充：以前用过 Vercel，希望比较该方案。判断是：Vercel 在发布体验和托管运维上更便利，也能承载现有支付宝服务端支付模式；如果“中国大陆用户稳定直连”是正式站的硬要求，仍优先大陆服务器。

| 对比项 | Vercel | 大陆服务器方案 |
| --- | --- | --- |
| 发布与维护 | 自动构建、预览、回滚等托管能力方便，减少服务器维护 | 需配置发布、进程守护、证书、备份和监控 |
| 大陆访问 | 官方明确没有大陆服务器/CDN 节点；自有域名可改善部分访问问题，但不能保证可用性 | 可避免用户入口的跨境链路，仍需实际运营商测试 |
| 支付宝 | 技术上可以调用相同 SDK/API 并提供 HTTPS 回调，生产资格与网络另验收 | 同样可接，不因选择阿里云而自动开通支付 |
| 现有代码迁移 | 也要替换 cloudflare:workers、D1/R2 绑定和 Sites 身份，不能视为一键导入即用 | 同样要做运行时适配；可保留单机 SQLite SQL |
| 数据库存储 | 普通 Functions 的文件系统不能作为本地持久账本；需外部数据库或另评估平台持久化产品 | 可把 SQLite 放持久磁盘；单机起步较直接 |
| 文件上传 | 现有上传经过应用 API，允许 10 MB；Functions 单次请求上限 4.5 MB，需要改直传私有对象存储并由服务端确认归属 | 可按应用 10 MB 规则设置代理和应用上限，仍要鉴权与容量控制 |
| 报告后台任务 | 可用 Workflows 或外部执行器；当前常驻维护脚本不能原样作为函数永久运行 | 可直接部署常驻维护进程，保留现有任务队列和租约 |
| 收费站成本 | Hobby 仅限非商业个人使用；生产付费站应按 Pro 或 Enterprise 规划。Pro 当前 20 美元/月起，另核算用量、数据库和存储 | 本文 100–300 元/月是基础设施估算，模型等外部调用另计 |
| 备案及手续 | 境外托管条件与大陆托管不同，但不能因此推定支付或经营资质自动满足 | 大陆开站前完成适用备案及手续 |

上述平台信息依据：[大陆访问说明](https://vercel.com/kb/guide/accessing-vercel-hosted-sites-from-mainland-china)、[Functions 文件系统](https://vercel.com/docs/functions/runtimes)、[请求体及执行限制](https://vercel.com/docs/functions/limitations)、[Hobby 使用范围](https://vercel.com/docs/plans/hobby)、[价格](https://vercel.com/pricing)。成本比较没有把 Vercel 平台价格误当作整个网站的全包费用。

Vercel 可以选择香港等函数地域，但地域设置不是大陆落地部署，也不代表所有静态资源和用户请求都会变成大陆链路。官方建议优先使用自有域名和自托管资源；仍不保证大陆可用，也不推荐简单在 Vercel 前面叠加反向代理来解决问题。见上面的大陆访问说明及[地域文档](https://vercel.com/docs/regions)。

不能按旧教程认定“Vercel 最多运行十几秒、不能生成 AI 长报告”。当前 Fluid Compute 的 Pro/Enterprise 一般可配置到 800 秒，特定运行时还有 1800 秒扩展测试能力；本项目维护请求客户端的 650 秒等待并不构成 Pro 的必然硬性阻断。不过，超时上限与持久恢复是不同问题，迁移时依然需要适配调度和重试。Vercel 已有可以持久恢复和重试的 [Workflows](https://vercel.com/docs/workflows)，可作为另一条实施路线，改造成本需要计入。

对于当前阶段，建议：若希望先分享页面、演示或测试沙箱，可以评估 Vercel 测试部署并测国内网络；涉及商业宣传或收费时按平台商业套餐要求规划。正式面向国内学生收费，优先大陆单站。现在就拆成“Vercel 前端＋国内后端”会同时引入跨境入口、跨域登录和两套发布流程，暂不建议作为首期架构。

## 补充：像 Vercel 一样从 GitHub 自动部署的国内平台

用户进一步明确偏好：连接 GitHub 后自动构建、获得链接，尽量减少服务器维护。按这一偏好，应把国内托管应用平台放在自行运维 ECS 之前评估。

首先区分域名与服务器：在阿里云购买或管理域名，再按 Vercel 控制台要求设置 DNS，网站依然由 Vercel 托管。域名所在的厂商不决定应用运行位置；DNS 解析不会把 Vercel 网站迁移到阿里云 ECS。见[Vercel 自定义域名配置](https://vercel.com/docs/domains/working-with-domains/add-a-domain)。

| 平台 | GitHub 自动部署能力 | 对本项目的判断 |
| --- | --- | --- |
| 腾讯云 EdgeOne Pages | 连接 Git 仓库，自动构建并发布；支持 Next.js 全栈及函数 | 操作体验最接近 Vercel；需继续验证 Node API、文件上传、持久数据库与后台任务，不能仅凭首页上线就认定全站可用 |
| 腾讯云 CloudBase 云托管 | 支持 GitHub 等仓库和自动触发部署，构建容器并托管运行 | 当前完整应用的优先评估项，免维护主机；仍需适配 Cloudflare 接口、独立数据库和私有存储，并部署持续消费任务的后台服务 |
| 阿里云 SAE | 支持从 GitHub/Gitee/GitLab/Codeup 导入源码并自动构建部署，也支持容器镜像 | 希望使用阿里云生态时的优先备选，配置项较多；同样需要数据库、私有文件与后台任务配置 |

依据：[EdgeOne Pages 快速开始](https://edgeone.cloud.tencent.com/pages/document/162936836982489088)、[CloudBase Git 等部署方式](https://docs.cloudbase.net/run/deploy/deploy/introduce)、[SAE 源码部署](https://help.aliyun.com/zh/sae/foundation-development)。

大陆托管与永久默认链接不是同一件事：CloudBase 官方说明默认域名主要供开发测试，生产浏览器访问需自定义域名；EdgeOne Pages 的大陆默认预览链接也有鉴权和有效期限制。正式收费站应使用自有备案域名和 HTTPS；域名可以继续由阿里云管理，DNS 指向选定的腾讯云托管入口，无需为此另买 ECS。见[CloudBase 默认域名限制](https://docs.cloudbase.net/service/introduce)、[EdgeOne Pages 预览链接限制](https://edgeone.cloud.tencent.com/pages/document/166037649744527360)。

这里需要调整前面的单机 SQLite 建议：CloudBase 云托管以无状态容器为基础，不能把容器本地文件当持久账本。若选择它，应接独立持久数据库并适配 SQL 和事务，而不是直接照搬 ECS 的磁盘 SQLite 方案。见[官方迁移说明](https://docs.cloudbase.net/run/best-practice/migration)。后台执行服务需持续可用，不能只依赖闲时缩容到零的 Web 实例；持续实例也会产生费用，见[服务设置](https://cloud.tencent.com/document/product/1243/77197)。

支付宝仍保留当前服务端 SDK 和账本规则。平台提供托管部署不代表支付产品已开通，也不代表当前项目无需适配；上线验收仍需覆盖公网通知、重复通知、查单、退款与后台交付。

本次仅新增并补充调研文档，没有变更业务代码，也没有消耗模型、采集、OCR 或真实支付额度。后续技术实施的第一项应是选定托管平台后完成运行时与持久化适配，再进行构建、现有回归测试及部署验收。
