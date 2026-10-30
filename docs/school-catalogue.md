# 学校目录与项目输入

学校目录独立于面经库。可选择学校不代表该学校所有专业已有面经；专业提交后才查询或首次采集。

- 榜单：QS World University Rankings 2027，核对日期 2026-10-16。
- 官方前200完整表：https://www.topuniversities.com/qs-top-uni-wur
- 发布版本说明：https://www.qs.com/insights/qs-world-university-rankings-2027-results-table-excel
- 快照：`lib/schools-data.ts`，200条前200记录；学校名称、地区、排名取自官方表，中文名称为本地显示译名。
- 地区：美国38、香港5、新加坡2、英国28、澳洲13、其他114。其他包含中国内地、台湾及未单列国家或地区。
- 澳门没有学校进入该版前200，为可用性另补两所学校，并明确标记 `top200: false`、`rank: null`，不混入前200计数。
- 澳门大学：https://www.topuniversities.com/universities/university-macau
- 澳门科技大学：https://www.topuniversities.com/universities/macau-university-science-technology

前端只允许选择目录中的学校；搜索文字不作为自由填写的学校提交。切换学校或筛选至其他地区会清空不再适用的专业。Other 专业要求非空完整名称；学校与专业组合由服务端再次校验。等价专业名称归一化后共用同一库，已暂停项目不能借 Other 绕过暂停。

新项目无需前置审批。付款后复用已收集信息，或启动一次 TikHub 采集。采集完成而无足够相关面经时自动退款；测试收退款通过事务同步订单、支付事件、退款记录与任务状态。当前真实资金渠道未接入，真实订单会登记退款请求，等待渠道处理。
