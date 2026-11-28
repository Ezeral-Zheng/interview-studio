"use client";
import { useEffect, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  CircleDollarSign,
  Database,
  FileText,
  LayoutDashboard,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Workflow,
  X,
  Play,
  Ban,
  Download,
  PencilLine,
} from "lucide-react";
import type {
  AdminData,
  Bootstrap,
  Programme,
  Order,
  KnowledgeQuestion,
  Source,
  Job,
} from "@/lib/types";
import {
  api,
  post,
  Brand,
  Button,
  Tag,
  Busy,
  Notice,
  Modal,
  Status,
  SectionTitle,
  Empty,
  fmt,
  stageText,
} from "./ui";
import { ReportView } from "./report";
import { CollectionArchivePanel } from "./collection-archive";
import { EmailLogin } from "./email-login";
import { Readiness } from "./operations-readiness";
import { PostLinks } from "./post-links";
import { referencedSources } from "@/lib/post-links";
import { knowledgePreparationIssues } from "@/lib/knowledge-preparation";
import {
  isProgrammeUnavailable,
  programmeUnavailableMessage,
} from "@/lib/programme-availability";
type Tab = "overview" | "library" | "orders" | "jobs" | "support" | "settings";
export function Admin() {
  const [loginOpen, setLoginOpen] = useState(false);
  const [bootstrap, setBootstrap] = useState<Bootstrap | null>(null),
    [data, setData] = useState<AdminData | null>(null),
    [tab, setTab] = useState<Tab>("overview"),
    [error, setError] = useState(""),
    [success, setSuccess] = useState(""),
    [busy, setBusy] = useState(false),
    [search, setSearch] = useState(""),
    [programme, setProgramme] = useState<Programme | null>(null),
    [detailOrder, setDetailOrder] = useState<Order | null>(null),
    [detailJob, setDetailJob] = useState<Job | null>(null),
    [editingQuestion, setEditingQuestion] = useState<KnowledgeQuestion | null>(
      null,
    ),
    [editingSource, setEditingSource] = useState<Source | null>(null),
    [newProgramme, setNewProgramme] = useState(false),
    [replyTo, setReplyTo] = useState<string | null>(null),
    [reply, setReply] = useState(""),
    [token, setToken] = useState(""),
    [refundTo, setRefundTo] = useState<{ id: string; action: string } | null>(
      null,
    ),
    [settings, setSettings] = useState({
      price: 199,
      summaryPrice: 19.9,
      contact: "",
      serviceDescription: "",
      model: "deepseek-flash",
      apiKey: "",
    }),
    [newForm, setNewForm] = useState({
      school: "",
      name: "",
      shortName: "",
      aliases: "",
    }),
    [mergeId, setMergeId] = useState(""),
    [questionUrls, setQuestionUrls] = useState<string[]>([]);
  const reload = async () => {
    const r = await api<AdminData>("/admin");
    setData(r);
    return r;
  };
  useEffect(() => {
    api<Bootstrap>("/bootstrap")
      .then(async (b) => {
        setBootstrap(b);
        if (b.user?.isAdmin) {
          const r = await reload();
          setSettings({
            ...r.settings,
            summaryPrice: r.settings.summaryPrice ?? 19.9,
            apiKey: "",
          });
        }
      })
      .catch((e) => setError(e.message));
  }, []);
  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    setSuccess("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const refresh = () =>
    act(async () => {
      await reload();
      setSuccess("数据已刷新");
    });
  const openProgramme = (id: string) =>
    act(async () => {
      const r = await api<{ programme: Programme }>("/admin/programmes/" + id);
      setProgramme(r.programme);
    });
  const saveProgramme = (patch: unknown, onSaved?: () => void) =>
    act(async () => {
      const r = await api<{ programme: Programme }>(
        "/admin/programmes/" + programme!.id,
        { method: "PATCH", body: JSON.stringify(patch) },
      );
      setProgramme(r.programme);
      onSaved?.();
      await reload();
      setSuccess("专业资料已保存为新版本");
    });
  const nav: { id: Tab; name: string; icon: ReactNode }[] = [
    { id: "overview", name: "运营概览", icon: <LayoutDashboard size={18} /> },
    { id: "library", name: "学校与面经库", icon: <Database size={18} /> },
    { id: "orders", name: "订单与报告", icon: <FileText size={18} /> },
    { id: "jobs", name: "生成任务", icon: <Workflow size={18} /> },
    { id: "support", name: "反馈与退款", icon: <MessageSquare size={18} /> },
    { id: "settings", name: "服务设置", icon: <Settings2 size={18} /> },
  ];
  const attentionJobs =
    data?.jobs.filter(
      (j) =>
        ["failed", "needs_input"].includes(j.status) &&
        !["KNOWLEDGE_WAITING", "DOCUMENT_PARSE_WAITING"].includes(
          j.errorCode || "",
        ),
    ) || [];
  const attentionRefunds =
    data?.refunds.filter((r) =>
      ["requested", "processing", "failed", "pending"].includes(r.status),
    ) || [];
  const attentionKnowledge =
    data?.programmes.filter((p) =>
      ["needs_review", "insufficient"].includes(p.status),
    ) || [];
  const attentionFeedback =
    data?.feedbacks.filter((f) => f.status === "open") || [];
  const needsAttention = attentionJobs.length;
  const logout = () =>
    act(async () => {
      await post("/auth/logout");
      setData(null);
      setBootstrap(null);
      setProgramme(null);
      setDetailOrder(null);
      setDetailJob(null);
      setEditingQuestion(null);
      setEditingSource(null);
      setReplyTo(null);
      setRefundTo(null);
      setNewProgramme(false);
      setToken("");
      location.reload();
    });
  const filteredOrders =
    data?.orders.filter((o) =>
      (o.id + o.school + o.programmeName + o.userId)
        .toLowerCase()
        .includes(search.toLowerCase()),
    ) || [];
  return (
    <div className="admin-page">
      <header className="site-header admin-header">
        <Brand admin />
        <div className="admin-header-right">
          <Tag tone="green">运营管理</Tag>
          <a href="/studio" className="text-link">
            学生端
            <ArrowUpRight size={15} />
          </a>
          {bootstrap?.user &&
            (bootstrap.settings.authMode === "site" ? (
              <a
                className="text-link"
                href="/signout-with-chatgpt?return_to=/admin"
                target="_top"
              >
                退出登录
              </a>
            ) : (
              <button className="text-link" onClick={logout}>
                退出登录
              </button>
            ))}
          <span className="user-chip">
            <span>管</span>
            {bootstrap?.user?.name || "管理员"}
          </span>
        </div>
      </header>
      {!bootstrap ? (
        <Busy />
      ) : !bootstrap.user ? (
        <div className="admin-access paper">
          <ShieldCheck size={35} />
          <h1>登录管理空间</h1>
          <p>请先登录，再使用管理员账户访问。</p>
          {bootstrap.settings.authMode === "site" ? (
            <a
              className="btn btn-primary"
              target="_top"
              href="/signin-with-chatgpt?return_to=/admin"
            >
              登录
              <ArrowRight size={16} />
            </a>
          ) : (
            <Button onClick={() => setLoginOpen(true)}>
              邮箱登录
              <ArrowRight size={16} />
            </Button>
          )}
        </div>
      ) : !bootstrap.user.isAdmin ? (
        <div className="admin-access paper">
          <ShieldCheck size={35} />
          <h1>管理员访问</h1>
          <p>
            当前账户尚无管理权限。首次部署可使用私密的初始化口令激活唯一管理员。
          </p>
          {error && <Notice error>{error}</Notice>}
          <label className="field">
            管理员初始化口令
            <input
              type="password"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              autoComplete="off"
            />
          </label>
          <Button
            disabled={busy || !token}
            onClick={() =>
              act(async () => {
                await post("/admin/activate", { token });
                location.reload();
              })
            }
          >
            激活管理员
          </Button>
          <a className="text-link mt" href="/studio">
            返回学生端
            <ArrowRight size={14} />
          </a>
        </div>
      ) : (
        <div className="workspace-layout admin-layout">
          <aside className="workspace-sidebar">
            <span className="sidebar-label">运营工作空间</span>
            {nav.map((n) => (
              <button
                key={n.id}
                className={tab === n.id ? "active" : ""}
                onClick={() => {
                  setTab(n.id);
                  setSearch("");
                  setError("");
                  setSuccess("");
                }}
              >
                {n.icon}
                {n.name}
                {n.id === "support" &&
                  attentionRefunds.length + attentionFeedback.length > 0 && (
                    <i className="nav-count">
                      {attentionRefunds.length + attentionFeedback.length}
                    </i>
                  )}
              </button>
            ))}
            <div className="sidebar-bottom">
              <div className="sidebar-tip">
                <Sparkles size={22} />
                <p>让流程自己运转。</p>
                <small>你专注资料、异常与服务。</small>
              </div>
              {bootstrap.settings.authMode === "site" ? (
                <a href="/signout-with-chatgpt?return_to=/admin" target="_top">
                  <ArrowLeft size={16} />
                  退出登录
                </a>
              ) : (
                <button className="text-link" onClick={logout}>
                  <ArrowLeft size={16} />
                  退出登录
                </button>
              )}
            </div>
          </aside>
          <main className="workspace-content admin-content">
            <div className="workspace-topline">
              <span>
                管理后台 <span> / </span>
                {nav.find((n) => n.id === tab)?.name}
              </span>
              <button className="text-link" onClick={refresh} disabled={busy}>
                <RefreshCw size={14} className={busy ? "spin" : ""} />
                刷新数据
              </button>
            </div>
            {error && (
              <Notice error>
                {error}
                <button
                  className="inline-close"
                  onClick={() => setError("")}
                  aria-label="关闭错误"
                >
                  <X size={14} />
                </button>
              </Notice>
            )}
            {success && <Notice>{success}</Notice>}
            {!data ? (
              <Busy text="正在读取运营数据…" />
            ) : (
              <>
                {tab === "overview" && (
                  <>
                    <SectionTitle
                      eyebrow="THE BIG PICTURE"
                      title="把每一份准备，照顾好。"
                      description="正常订单自动生成与交付；这里集中处理资料、异常和售后。"
                      action={
                        <Tag
                          tone={
                            data.settings.providerConfigured
                              ? "green"
                              : "orange"
                          }
                        >
                          DeepSeek{" "}
                          {data.settings.providerConfigured
                            ? "已配置"
                            : "待配置"}
                        </Tag>
                      }
                    />
                    <p className="small-copy">
                      订单与异常汇总限最近 200 个订单、500
                      个任务；不是全部历史累计收入。
                    </p>
                    <div className="stat-grid">
                      <Stat
                        icon={<CircleDollarSign />}
                        label="真实已付款订单"
                        value={
                          data.orders.filter((o) => o.paymentStatus === "paid")
                            .length
                        }
                        note={`近期订单；另有 ${data.orders.filter((o) => o.paymentStatus === "test_paid").length} 个测试付款订单`}
                      />
                      <Stat
                        icon={<BookOpen />}
                        label="已自动交付"
                        value={data.stats.delivered}
                        note="最近订单范围内，含测试报告"
                      />
                      <Stat
                        icon={<Workflow />}
                        label="待处理异常"
                        value={attentionJobs.length}
                        note="失败与需处理的任务"
                      />
                      <Stat
                        icon={<MessageSquare />}
                        label="待处理退款"
                        value={attentionRefunds.length}
                        note="需要查看申请及处理结果"
                      />
                    </div>
                    <section className="paper action-center">
                      <h3>需要处理</h3>
                      <div className="flex-actions mt">
                        <Button
                          variant="secondary"
                          onClick={() => setTab("support")}
                        >
                          退款 {attentionRefunds.length} · 未解决反馈{" "}
                          {attentionFeedback.length}
                        </Button>
                        <Button
                          variant="secondary"
                          onClick={() => setTab("jobs")}
                        >
                          失败 / 待补充任务 {attentionJobs.length}
                        </Button>
                        <Button
                          variant="secondary"
                          onClick={() => setTab("library")}
                        >
                          项目资料待核对 / 不足 {attentionKnowledge.length}
                        </Button>
                      </div>
                      <div className="action-list">
                        {attentionJobs.slice(0, 4).map((j) => (
                          <button
                            className="text-link"
                            key={j.id}
                            onClick={() => setDetailJob(j)}
                          >
                            任务 {j.orderId.slice(-8)} ·{" "}
                            {stageText[j.stage] || j.stage}
                            <Status value={j.status} />
                          </button>
                        ))}
                        {attentionKnowledge.slice(0, 4).map((p) => (
                          <button
                            className="text-link"
                            key={p.id}
                            onClick={() => openProgramme(p.id)}
                          >
                            {p.school} · {p.name}
                            <Status value={p.status} />
                          </button>
                        ))}
                      </div>
                      <h4 className="mt">
                        支付异常 · {data.paymentExceptions?.length || 0}
                      </h4>
                      {data.paymentExceptions?.map((p) => {
                        const o = data.orders.find((o) => o.id === p.orderId);
                        return (
                          <div className="payment-exception" key={p.id}>
                            <span>
                              订单 {p.orderId.slice(-8)} · ¥
                              {p.amount.toFixed(2)} · {fmt(p.updatedAt)}
                            </span>
                            <Status value={p.status} />
                            {o ? (
                              <>
                                <Button
                                  variant="secondary"
                                  onClick={() => setDetailOrder(o)}
                                >
                                  查看订单与核对付款
                                </Button>
                              </>
                            ) : (
                              <div>
                                <p className="small-copy">
                                  未关联最近订单，可能已删除或超出范围；迟到款项需人工核验原支付账目，不应直接发起退款。
                                </p>
                                <Button
                                  variant="secondary"
                                  disabled={busy}
                                  onClick={() =>
                                    act(async () => {
                                      const r = await post<{
                                        configured: boolean;
                                        attempted: boolean;
                                        order: Order;
                                      }>(
                                        `/admin/orders/${p.orderId}/payment-reconcile`,
                                      );
                                      setDetailOrder(r.order);
                                      setSuccess(
                                        r.attempted
                                          ? "已定位订单并核对付款结果"
                                          : "已定位订单，仅返回本地付款状态",
                                      );
                                      await reload();
                                    })
                                  }
                                >
                                  定位订单并核对付款
                                </Button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </section>
                    <Readiness value={data.readiness} />
                    <div className="admin-overview-grid mt">
                      <section className="paper">
                        <div className="paper-title">
                          <div>
                            <h3>最近订单</h3>
                            <p>从付款，到报告交付。</p>
                          </div>
                          <button
                            className="text-link"
                            onClick={() => setTab("orders")}
                          >
                            查看全部
                            <ArrowRight size={14} />
                          </button>
                        </div>
                        {data.orders.length ? (
                          <div className="recent-orders">
                            {data.orders.slice(0, 5).map((o) => (
                              <button
                                key={o.id}
                                onClick={() => setDetailOrder(o)}
                              >
                                <span className="recent-icon">
                                  <FileText size={19} />
                                </span>
                                <span>
                                  <strong>{o.programmeName}</strong>
                                  <small>
                                    {o.school} ·{" "}
                                    {o.productType === "summary"
                                      ? "项目面经汇总"
                                      : "定制面试准备"}{" "}
                                    · {fmt(o.createdAt)}
                                  </small>
                                </span>
                                <Status value={o.status} />
                                <ChevronIcon />
                              </button>
                            ))}
                          </div>
                        ) : (
                          <Empty
                            title="等待第一份准备订单"
                            description="从学生端使用虚构材料和测试支付，验证完整交付流程。"
                            action={
                              <a href="/studio" className="btn btn-secondary">
                                打开学生端
                                <ArrowUpRight size={14} />
                              </a>
                            }
                          />
                        )}
                      </section>
                      <div>
                        <section className="paper library-overview">
                          <span className="eyebrow">SHARED KNOWLEDGE</span>
                          <h3>
                            面经整理一次，
                            <br />
                            成为持续复用的资料。
                          </h3>
                          <div className="library-metrics">
                            <span>
                              <b>{data.programmes.length}</b>个专业
                            </span>
                            <span>
                              <b>{data.stats.sources}</b>条来源
                            </span>
                          </div>
                          <p>已有项目直接读库，不因新订单重复采集。</p>
                          {data.cacheMetrics && (
                            <p className="small-copy">
                              实际使用 {data.cacheMetrics.uses} 次 ·
                              已有版本复用 {data.cacheMetrics.hits} 次 ·
                              采集记录 {data.cacheMetrics.firstCollections} 次 ·
                              采集请求 {data.cacheMetrics.requests} 次
                            </p>
                          )}
                          <button
                            className="text-link"
                            onClick={() => setTab("library")}
                          >
                            管理面经资料
                            <ArrowRight size={14} />
                          </button>
                        </section>
                        <section className="paper mt">
                          <h3>模型与任务</h3>
                          <p className="small-copy">
                            {data.settings.model} · 累计{" "}
                            {data.stats.tokens.toLocaleString()} tokens
                          </p>
                          <div className="tag-row">
                            <Tag>{data.stats.collections} 次建库记录</Tag>
                            <Tag tone={needsAttention ? "orange" : "green"}>
                              {needsAttention} 项需关注
                            </Tag>
                          </div>
                          <button
                            className="text-link mt"
                            onClick={() => setTab("settings")}
                          >
                            检查服务配置
                            <ArrowRight size={14} />
                          </button>
                        </section>
                      </div>
                    </div>
                    <section className="paper mt">
                      <h3>最近后台操作</h3>
                      {data.audits.length ? (
                        <div className="audit-list">
                          {data.audits.slice(0, 7).map((a) => (
                            <div key={a.id}>
                              <span>{fmt(a.createdAt)}</span>
                              <strong>{a.action}</strong>
                              <span>{a.target}</span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="small-copy">执行管理操作后会留下记录。</p>
                      )}
                    </section>
                  </>
                )}
                {tab === "library" && (
                  <>
                    <SectionTitle
                      eyebrow="BUILD ONCE, PREPARE MANY TIMES"
                      title="学校与面经库"
                      description="维护专业名称、来源与题目。已有资料按版本复用，不自动复爬。"
                      action={
                        <Button onClick={() => setNewProgramme(true)}>
                          <Plus size={16} />
                          新增专业
                        </Button>
                      }
                    />
                    <div className="admin-programme-grid">
                      {data.programmes.map((p) => (
                        <article className="paper admin-programme" key={p.id}>
                          <div className="tag-row">
                            <Status value={p.status} />
                            <span className="muted">资料 V{p.version}</span>
                          </div>
                          <span className="programme-school">{p.school}</span>
                          <h3>{p.name}</h3>
                          <p>{p.summary}</p>
                          {data.cacheMetrics && (
                            <div className="small-copy">
                              {data.cacheMetrics.byProgrammeVersion
                                .filter((v) => v.programmeId === p.id)
                                .map((v) => (
                                  <p key={v.knowledgeVersion}>
                                    V{v.knowledgeVersion}：使用 {v.uses} · 复用{" "}
                                    {v.hits} · 首次采集使用{" "}
                                    {v.firstCollectionUses}
                                  </p>
                                ))}
                              {data.cacheMetrics.collections
                                .filter((c) => c.programmeId === p.id)
                                .map((c, i) => (
                                  <p key={i}>
                                    采集请求 {c.requests} 次 ·{" "}
                                    <Status value={c.status} />
                                    {c.knowledgeVersion !== null
                                      ? ` · V${c.knowledgeVersion}`
                                      : ""}
                                  </p>
                                ))}
                            </div>
                          )}
                          <div className="programme-data">
                            <span>
                              <b>{p.sourceCount}</b>来源
                            </span>
                            <span>
                              <b>{p.questionCount}</b>题目
                            </span>
                          </div>
                          <Button
                            variant="secondary"
                            onClick={() => openProgramme(p.id)}
                          >
                            管理来源与题目
                            <ArrowRight size={15} />
                          </Button>
                        </article>
                      ))}
                    </div>
                  </>
                )}
                {tab === "orders" && (
                  <>
                    <SectionTitle
                      eyebrow="EVERY PREPARATION MATTERS"
                      title="订单与报告"
                      description="查看支付、材料、生成和售后记录。报告默认自动交付。"
                    />
                    <SearchBar
                      value={search}
                      onChange={setSearch}
                      placeholder="搜索订单号、学校、专业或用户ID"
                    />
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>订单 / 创建时间</th>
                            <th>目标项目</th>
                            <th>用户</th>
                            <th>金额</th>
                            <th>支付</th>
                            <th>报告进度</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {filteredOrders.map((o) => (
                            <tr key={o.id}>
                              <td>
                                <strong>{o.id.slice(-8).toUpperCase()}</strong>
                                <small>{fmt(o.createdAt)}</small>
                              </td>
                              <td>
                                <strong>{o.programmeName}</strong>
                                <small>
                                  {o.school} ·{" "}
                                  {o.productType === "summary"
                                    ? "项目面经汇总"
                                    : "定制面试准备"}
                                </small>
                              </td>
                              <td className="mono">{o.userId.slice(0, 15)}</td>
                              <td>
                                ¥{o.amount.toFixed(2)}
                                <small>
                                  {o.paymentStatus.startsWith("test_")
                                    ? "测试订单"
                                    : ""}
                                </small>
                              </td>
                              <td>
                                <Status value={o.paymentStatus} />
                              </td>
                              <td>
                                <Status value={o.status} />
                              </td>
                              <td>
                                <button
                                  className="text-link"
                                  onClick={() => setDetailOrder(o)}
                                >
                                  详情
                                  <ArrowUpRight size={14} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {filteredOrders.length === 0 && (
                        <Empty
                          title="还没有匹配的订单"
                          description="调整搜索条件，或从学生端创建测试订单。"
                        />
                      )}
                    </div>
                  </>
                )}
                {tab === "jobs" && (
                  <>
                    <SectionTitle
                      eyebrow="KEEP THINGS MOVING"
                      title="生成任务"
                      description="查看真实阶段、错误和成本，从失败的步骤继续处理。"
                    />
                    <div className="table-wrap">
                      <table>
                        <thead>
                          <tr>
                            <th>任务 / 订单</th>
                            <th>当前步骤</th>
                            <th>状态</th>
                            <th>尝试次数</th>
                            <th>Token 用量</th>
                            <th>更新时间</th>
                            <th />
                          </tr>
                        </thead>
                        <tbody>
                          {data.jobs.map((j) => (
                            <tr key={j.id}>
                              <td>
                                <strong className="mono">
                                  {j.id.slice(-8)}
                                </strong>
                                <small>{j.orderId.slice(-8)}</small>
                              </td>
                              <td>{stageText[j.stage] || j.stage}</td>
                              <td>
                                <Status value={j.status} />
                              </td>
                              <td>{j.attempts}</td>
                              <td>{j.tokens?.toLocaleString() || "—"}</td>
                              <td>{fmt(j.updatedAt)}</td>
                              <td>
                                <button
                                  className="text-link"
                                  onClick={() => setDetailJob(j)}
                                >
                                  查看
                                  <ArrowUpRight size={14} />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {!data.jobs.length && (
                        <Empty
                          title="任务会在付款后开始"
                          description="测试付款到账后，会自动创建并执行报告任务。"
                        />
                      )}
                    </div>
                  </>
                )}
                {tab === "support" && (
                  <>
                    <SectionTitle
                      eyebrow="LISTEN, THEN MAKE IT BETTER"
                      title="反馈与退款"
                      description="集中处理学生的问题，保留沟通和实际退款结果。"
                    />
                    <div className="support-grid">
                      <section>
                        <h3 className="subheading">
                          学生反馈 <Tag>{data.feedbacks.length}</Tag>
                        </h3>
                        {data.feedbacks.length ? (
                          data.feedbacks.map((f) => (
                            <article className="paper support-card" key={f.id}>
                              <div className="tag-row">
                                <Status value={f.status} />
                                <Tag>
                                  {f.type === "programme_request"
                                    ? "项目需求"
                                    : "报告纠错"}
                                </Tag>
                                <small>{fmt(f.createdAt)}</small>
                              </div>
                              <p>{f.message}</p>
                              <small className="mono">
                                {f.orderId
                                  ? "订单 " + f.orderId.slice(-8)
                                  : "项目需求登记"}
                              </small>
                              {f.reply && <blockquote>{f.reply}</blockquote>}
                              <Button
                                variant="secondary"
                                onClick={() => {
                                  setReplyTo(f.id);
                                  setReply(f.reply || "");
                                }}
                              >
                                <MessageSquare size={15} />
                                回复 / 更新处理结果
                              </Button>
                            </article>
                          ))
                        ) : (
                          <Empty
                            title="暂时没有反馈"
                            description="学生从订单提交的问题会出现在这里。"
                          />
                        )}
                      </section>
                      <section>
                        <h3 className="subheading">
                          退款申请 <Tag>{data.refunds.length}</Tag>
                        </h3>
                        {data.refunds.length ? (
                          data.refunds.map((r) => (
                            <article className="paper support-card" key={r.id}>
                              <div className="tag-row">
                                <Status value={r.status} />
                                <span>¥{r.amount.toFixed(2)}</span>
                              </div>
                              <p>{r.reason}</p>
                              <small className="mono">
                                订单 {r.orderId.slice(-8)} · {fmt(r.createdAt)}
                              </small>
                              {r.note && <blockquote>{r.note}</blockquote>}
                              {[
                                "requested",
                                "pending",
                                "processing",
                                "failed",
                              ].includes(r.status) && (
                                <div className="flex-actions">
                                  <Button
                                    onClick={() => {
                                      setRefundTo({
                                        id: r.id,
                                        action: "approve",
                                      });
                                      setReply("");
                                    }}
                                  >
                                    同意并处理
                                  </Button>
                                  <Button
                                    variant="secondary"
                                    onClick={() => {
                                      setRefundTo({
                                        id: r.id,
                                        action: "reject",
                                      });
                                      setReply("");
                                    }}
                                  >
                                    说明并驳回
                                  </Button>
                                </div>
                              )}
                            </article>
                          ))
                        ) : (
                          <Empty
                            title="暂时没有退款申请"
                            description="学生可以从订单联系运营者并说明退款原因。"
                          />
                        )}
                      </section>
                    </div>
                  </>
                )}
                {tab === "settings" && (
                  <>
                    <SectionTitle
                      eyebrow="SET UP, THEN LET IT FLOW"
                      title="服务设置"
                      description="配置模型与服务信息。密钥仅加密保存在服务端，不会返回浏览器。"
                    />
                    <Readiness value={data.readiness} />
                    <div className="settings-grid mt">
                      <section className="paper">
                        <div className="paper-title">
                          <div>
                            <h3>DeepSeek 模型连接</h3>
                            <p>个人报告通过真实模型生成。</p>
                          </div>
                          <Tag
                            tone={
                              data.settings.providerConfigured
                                ? "green"
                                : "orange"
                            }
                          >
                            {data.settings.providerConfigured
                              ? "已配置"
                              : "待配置"}
                          </Tag>
                        </div>
                        <label className="field">
                          模型名称
                          <input
                            value={settings.model}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                model: e.target.value,
                              })
                            }
                          />
                          <small>可通过连接检查确认当前账户支持的模型。</small>
                        </label>
                        <label className="field">
                          API 密钥
                          <input
                            type="password"
                            value={settings.apiKey}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                apiKey: e.target.value,
                              })
                            }
                            autoComplete="new-password"
                            placeholder={
                              data.settings.providerConfigured
                                ? "已保存；留空保留原密钥"
                                : "在这里输入 DeepSeek API Key"
                            }
                          />
                        </label>
                        <div className="flex-actions">
                          <Button
                            disabled={busy}
                            onClick={() =>
                              act(async () => {
                                await api<{ settings: AdminData["settings"] }>(
                                  "/admin/settings",
                                  {
                                    method: "PATCH",
                                    body: JSON.stringify({
                                      model: settings.model,
                                      ...(settings.apiKey
                                        ? { apiKey: settings.apiKey }
                                        : {}),
                                    }),
                                  },
                                );
                                setSettings({ ...settings, apiKey: "" });
                                await reload();
                                setSuccess("DeepSeek 配置已保存");
                              })
                            }
                          >
                            保存模型配置
                          </Button>
                          <Button
                            variant="secondary"
                            disabled={busy || !data.settings.providerConfigured}
                            onClick={() =>
                              act(async () => {
                                const r = await post<{
                                  ok: boolean;
                                  message: string;
                                  model: string;
                                }>("/admin/settings/test");
                                if (!r.ok) throw new Error(r.message);
                                setSuccess(r.message || "模型连接成功");
                              })
                            }
                          >
                            <RefreshCw size={15} />
                            检查连接
                          </Button>
                        </div>
                        <p className="small-copy mt">
                          服务地址固定为
                          api.deepseek.com。未配置时，真实材料的生成需要运营者完成配置；虚构样例仍可测试流程。
                        </p>
                      </section>
                      <section className="paper">
                        <h3>价格与服务说明</h3>
                        <label className="field">
                          定制准备单项目售价（元）
                          <input
                            type="number"
                            min="1"
                            max="9999"
                            step="0.01"
                            value={settings.price}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                price:
                                  Math.round(Number(e.target.value) * 100) /
                                  100,
                              })
                            }
                          />
                        </label>
                        <label className="field">
                          面经汇总单项目售价（元）
                          <input
                            type="number"
                            min="1"
                            max="9999"
                            step="0.01"
                            value={settings.summaryPrice}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                summaryPrice:
                                  Math.round(Number(e.target.value) * 100) /
                                  100,
                              })
                            }
                          />
                        </label>
                        <label className="field">
                          联系方式
                          <input
                            value={settings.contact}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                contact: e.target.value,
                              })
                            }
                            placeholder="例如：客服邮箱或微信号"
                          />
                        </label>
                        <label className="field">
                          服务说明
                          <textarea
                            value={settings.serviceDescription}
                            onChange={(e) =>
                              setSettings({
                                ...settings,
                                serviceDescription: e.target.value,
                              })
                            }
                          />
                        </label>
                        <Button
                          disabled={busy}
                          onClick={() =>
                            act(async () => {
                              await api("/admin/settings", {
                                method: "PATCH",
                                body: JSON.stringify({
                                  price: settings.price,
                                  summaryPrice: settings.summaryPrice,
                                  contact: settings.contact,
                                  serviceDescription:
                                    settings.serviceDescription,
                                }),
                              });
                              await reload();
                              setSuccess("服务设置已保存，新订单使用新价格");
                            })
                          }
                        >
                          保存服务设置
                        </Button>
                      </section>
                      <section className="paper">
                        <h3>支付环境</h3>
                        <Notice>
                          {data.settings.paymentMethods?.includes("alipay")
                            ? "支付宝收款已配置，商户产品审批及上线条件需另外核实。"
                            : "支付宝收款未配置。"}{" "}
                          {data.settings.paymentMethods?.includes("test")
                            ? "另提供明确标注的不扣款测试生成。"
                            : "测试生成关闭。"}
                        </Notice>
                        <p className="small-copy">
                          真实支付渠道需要经营主体与支付商户配置。未接通时不展示虚假的收款成功。测试订单退款仅更新测试记录。
                        </p>
                      </section>
                      <section className="paper">
                        <h3>资料与版本</h3>
                        <p className="small-copy">
                          学生原始材料与面经共享库分别管理。删除学生资料不影响公共面经库，编辑面经库不覆盖已经交付的报告版本。
                        </p>
                        <div className="tag-row">
                          <Tag>付款后读取</Tag>
                          <Tag>同专业复用</Tag>
                          <Tag>自动交付</Tag>
                        </div>
                      </section>
                    </div>
                  </>
                )}
              </>
            )}
          </main>
        </div>
      )}
      {loginOpen && bootstrap && bootstrap.settings.authMode !== "site" && (
        <EmailLogin
          settings={bootstrap.settings}
          onClose={() => setLoginOpen(false)}
          onSuccess={async () => {
            const b = await api<Bootstrap>("/bootstrap");
            setBootstrap(b);
            setLoginOpen(false);
            if (b.user?.isAdmin) {
              const r = await reload();
              setSettings({
                ...r.settings,
                summaryPrice: r.settings.summaryPrice ?? 19.9,
                apiKey: "",
              });
            }
          }}
        />
      )}
      {programme && (
        <Modal
          error={error}
          title="管理专业资料"
          onClose={() => setProgramme(null)}
          wide
        >
          <div className="programme-editor">
            <div className="programme-editor-head">
              <div>
                <span className="eyebrow">
                  {programme.school} / KNOWLEDGE V{programme.version}
                </span>
                <h2>{programme.name}</h2>
              </div>
              <Status value={programme.status} />
            </div>
            {programme.status === "needs_review" &&
              knowledgePreparationIssues(
                programme,
                Boolean(data?.settings.providerConfigured),
              ).map((issue) => (
                <Notice key={issue.code} error>
                  {issue.message}
                </Notice>
              ))}
            <label className="field">
              专业摘要
              <textarea
                value={programme.summary}
                onChange={(e) =>
                  setProgramme({ ...programme, summary: e.target.value })
                }
              />
            </label>
            <div className="flex-actions">
              <Button
                disabled={busy}
                onClick={() => saveProgramme({ summary: programme.summary })}
              >
                保存摘要
              </Button>
              <Button
                variant="secondary"
                disabled={busy || isProgrammeUnavailable(programme)}
                onClick={() =>
                  programme.status === "paused"
                    ? act(async () => {
                        const r = await post<{ programme: Programme }>(
                          `/admin/programmes/${programme.id}/resume`,
                        );
                        setProgramme(r.programme);
                        await reload();
                        setSuccess("项目已恢复接单，保留原采集记录与资料版本");
                      })
                    : saveProgramme({ status: "paused" })
                }
              >
                {isProgrammeUnavailable(programme)
                  ? "已自动下架"
                  : programme.status === "paused"
                    ? "恢复项目"
                    : "暂停新订单"}
              </Button>
              {["pending", "new"].includes(programme.status) && (
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => saveProgramme({ status: "accepted" })}
                >
                  <Check size={15} />
                  确认接单，付款后建库
                </Button>
              )}
              {programme.status === "needs_review" && (
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() => saveProgramme({ status: "ready" })}
                >
                  <Check size={15} />
                  资料就绪，开放项目
                </Button>
              )}
              {![
                "ready",
                "active",
                "paused",
                "collecting",
                "needs_review",
                "insufficient",
                "accepted",
                "unavailable",
              ].includes(programme.status) && (
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() =>
                    act(async () => {
                      const r = await post<{ programme: Programme }>(
                        `/admin/programmes/${programme.id}/collect`,
                      );
                      setProgramme(r.programme);
                      await reload();
                    })
                  }
                >
                  <Play size={15} />
                  首次采集建库
                </Button>
              )}
            </div>
            <p className="small-copy">
              已入库项目直接复用。资料变更保存新版本；已有报告继续引用原版本。
            </p>
            <CollectionArchivePanel key={programme.id} programmeId={programme.id} version={programme.version} />
            {isProgrammeUnavailable(programme) && (
              <Notice error>
                {programmeUnavailableMessage()} 有效面试题：
                {programme.unavailability?.interviewQuestionCount ?? 0}
                道；开放要求：至少21道。{" "}
                已付款未交付订单已发起全额退款，实际到账以支付渠道确认为准。补齐并核验至少21道有效面试题后才能重新开放。
              </Notice>
            )}
            {!!programme.sources?.length && (
              <div className="paper mt">
                <h3>文档交付格式</h3>
                <p className="small-copy">
                  目录 → 一页面试流程 →
                  按实际题型分类。总结包含全部历史题；准备版逐题提供双语回答。来源、ID与核验记录仅在后台保存。
                </p>
                <div className="flex-actions">
                  {knowledgePreparationIssues(programme, true).some(
                    (i) => i.code === "KNOWLEDGE_READ_INCOMPLETE",
                  ) && (
                    <Button
                      variant="secondary"
                      disabled={busy}
                      onClick={() =>
                        act(async () => {
                          const r = await post<{
                            programme: Programme;
                            pending: boolean;
                          }>(`/admin/programmes/${programme.id}/resume-images`);
                          setProgramme(r.programme);
                          await reload();
                          setSuccess(
                            r.pending
                              ? "已保存图片读取进度，原订单将自动继续补读"
                              : "图片补读完成，已恢复等待中的原订单，未重复采集帖子",
                          );
                        })
                      }
                    >
                      补读未完成图片（复用缓存）
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() =>
                      act(async () => {
                        const r = await post<{ programme: Programme }>(
                          `/admin/programmes/${programme.id}/curate`,
                        );
                        setProgramme(r.programme);
                        await reload();
                        setSuccess(
                          "已用现有帖子重新整理并保存新版本，未重新采集",
                        );
                      })
                    }
                  >
                    用现有资料整理题型与流程
                  </Button>
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() =>
                      saveProgramme({
                        formatVersion: 4,
                        writtenExam: {
                          status: "absent",
                          questions: [],
                          evidence: [],
                          confirmation: {
                            note: "管理员明确确认本项目无笔试",
                            scope: programme.school + " " + programme.name,
                            confirmedAt: new Date().toISOString(),
                          },
                        },
                      })
                    }
                  >
                    我已核实本项目无笔试
                  </Button>
                </div>
                <details>
                  <summary>核对面试流程与笔试记录</summary>
                  <label className="field">
                    面试流程 JSON
                    <textarea
                      key={programme.id + programme.version + "flow"}
                      defaultValue={JSON.stringify(
                        programme.interviewFlow ?? {},
                        null,
                        2,
                      )}
                      rows={12}
                      onBlur={(e) => {
                        try {
                          setProgramme({
                            ...programme,
                            interviewFlow: JSON.parse(e.target.value),
                          });
                        } catch {
                          setError("流程JSON格式无效");
                        }
                      }}
                    />
                  </label>
                  <label className="field">
                    笔试记录 JSON
                    <textarea
                      key={programme.id + programme.version + "exam"}
                      defaultValue={JSON.stringify(
                        programme.writtenExam ?? {},
                        null,
                        2,
                      )}
                      rows={8}
                      onBlur={(e) => {
                        try {
                          setProgramme({
                            ...programme,
                            writtenExam: JSON.parse(e.target.value),
                          });
                        } catch {
                          setError("笔试JSON格式无效");
                        }
                      }}
                    />
                  </label>
                  <Button
                    disabled={busy}
                    onClick={() =>
                      saveProgramme({
                        formatVersion: 4,
                        interviewFlow: programme.interviewFlow,
                        writtenExam: programme.writtenExam,
                      })
                    }
                  >
                    保存核验后的流程与笔试记录
                  </Button>
                </details>
              </div>
            )}
            <SectionTitle
              title={`整理题目 · ${programme.questions?.length || 0}`}
              action={
                <Button
                  variant="secondary"
                  onClick={() => {
                    setQuestionUrls([]);
                    setEditingQuestion({
                      id: "q-" + crypto.randomUUID().slice(0, 8),
                      zh: "",
                      en: "",
                      theme: "项目准备",
                      sourceIds: [],
                      intent: "",
                    });
                  }}
                >
                  <Plus size={15} />
                  添加题目
                </Button>
              }
            />
            <div className="library-question-list">
              {programme.questions?.map((q, i) => (
                <div key={q.id}>
                  <span className="q-number">{i + 1}</span>
                  <div>
                    <h4>{q.zh}</h4>
                    <p>{q.en}</p>
                    <div className="tag-row">
                      <Tag>{q.theme}</Tag>
                    </div>
                    <PostLinks
                      sources={referencedSources(
                        programme.sources ?? [],
                        q.sourceIds,
                      )}
                    />
                  </div>
                  <button
                    className="icon-btn"
                    aria-label={"编辑" + q.zh}
                    onClick={() => {
                      setEditingQuestion({ ...q });
                      setQuestionUrls(
                        q.sourceIds.map(
                          (id) =>
                            programme.sources?.find((s) => s.id === id)?.url ??
                            "",
                        ),
                      );
                      setMergeId("");
                    }}
                  >
                    <PencilLine size={16} />
                  </button>
                </div>
              ))}
            </div>
            <SectionTitle
              title={`来源记录 · ${programme.sources?.length || 0}`}
              action={
                <Button
                  variant="secondary"
                  onClick={() =>
                    setEditingSource({
                      id: "S-" + crypto.randomUUID().slice(0, 7),
                      title: "",
                      url: "",
                      excerpt: "",
                      type: "历史记录",
                    })
                  }
                >
                  <Plus size={15} />
                  添加来源
                </Button>
              }
            />
            <div className="admin-sources">
              {programme.sources?.map((src) => (
                <button
                  key={src.id}
                  onClick={() => setEditingSource({ ...src })}
                >
                  <Tag>{src.id}</Tag>
                  <div>
                    <strong>{src.title}</strong>
                    <small>{src.url}</small>
                    <small>
                      {src.type} · {src.excerpt}
                    </small>
                  </div>
                  <PencilLine size={15} />
                </button>
              ))}
            </div>
          </div>
        </Modal>
      )}
      {editingQuestion && programme && (
        <Modal
          error={error}
          title="编辑整理题目"
          onClose={() => setEditingQuestion(null)}
        >
          <label className="field">
            中文问题
            <input
              value={editingQuestion.zh}
              onChange={(e) =>
                setEditingQuestion({ ...editingQuestion, zh: e.target.value })
              }
            />
          </label>
          <label className="field">
            英文问法
            <input
              value={editingQuestion.en}
              onChange={(e) =>
                setEditingQuestion({ ...editingQuestion, en: e.target.value })
              }
            />
          </label>
          <label className="field">
            主题
            <input
              value={editingQuestion.theme}
              onChange={(e) =>
                setEditingQuestion({
                  ...editingQuestion,
                  theme: e.target.value,
                })
              }
            />
          </label>
          <label className="field">
            考察意图
            <textarea
              value={editingQuestion.intent}
              onChange={(e) =>
                setEditingQuestion({
                  ...editingQuestion,
                  intent: e.target.value,
                })
              }
            />
          </label>
          <div className="question-post-editor">
            <h4>相关小红书帖子链接</h4>
            <p className="small-copy">
              每条帖子单独填写并保存；已有帖子的标题和摘要会自动沿用。新增帖子的摘要可在来源记录中补充。
            </p>
            {questionUrls.map((url, index) => (
              <div className="post-url-row" key={index}>
                <label className="field">
                  帖子 {index + 1}
                  <input
                    type="url"
                    value={url}
                    placeholder="https://www.xiaohongshu.com/explore/…"
                    onChange={(e) =>
                      setQuestionUrls((urls) =>
                        urls.map((v, i) => (i === index ? e.target.value : v)),
                      )
                    }
                  />
                </label>
                <Button
                  variant="ghost"
                  aria-label={`移除帖子 ${index + 1}`}
                  onClick={() =>
                    setQuestionUrls((urls) =>
                      urls.filter((_, i) => i !== index),
                    )
                  }
                >
                  <X size={16} />
                </Button>
              </div>
            ))}
            {!questionUrls.length && (
              <p className="small-copy">暂未关联帖子，点击下方添加。</p>
            )}
            <Button
              variant="secondary"
              onClick={() => setQuestionUrls((urls) => [...urls, ""])}
            >
              <Plus size={15} />
              添加帖子链接
            </Button>
          </div>
          <Button
            disabled={
              busy ||
              !editingQuestion.zh ||
              !editingQuestion.en ||
              questionUrls.some((url) => !url.trim())
            }
            onClick={() => {
              const items = [...(programme.questions || [])],
                i = items.findIndex((x) => x.id === editingQuestion.id);
              if (i >= 0) items[i] = editingQuestion;
              else items.push(editingQuestion);
              saveProgramme(
                {
                  questions: items,
                  questionLinks: {
                    questionId: editingQuestion.id,
                    urls: questionUrls,
                  },
                },
                () => setEditingQuestion(null),
              );
            }}
          >
            保存为新版本
          </Button>
          {programme.questions?.some((q) => q.id === editingQuestion.id) && (
            <div className="merge-box">
              <h4>合并重复题</h4>
              <p className="small-copy">
                将当前题的来源合并到目标题，并移除当前重复题。
              </p>
              <label className="field">
                保留的目标题目
                <select
                  value={mergeId}
                  onChange={(e) => setMergeId(e.target.value)}
                >
                  <option value="">选择目标题目</option>
                  {programme.questions
                    .filter((q) => q.id !== editingQuestion.id)
                    .map((q) => (
                      <option key={q.id} value={q.id}>
                        {q.zh}
                      </option>
                    ))}
                </select>
              </label>
              <Button
                variant="secondary"
                disabled={
                  !mergeId || busy || questionUrls.some((url) => !url.trim())
                }
                onClick={() => {
                  const items = (programme.questions || []).filter(
                    (q) => q.id !== editingQuestion.id,
                  );
                  const target = programme.questions!.find(
                    (q) => q.id === mergeId,
                  )!;
                  const targetUrls = target.sourceIds.map(
                    (id) =>
                      programme.sources?.find((s) => s.id === id)?.url ?? "",
                  );
                  saveProgramme(
                    {
                      questions: items,
                      questionLinks: {
                        questionId: mergeId,
                        urls: [...targetUrls, ...questionUrls],
                      },
                    },
                    () => setEditingQuestion(null),
                  );
                }}
              >
                确认合并
              </Button>
            </div>
          )}
        </Modal>
      )}
      {editingSource && programme && (
        <Modal
          error={error}
          title="编辑来源记录"
          onClose={() => setEditingSource(null)}
        >
          <Tag>{editingSource.id}</Tag>
          <label className="field">
            来源标题
            <input
              value={editingSource.title}
              onChange={(e) =>
                setEditingSource({ ...editingSource, title: e.target.value })
              }
            />
          </label>
          <label className="field">
            原帖链接
            <input
              value={editingSource.url}
              onChange={(e) =>
                setEditingSource({ ...editingSource, url: e.target.value })
              }
            />
          </label>
          <label className="field">
            来源类型
            <input
              value={editingSource.type}
              onChange={(e) =>
                setEditingSource({ ...editingSource, type: e.target.value })
              }
            />
          </label>
          <label className="field">
            必要证据摘要
            <textarea
              value={editingSource.excerpt}
              onChange={(e) =>
                setEditingSource({ ...editingSource, excerpt: e.target.value })
              }
            />
          </label>
          <Button
            disabled={
              busy ||
              !editingSource.title ||
              !editingSource.url ||
              !editingSource.excerpt
            }
            onClick={() => {
              const items = [...(programme.sources || [])],
                i = items.findIndex((x) => x.id === editingSource.id);
              if (i >= 0) items[i] = editingSource;
              else items.push(editingSource);
              saveProgramme({ sources: items });
              setEditingSource(null);
            }}
          >
            保存来源
          </Button>
        </Modal>
      )}
      {newProgramme && (
        <Modal
          error={error}
          title="新增学校与专业"
          onClose={() => setNewProgramme(false)}
        >
          {(["school", "name", "shortName", "aliases"] as const).map((k, i) => (
            <label className="field" key={k}>
              {["学校名称", "专业全称", "专业简称", "其他别名（逗号分隔）"][i]}
              <input
                value={newForm[k]}
                onChange={(e) =>
                  setNewForm({ ...newForm, [k]: e.target.value })
                }
              />
            </label>
          ))}
          <Notice>
            新项目可先导入资料，也可在评估后确认接单，让学生付款后启动首次建库。不按申请季重复建库。
          </Notice>
          <Button
            className="mt"
            disabled={
              busy || !newForm.school || !newForm.name || !newForm.shortName
            }
            onClick={() =>
              act(async () => {
                await post("/admin/programmes", {
                  ...newForm,
                  aliases: newForm.aliases
                    .split(/[,，]/)
                    .map((x) => x.trim())
                    .filter(Boolean),
                });
                setNewProgramme(false);
                setNewForm({
                  school: "",
                  name: "",
                  shortName: "",
                  aliases: "",
                });
                await reload();
                setSuccess("项目已创建，可开始首次建库");
              })
            }
          >
            创建项目
          </Button>
        </Modal>
      )}
      {detailOrder && (
        <Modal
          error={error}
          title={"订单 " + detailOrder.id.slice(-8).toUpperCase()}
          onClose={() => setDetailOrder(null)}
          wide
        >
          <div className="admin-order-detail">
            {success && <Notice>{success}</Notice>}
            <div className="detail-facts">
              <div>
                <small>目标项目</small>
                <strong>{detailOrder.programmeName}</strong>
                <span>{detailOrder.school}</span>
              </div>
              <div>
                <small>订单状态</small>
                <Status value={detailOrder.status} />
              </div>
              <div>
                <small>支付状态</small>
                <Status value={detailOrder.paymentStatus} />
                <span>
                  {detailOrder.paymentStatus.startsWith("test_")
                    ? "测试订单 · 无真实资金"
                    : detailOrder.paymentStatus === "unpaid"
                      ? "尚未付款"
                      : "真实付款记录"}
                </span>
              </div>
              <div>
                <small>金额</small>
                <strong>¥{detailOrder.amount.toFixed(2)}</strong>
              </div>
            </div>
            {!detailOrder.paymentStatus.startsWith("test_") && (
              <div className="paper mt">
                <h3>支付核对</h3>
                <p className="small-copy">
                  仅查询现有支付账目，不发起收款或退款。支付渠道未配置时，只读取本地状态。
                </p>
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={() =>
                    act(async () => {
                      const r = await post<{
                        configured: boolean;
                        attempted: boolean;
                        order: Order;
                        payment: import("@/lib/types").Payment | null;
                      }>(`/admin/orders/${detailOrder.id}/payment-reconcile`);
                      setDetailOrder(r.order);
                      await reload();
                      setSuccess(
                        (r.attempted
                          ? "已核对渠道结果。"
                          : "未查询支付渠道，仅读取本地状态。") +
                          (r.payment
                            ? `支付状态：${r.payment.status}。`
                            : "无支付宝付款账目。"),
                      );
                    })
                  }
                >
                  核对付款结果
                </Button>
              </div>
            )}
            <h3>个人材料</h3>
            {detailOrder.materials?.map((m) => (
              <div className="admin-material" key={m.id}>
                <FileText size={17} />
                <span>{m.name}</span>
                <Tag>{m.kind.toUpperCase()}</Tag>
                {["paid", "test_paid"].includes(detailOrder.paymentStatus) ? (
                  <a
                    href={`/api/admin/orders/${detailOrder.id}/materials/${m.id}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-link"
                  >
                    查看文件
                    <ArrowUpRight size={14} />
                  </a>
                ) : (
                  <small>付款前不可读取正文</small>
                )}
              </div>
            ))}
            {detailOrder.job && (
              <>
                <h3 className="mt">任务进度</h3>
                <Status value={detailOrder.job.status} />
                <p className="small-copy">
                  {stageText[detailOrder.job.stage] || detailOrder.job.stage} ·
                  已尝试 {detailOrder.job.attempts} 次
                </p>
                {detailOrder.job.error && (
                  <Notice error>{detailOrder.job.error}</Notice>
                )}
              </>
            )}
            {detailOrder.report ? (
              <>
                <h3 className="mt">
                  已交付报告 · V{detailOrder.report.version}
                </h3>
                <div className="flex-actions">
                  <a
                    href={`/api/orders/${detailOrder.id}/export.pdf`}
                    download
                    className="btn btn-secondary"
                  >
                    <Download size={15} />
                    下载 PDF
                  </a>
                  <Button
                    variant="secondary"
                    disabled={busy}
                    onClick={() =>
                      act(async () => {
                        const r = await post<{ order: Order }>(
                          `/admin/orders/${detailOrder.id}/regenerate`,
                        );
                        setDetailOrder(r.order);
                        await reload();
                        setSuccess("已发起自动修订，系统检查后交付新版本");
                      })
                    }
                  >
                    <RefreshCw size={15} />
                    纠错后重新生成
                  </Button>
                </div>
                <ReportView
                  report={detailOrder.report}
                  orderId={detailOrder.id}
                />
                <details className="paper mt">
                  <summary>内部核验记录</summary>
                  <p className="small-copy">
                    知识库版本 {detailOrder.report.knowledgeVersion}
                  </p>
                  {detailOrder.report.checks.map((check, index) => (
                    <p key={index}>
                      {check.passed ? "通过" : "需处理"} · {check.name}：
                      {check.detail}
                    </p>
                  ))}
                  {detailOrder.report.facts.map((fact) => (
                    <p key={fact.id}>
                      {fact.id} / {fact.materialId}：{fact.quote}
                    </p>
                  ))}
                </details>
              </>
            ) : (
              <p className="small-copy mt">尚未交付报告。</p>
            )}
          </div>
        </Modal>
      )}
      {detailJob && (
        <Modal
          error={error}
          title="生成任务详情"
          onClose={() => setDetailJob(null)}
        >
          <div className="tag-row">
            <Status value={detailJob.status} />
            <Tag>{stageText[detailJob.stage] || detailJob.stage}</Tag>
          </div>
          <p className="small-copy mono">
            任务 {detailJob.id}
            <br />
            订单 {detailJob.orderId}
          </p>
          {detailJob.error && <Notice error>{detailJob.error}</Notice>}
          <div className="job-events">
            {detailJob.events.map((e, i) => (
              <div key={i}>
                <span>{fmt(e.at)}</span>
                <p>{e.detail}</p>
              </div>
            ))}
          </div>
          <div className="flex-actions">
            <Button
              disabled={
                busy ||
                !["failed", "needs_input"].includes(detailJob.status) ||
                ["TOKEN_BUDGET", "ORDER_TOKEN_BUDGET"].includes(
                  detailJob.errorCode || "",
                )
              }
              onClick={() =>
                act(async () => {
                  await post(`/admin/jobs/${detailJob.id}/retry`);
                  setDetailJob(null);
                  await reload();
                  setSuccess("已从可恢复阶段重试任务");
                })
              }
            >
              <RefreshCw size={15} />
              重试任务
            </Button>
            <Button
              variant="danger"
              disabled={
                busy ||
                ["completed", "succeeded", "cancelled", "done"].includes(
                  detailJob.status,
                )
              }
              onClick={() =>
                act(async () => {
                  await post(`/admin/jobs/${detailJob.id}/cancel`);
                  setDetailJob(null);
                  await reload();
                  setSuccess("任务已取消");
                })
              }
            >
              <Ban size={15} />
              取消任务
            </Button>
          </div>
          <p className="small-copy mt">
            退款和取消状态会阻止后续自动发布，重试受次数与费用上限约束。
          </p>
        </Modal>
      )}
      {replyTo && (
        <Modal
          error={error}
          title="回复学生反馈"
          onClose={() => setReplyTo(null)}
        >
          <label className="field">
            处理说明
            <textarea
              value={reply}
              onChange={(e) => setReply(e.target.value)}
              placeholder="说明已修改的内容，或需要学生补充的信息…"
            />
          </label>
          <Button
            disabled={busy || !reply.trim()}
            onClick={() =>
              act(async () => {
                await api(`/admin/feedback/${replyTo}`, {
                  method: "PATCH",
                  body: JSON.stringify({ status: "resolved", reply }),
                });
                setReplyTo(null);
                await reload();
                setSuccess("回复已保存，学生可在订单中查看");
              })
            }
          >
            保存回复并标记已解决
          </Button>
        </Modal>
      )}
      {refundTo && (
        <Modal
          error={error}
          title={
            refundTo.action === "approve" ? "处理退款申请" : "说明退款处理结果"
          }
          onClose={() => setRefundTo(null)}
        >
          <Notice>
            测试订单不涉及真实资金退回；真实订单需以支付渠道结果为准。
          </Notice>
          <label className="field">
            处理说明
            <textarea
              value={reply}
              onChange={(e) => setReply(e.target.value)}
            />
          </label>
          <Button
            disabled={busy || !reply.trim()}
            onClick={() =>
              act(async () => {
                await post(`/admin/refunds/${refundTo.id}`, {
                  action: refundTo.action,
                  note: reply,
                });
                setRefundTo(null);
                await reload();
                setSuccess("退款处理结果已更新");
              })
            }
          >
            确认处理
          </Button>
        </Modal>
      )}
    </div>
  );
}
function Stat({
  icon,
  label,
  value,
  note,
}: {
  icon: ReactNode;
  label: string;
  value: number;
  note: string;
}) {
  return (
    <div className="stat-card">
      <div>
        <span>{label}</span>
        {icon}
      </div>
      <strong>{value.toLocaleString()}</strong>
      <small>{note}</small>
    </div>
  );
}
function SearchBar({
  value,
  onChange,
  placeholder,
}: {
  value: string;
  onChange: (s: string) => void;
  placeholder: string;
}) {
  return (
    <label className="search-bar">
      <Search size={18} />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
      />
    </label>
  );
}
function ChevronIcon() {
  return <ArrowUpRight size={15} className="muted" />;
}
