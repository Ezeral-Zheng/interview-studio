# 项目面经汇总 Implementation Plan

**Goal:** 学生选择单个项目后，无需个人材料，付费获得该项目历史面经汇总。

**Architecture:** 在现有订单中保存 `productType`，旧订单默认 `personalized`，新服务为 `summary`。复用项目采集、付款确认、任务租约、交付版本和退款；汇总直接使用已入库项目资料快照，不调用个人材料解析和定制回答模型。价格独立配置，用户确认默认19.9元。

**Tech Stack:** React、TypeScript、Cloudflare D1/R2、现有支付宝收款。

- [x] 编写并运行失败测试：无材料汇总付款交付；定制服务仍需PS/CV；服务类型和价格校验；私有权限、导出、幂等、资料不足退款。
- [x] 扩展订单、设置、结账策略；付款SQL必须在事务内依据持久化服务类型判断材料条件。
- [x] 生成和校验来源可追溯的汇总快照；复用任务发布和退款保护，禁止汇总订单上传个人材料。
- [x] 增加服务选择、独立结账、汇总阅读及打印/Word导出；后台价格与订单列表区分服务。
- [x] 运行全量测试、类型检查、lint和构建，检查浏览器内选项目到交付流程；更新服务文档。

## Verification

261/261 tests passed. TypeScript, changed-source ESLint and production build passed. Browser checks cover service selection, no-material confirmation/checkout, zero-money payment, sourced summary delivery and both export routes; 390px layout has no horizontal overflow. Price confirmed by user as19.9元; deployed-site audience/source left unchanged under the pre-existing local-only boundary.
