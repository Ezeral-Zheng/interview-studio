"use client";
import { useEffect, useState, useRef, type ReactNode } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCheck,
  ChevronRight,
  CircleHelp,
  FileText,
  FolderOpen,
  GraduationCap,
  LayoutDashboard,
  Leaf,
  LoaderCircle,
  LogOut,
  Mail,
  Plus,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
  Clock3,
  RefreshCw,
  MessageCircle,
  Trash2,
  CreditCard,
  ReceiptText,
  ChevronDown,
} from "lucide-react";
import type {
  Bootstrap,
  Programme,
  Order,
  Material,
  Report,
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
import { isKnowledgeWaiting, shouldPollOrder } from "@/lib/presentation";
type View = "home" | "workspace";
export function Studio({ initialView }: { initialView: View }) {
  const [data, setData] = useState<Bootstrap | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [order, setOrder] = useState<Order | null>(null),
    [page, setPage] = useState<"list" | "new" | "order">("list"),
    [selected, setSelected] = useState(""),
    [sample, setSample] = useState<Report | null>(null),
    [modal, setModal] = useState<
      "feedback" | "refund" | "delete" | "help" | null
    >(null),
    [formText, setFormText] = useState(""),
    [message, setMessage] = useState(""),
    [optionalOpen, setOptionalOpen] = useState(false),
    [programmeSearch, setProgrammeSearch] = useState(""),
    [processingRequest, setProcessingRequest] = useState(false);
  const alive = useRef(true);
  const reload = async () => {
    const v = await api<Bootstrap>("/bootstrap");
    if (alive.current) setData(v);
    return v;
  };
  useEffect(() => {
    alive.current = true;
    reload()
      .then(async (v) => {
        const params = new URLSearchParams(window.location.search),
          id = params.get("order");
        if (id) {
          const result = await api<{ order: Order }>("/orders/" + id);
          setOrder(result.order);
          setPage("order");
        } else if (params.get("programme")) {
          setSelected(params.get("programme") || "");
          setPage("new");
        }
      })
      .catch((e) => setError(e.message));
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (!order || !shouldPollOrder(order, processingRequest)) return;
    let cancelled = false;
    const timer = setInterval(async () => {
      try {
        const result = await api<{ order: Order }>("/orders/" + order.id);
        if (!cancelled) {
          setOrder(result.order);
          if (
            [
              "delivered",
              "failed",
              "needs_input",
              "cancelled",
              "refunded",
            ].includes(result.order.status) &&
            !isKnowledgeWaiting(result.order)
          )
            reload().catch(() => {});
        }
      } catch (e) {
        if (!cancelled) setError((e as Error).message);
      }
    }, 1800);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [order?.id, order?.status, order?.job?.errorCode, processingRequest]);
  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const showSample = (id?: string) =>
    act(async () => {
      const result = await api<{ report: Report }>(
        "/sample?programmeId=" +
          encodeURIComponent(id || data?.programmes[0]?.id || ""),
      );
      setSample(result.report);
    });
  const openOrder = (o: Order) =>
    act(async () => {
      const result = await api<{ order: Order }>("/orders/" + o.id);
      setOrder(result.order);
      setPage("order");
      history.replaceState(null, "", "/studio?order=" + o.id);
    });
  const start = (id?: string) => {
    if (!data?.user) {
      location.href =
        "/signin-with-chatgpt?return_to=" +
        encodeURIComponent("/studio" + (id ? "?programme=" + id : ""));
      return;
    }
    setSelected(id || data.programmes[0]?.id || "");
    setPage("new");
    setOrder(null);
    setError("");
    history.replaceState(null, "", "/studio" + (id ? "?programme=" + id : ""));
  };
  const create = () =>
    act(async () => {
      if (!selected) throw new Error("请先选择学校和具体专业");
      const r = await post<{ order: Order }>("/orders", {
        programmeId: selected,
      });
      setOrder(r.order);
      setPage("order");
      history.replaceState(null, "", "/studio?order=" + r.order.id);
      await reload();
    });
  const update = async (result: Promise<{ order: Order }>) => {
    const r = await result;
    setOrder(r.order);
    await reload();
  };
  const runOrder = async (path: string, body: unknown = {}) => {
    setProcessingRequest(true);
    try {
      await update(post(path, body));
    } finally {
      setProcessingRequest(false);
    }
  };
  const goList = () => {
    setPage("list");
    setOrder(null);
    setError("");
    history.replaceState(null, "", "/studio");
    reload().catch((e) => setError(e.message));
  };
  const activeProgramme = data?.programmes.find((p) => p.id === selected);
  return (
    <div className={initialView === "home" ? "site-page" : "workspace-page"}>
      <header className="site-header">
        <Brand />
        <nav>
          <a href="/#how">如何准备</a>
          <button onClick={() => showSample()}>
            报告示例
            <ArrowUpRight size={13} />
          </button>
          {data?.user?.isAdmin && <a href="/admin">管理后台</a>}
        </nav>
        <div className="header-actions">
          {data?.user ? (
            <>
              <a className="user-chip" href="/studio">
                <span>{data.user.name?.slice(0, 1) || "同"}</span>
                {data.user.name || "我的准备室"}
              </a>
              <a
                className="signout"
                aria-label="退出登录"
                href="/signout-with-chatgpt?return_to=/"
                target="_top"
              >
                <LogOut size={16} />
              </a>
            </>
          ) : (
            <a
              className="btn btn-primary btn-small"
              href="/signin-with-chatgpt?return_to=/studio"
              target="_top"
            >
              登录准备室
              <ArrowRight size={14} />
            </a>
          )}
        </div>
      </header>
      {initialView === "home" ? (
        <>
          <main>
            <section className="hero">
              <div className="hero-copy">
                <div className="hero-kicker">
                  <i /> FOR YOUR NEXT CHAPTER
                </div>
                <h1>
                  让每一段经历，
                  <br />
                  都有一个<span>好回答。</span>
                  <svg viewBox="0 0 340 24" aria-hidden="true">
                    <path d="M5 17 Q150 0 334 10" />
                  </svg>
                </h1>
                <p>
                  从项目的历史面经，到你自己的 PS 和简历。
                  <br />
                  把零散的信息，整理成一份真正属于你的面试准备。
                </p>
                <div className="hero-actions">
                  <a href="/studio" className="btn btn-primary btn-large">
                    开始我的准备
                    <ArrowRight size={18} />
                  </a>
                  <Button
                    variant="secondary"
                    className="btn-large"
                    onClick={() => showSample()}
                  >
                    <BookOpen size={18} />
                    先看看报告
                  </Button>
                </div>
                <div className="hero-notes">
                  <span>
                    <ShieldCheck size={16} />
                    个人材料私密保存
                  </span>
                  <span>
                    <CheckCheck size={16} />
                    历史问题可追溯
                  </span>
                </div>
              </div>
              <div className="hero-art" aria-label="虚构学生报告示意">
                <span className="orbit orbit-one" />
                <span className="orbit orbit-two" />
                <div className="floating-note note-top">
                  <span className="note-icon">
                    <FileText size={19} />
                  </span>
                  <span>
                    你的 PS + CV<small>真实经历，是好回答的起点</small>
                  </span>
                  <Check size={15} />
                </div>
                <div className="preview-sheet">
                  <div className="preview-sheet-header">
                    <span>INTERVIEW PREPARATION</span>
                    <span>01 / 08</span>
                  </div>
                  <div className="sheet-badge">
                    <Leaf size={16} />
                    为你的下一步做好准备
                  </div>
                  <h2>
                    为什么选择
                    <br />
                    这个项目？
                  </h2>
                  <p className="sheet-en">Why this programme?</p>
                  <div className="sheet-rule" />
                  <span className="eyebrow">把回答落在你的经历上</span>
                  <div className="mini-steps">
                    <span>
                      <i>1</i>从一段真实经历开始
                    </span>
                    <span>
                      <i>2</i>说清希望补足的能力
                    </span>
                    <span>
                      <i>3</i>连接项目与下一步计划
                    </span>
                  </div>
                  <div className="sheet-bottom">
                    <span className="dot" /> 虚构学生 · 示例题卡
                    <ArrowUpRight size={16} />
                  </div>
                </div>
                <div className="floating-note note-bottom">
                  <span className="note-icon orange">
                    <Sparkles size={20} />
                  </span>
                  <span>
                    不止准备问题<small>也准备好问题之后的追问</small>
                  </span>
                </div>
                <span className="art-star">✳</span>
              </div>
            </section>
            <section className="proof-strip">
              <span>从「查过面经」到「准备好开口」</span>
              <div>
                <b>项目有依据</b>
                <small>整理历史面试记录</small>
              </div>
              <div>
                <b>回答有自己</b>
                <small>连接你的真实材料</small>
              </div>
              <div>
                <b>练习有顺序</b>
                <small>先练最值得准备的题</small>
              </div>
            </section>
            <section className="landing-section" id="programmes">
              <SectionTitle
                eyebrow="START WITH YOUR PROGRAMME"
                title="从你的目标项目开始"
                description="先了解资料范围，再开始个人准备。历史面经不代表本次必问。"
                action={
                  <a href="/studio" className="text-link">
                    进入准备室
                    <ArrowRight size={16} />
                  </a>
                }
              />
              {data ? (
                <div className="programme-grid">
                  {data.programmes.map((p) => (
                    <ProgrammeCard
                      key={p.id}
                      programme={p}
                      onStart={() => {
                        location.href = "/studio?programme=" + p.id;
                      }}
                      onPreview={() => showSample(p.id)}
                    />
                  ))}
                </div>
              ) : (
                <Busy />
              )}
            </section>
            <section className="landing-section how-section" id="how">
              <SectionTitle
                eyebrow="A CLEAR PATH TO PREPARE"
                title="把准备，变成三件具体的事。"
              />
              <div className="how-grid">
                <article>
                  <span className="how-num">01</span>
                  <FolderOpen size={27} />
                  <h3>带上你的真实经历</h3>
                  <p>
                    选择学校和专业，登录后提交脱敏的
                    PS、CV，补充你想重点讲述的项目或实习。
                  </p>
                </article>
                <article>
                  <span className="how-num">02</span>
                  <Sparkles size={27} />
                  <h3>得到自己的准备报告</h3>
                  <p>
                    付款后整理材料，结合已入库的项目面经，生成双语核心问答、追问和练习建议。
                  </p>
                </article>
                <article>
                  <span className="how-num">03</span>
                  <MessageCircle size={27} />
                  <h3>从理解，到说出口</h3>
                  <p>
                    先练重点题，再练经历细节。查看回答依据，用自己的语言讲清楚，也能随时反馈纠错。
                  </p>
                </article>
              </div>
            </section>
            <section className="landing-cta">
              <span className="eyebrow">YOUR STORY, WELL PREPARED.</span>
              <h2>
                准备下一场面试，
                <br />
                从讲清自己的故事开始。
              </h2>
              <a href="/studio" className="btn btn-primary btn-large">
                创建我的准备报告
                <ArrowRight size={18} />
              </a>
            </section>
          </main>
          <footer className="site-footer">
            <Brand />
            <p>面经帮助确定方向，真实经历支撑你的回答。</p>
            <a href="/admin">
              管理后台
              <ArrowUpRight size={14} />
            </a>
          </footer>
        </>
      ) : (
        <div className="workspace-layout">
          <aside className="workspace-sidebar">
            <span className="sidebar-label">我的准备空间</span>
            <button
              className={page === "list" ? "active" : ""}
              onClick={goList}
            >
              <LayoutDashboard size={18} />
              准备概览
            </button>
            <button
              className={page === "new" ? "active" : ""}
              onClick={() => start()}
            >
              <Plus size={18} />
              创建准备报告
            </button>
            <button onClick={() => showSample()}>
              <BookOpen size={18} />
              查看虚构样例
            </button>
            <div className="sidebar-bottom">
              <div className="sidebar-tip">
                <Leaf size={22} />
                <p>先讲清楚，再讲出彩。</p>
                <small>一次只练好一个回答。</small>
              </div>
              <button onClick={() => setModal("help")}>
                <CircleHelp size={17} />
                帮助与联系
              </button>
              {data?.user?.isAdmin && (
                <a href="/admin">
                  <GraduationCap size={17} />
                  进入管理后台
                  <ArrowUpRight size={13} />
                </a>
              )}
            </div>
          </aside>
          <main className="workspace-content">
            <div className="workspace-topline">
              <span>
                我的准备室 <ChevronRight size={13} />{" "}
                {page === "list"
                  ? "准备概览"
                  : page === "new"
                    ? "选择目标项目"
                    : order?.programmeName || "准备报告"}
              </span>
              <span className="live-dot">一步一步，准备充分</span>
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
            {message && <Notice>{message}</Notice>}
            {!data ? (
              <Busy text="正在打开你的准备室…" />
            ) : !data.user ? (
              <Empty
                title="为你留一间安静的准备室"
                description="登录后提交个人材料，创建并保存属于你的面试准备。"
                action={
                  <a
                    className="btn btn-primary"
                    href="/signin-with-chatgpt?return_to=/studio"
                    target="_top"
                  >
                    登录后开始
                    <ArrowRight size={16} />
                  </a>
                }
              />
            ) : page === "list" ? (
              <>
                <div className="welcome-row">
                  <div>
                    <span className="eyebrow">MAKE YOUR NEXT STEP COUNT</span>
                    <h1>
                      下一场面试，<span>从容准备。</span>
                    </h1>
                    <p>把你的经历，整理成考官听得懂、你也讲得清的回答。</p>
                  </div>
                  <Button onClick={() => start()}>
                    <Plus size={17} />
                    新建准备报告
                  </Button>
                </div>
                <div className="workspace-banner">
                  <div>
                    <Tag tone="green">你的准备路径</Tag>
                    <h3>好回答，从来都有依据。</h3>
                    <p>
                      历史面经确定方向，个人经历支撑内容，练习让表达更自然。
                    </p>
                  </div>
                  <div className="banner-path">
                    <span>
                      <GraduationCap />
                      选项目
                    </span>
                    <i />
                    <span>
                      <FileText />
                      交材料
                    </span>
                    <i />
                    <span>
                      <BookOpen />
                      练回答
                    </span>
                  </div>
                </div>
                <SectionTitle
                  title="我的准备报告"
                  description={
                    data.orders.length
                      ? `共 ${data.orders.length} 份准备记录，点击继续上次的进度。`
                      : "第一份准备报告，从一个明确的目标开始。"
                  }
                />
                {data.orders.length ? (
                  <div className="order-grid">
                    {data.orders.map((o) => (
                      <button
                        className="order-card"
                        key={o.id}
                        onClick={() => openOrder(o)}
                      >
                        <div className="order-card-top">
                          <span className="school-monogram">
                            {o.school.includes("理工")
                              ? "P"
                              : o.school.includes("科技")
                                ? "U"
                                : "S"}
                          </span>
                          <Status value={o.status} />
                        </div>
                        <span className="muted">{o.school}</span>
                        <h3>{o.programmeName}</h3>
                        <div className="order-card-foot">
                          <span>
                            {fmt(o.createdAt)}
                            {o.fictional ? " · 虚构样例" : ""}
                          </span>
                          <ArrowRight size={18} />
                        </div>
                      </button>
                    ))}
                    <button
                      className="order-card add-order"
                      onClick={() => start()}
                    >
                      <Plus size={25} />
                      <strong>准备另一个项目</strong>
                      <span>为不同项目建立不同的表达重点</span>
                    </button>
                  </div>
                ) : (
                  <Empty
                    title="你的第一份准备报告"
                    description="选择目标学校与专业，带上PS和CV，开始整理自己的故事。"
                    action={
                      <Button onClick={() => start()}>
                        创建准备报告
                        <ArrowRight size={16} />
                      </Button>
                    }
                  />
                )}
                <SectionTitle
                  title="已收录的项目"
                  description="同一个项目的历史面经统一整理入库，供准备时参考。"
                />
                <div className="programme-grid">
                  {data.programmes.map((p) => (
                    <ProgrammeCard
                      key={p.id}
                      programme={p}
                      onStart={() => start(p.id)}
                      onPreview={() => showSample(p.id)}
                      compact
                    />
                  ))}
                </div>
              </>
            ) : page === "new" ? (
              <>
                <SectionTitle
                  eyebrow="A NEW CHAPTER"
                  title="这一次，你想准备哪个项目？"
                  description="只需要学校和具体专业，不需要选择申请季。"
                />
                <div className="step-bar">
                  {["选择目标项目", "提交个人材料", "付款并生成"].map(
                    (x, i) => (
                      <div key={x} className={i === 0 ? "active" : ""}>
                        <span>{i + 1}</span>
                        {x}
                      </div>
                    ),
                  )}
                </div>
                <div className="new-order-grid">
                  <section className="paper">
                    <h3>学校与专业</h3>
                    <label className="field">
                      按名称或简称查找
                      <input
                        value={programmeSearch}
                        onChange={(e) => setProgrammeSearch(e.target.value)}
                        placeholder="例如：AFA、TLE、港理工、科技领导"
                      />
                    </label>
                    {programmeSearch.trim() && (
                      <div className="programme-search-results">
                        {data.programmes
                          .filter((p) =>
                            (
                              p.school +
                              " " +
                              p.name +
                              " " +
                              p.shortName +
                              " " +
                              p.aliases.join(" ")
                            )
                              .toLowerCase()
                              .includes(programmeSearch.toLowerCase()),
                          )
                          .map((p) => (
                            <button
                              key={p.id}
                              onClick={() => {
                                setSelected(p.id);
                                setProgrammeSearch("");
                              }}
                            >
                              <span>{p.school}</span>
                              <strong>{p.name}</strong>
                              <ArrowRight size={14} />
                            </button>
                          ))}
                        {!data.programmes.some((p) =>
                          (
                            p.school +
                            " " +
                            p.name +
                            " " +
                            p.shortName +
                            " " +
                            p.aliases.join(" ")
                          )
                            .toLowerCase()
                            .includes(programmeSearch.toLowerCase()),
                        ) && <p>暂未收录，可以通过下方入口登记项目。</p>}
                      </div>
                    )}
                    <label className="field">
                      学校名称
                      <select
                        value={activeProgramme?.school || ""}
                        onChange={(e) =>
                          setSelected(
                            data.programmes.find(
                              (p) => p.school === e.target.value,
                            )?.id || "",
                          )
                        }
                      >
                        <option value="" disabled>
                          选择目标学校
                        </option>
                        {Array.from(
                          new Set(data.programmes.map((p) => p.school)),
                        ).map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                    </label>
                    <label className="field">
                      具体专业
                      <select
                        value={selected}
                        onChange={(e) => setSelected(e.target.value)}
                      >
                        <option value="" disabled>
                          选择具体项目
                        </option>
                        {data.programmes
                          .filter(
                            (p) =>
                              !activeProgramme ||
                              p.school === activeProgramme.school,
                          )
                          .map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name}
                            </option>
                          ))}
                      </select>
                    </label>
                    {activeProgramme && (
                      <div className="coverage-box">
                        <div className="tag-row">
                          <Tag
                            tone={
                              activeProgramme.status === "accepted"
                                ? "orange"
                                : "green"
                            }
                          >
                            {activeProgramme.status === "accepted"
                              ? "已接单，付款后准备项目资料"
                              : "已收录历史资料"}
                          </Tag>
                          <span>
                            {activeProgramme.sourceCount} 条来源 ·{" "}
                            {activeProgramme.questionCount} 个题目
                          </span>
                        </div>
                        <p>{activeProgramme.summary}</p>
                        <small>
                          整理于 {activeProgramme.updatedAt.slice(0, 10)} ·
                          历史记录不代表本次必问
                        </small>
                      </div>
                    )}
                    <Button
                      onClick={create}
                      disabled={busy || !selected}
                      className="full-width"
                    >
                      {busy ? (
                        <LoaderCircle size={16} className="spin" />
                      ) : null}
                      下一步，提交材料
                      <ArrowRight size={16} />
                    </Button>
                    <button
                      className="text-link unlisted"
                      onClick={() => {
                        setFormText("");
                        setModal("help");
                      }}
                    >
                      没有找到目标项目？联系登记
                      <ArrowUpRight size={14} />
                    </button>
                  </section>
                  <aside className="paper soft-paper">
                    <Mail size={25} />
                    <h3>已经收到面试邀请？</h3>
                    <p>
                      下一步可以选填上传原邮件的脱敏副本，帮助整理本次面试的形式、语言和要求。
                    </p>
                    <div className="privacy-mini">
                      <ShieldCheck size={18} />
                      <p>
                        隐藏申请编号、联系方式和会议密码，保留学校、专业及准备要求。
                      </p>
                    </div>
                    <Button
                      className="mt"
                      variant="secondary"
                      disabled={busy || !selected}
                      onClick={() => create().then(() => setOptionalOpen(true))}
                    >
                      <Upload size={16} />
                      上传脱敏邀请（选填）
                    </Button>
                    <hr />
                    <h3>先看清楚，再开始。</h3>
                    <p>
                      用虚构学生制作的样例，展示报告结构、双语题卡和练习方式。
                    </p>
                    <Button
                      variant="secondary"
                      onClick={() => showSample(selected)}
                    >
                      <BookOpen size={16} />
                      查看虚构样例
                    </Button>
                  </aside>
                </div>
              </>
            ) : order ? (
              <>
                {order.status === "delivered" && order.report ? (
                  <>
                    <div className="order-meta-row">
                      <button className="text-link" onClick={goList}>
                        返回准备概览
                      </button>
                      <div className="flex-actions">
                        <Tag>{order.testMode ? "测试订单" : "准备订单"}</Tag>
                        <button
                          className="text-link"
                          onClick={() => {
                            setFormText("");
                            setModal("refund");
                          }}
                        >
                          联系 / 申请退款
                        </button>
                        <details className="version-menu">
                          <summary>
                            报告 V{order.report.version}
                            <ChevronDown size={13} />
                          </summary>
                          {(order.reports || [order.report]).map((r) => (
                            <button
                              key={r.id}
                              onClick={() =>
                                act(async () => {
                                  const result = await api<{ report: Report }>(
                                    `/orders/${order.id}/report?version=${r.version}`,
                                  );
                                  setOrder({ ...order, report: result.report });
                                })
                              }
                            >
                              查看 V{r.version}
                            </button>
                          ))}
                        </details>
                      </div>
                    </div>
                    <ReportView
                      report={order.report}
                      orderId={order.id}
                      onFeedback={() => {
                        setFormText("");
                        setModal("feedback");
                      }}
                    />
                    <div className="report-bottom-actions">
                      <Button
                        variant="secondary"
                        onClick={() =>
                          act(() => update(post(`/orders/${order.id}/revise`)))
                        }
                        disabled={busy}
                      >
                        <RefreshCw size={15} />
                        补充材料并修订
                      </Button>
                      <Button
                        variant="ghost"
                        onClick={() => setModal("delete")}
                      >
                        <Trash2 size={15} />
                        删除个人资料与报告
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="order-page-heading">
                      <div>
                        <span className="eyebrow">YOUR PREPARATION</span>
                        <h1>{order.programmeName}</h1>
                        <p>
                          {order.school} <span>·</span> 订单{" "}
                          {order.id.slice(-8).toUpperCase()}
                        </p>
                      </div>
                      <Status value={order.status} />
                    </div>
                    {(!isKnowledgeWaiting(order) &&
                      ["draft", "unpaid", "needs_input", "failed"].includes(
                        order.status,
                      )) ||
                    (order.status === "paid" &&
                      order.job?.status !== "running") ? (
                      <div className="materials-layout">
                        <div>
                          <section className="paper">
                            <div className="paper-title">
                              <div>
                                <h2>把你的真实经历带进来。</h2>
                                <p>PS 和 CV 是核心材料，其余素材按需补充。</p>
                              </div>
                              <ShieldCheck size={24} />
                            </div>
                            <div className="privacy-notice">
                              <ShieldCheck size={18} />
                              <p>
                                建议先脱敏：隐藏姓名、联系方式、证件号和无关第三方信息，保留背景、职责、方法与成果。付款后才读取和分析内容。
                              </p>
                            </div>
                            <div className="material-upload-grid">
                              {(["ps", "cv"] as const).map((kind) => (
                                <MaterialUpload
                                  key={kind}
                                  kind={kind}
                                  order={order}
                                  disabled={busy}
                                  onUpload={(form) =>
                                    act(() =>
                                      update(
                                        api(`/orders/${order.id}/materials`, {
                                          method: "POST",
                                          body: form,
                                        }),
                                      ),
                                    )
                                  }
                                  onText={(text, name) =>
                                    act(() =>
                                      update(
                                        post(`/orders/${order.id}/materials`, {
                                          kind,
                                          name,
                                          text,
                                        }),
                                      ),
                                    )
                                  }
                                  onDelete={(mid) =>
                                    act(() =>
                                      update(
                                        api(
                                          `/orders/${order.id}/materials/${mid}`,
                                          { method: "DELETE" },
                                        ),
                                      ),
                                    )
                                  }
                                />
                              ))}
                            </div>
                            <details
                              className="optional-materials"
                              open={
                                optionalOpen ||
                                order.materials.some((m) =>
                                  ["invitation", "extra"].includes(m.kind),
                                )
                              }
                            >
                              <summary>
                                面试邀请与额外经历 <Tag>选填</Tag>
                                <ChevronDown size={16} />
                              </summary>
                              <p className="small-copy">
                                邀请请隐藏会议密码、二维码和申请编号。项目、科研与实习补充材料可以帮助准备更具体的追问。
                              </p>
                              <div className="material-upload-grid">
                                {(["invitation", "extra"] as const).map(
                                  (kind) => (
                                    <MaterialUpload
                                      key={kind}
                                      kind={kind}
                                      order={order}
                                      disabled={busy}
                                      onUpload={(form) =>
                                        act(() =>
                                          update(
                                            api(
                                              `/orders/${order.id}/materials`,
                                              { method: "POST", body: form },
                                            ),
                                          ),
                                        )
                                      }
                                      onText={(text, name) =>
                                        act(() =>
                                          update(
                                            post(
                                              `/orders/${order.id}/materials`,
                                              { kind, name, text },
                                            ),
                                          ),
                                        )
                                      }
                                      onDelete={(mid) =>
                                        act(() =>
                                          update(
                                            api(
                                              `/orders/${order.id}/materials/${mid}`,
                                              { method: "DELETE" },
                                            ),
                                          ),
                                        )
                                      }
                                    />
                                  ),
                                )}
                              </div>
                            </details>
                          </section>
                          <div className="sample-fill">
                            <Sparkles size={18} />
                            <div>
                              <strong>想先跑一遍完整流程？</strong>
                              <p>
                                使用虚构学生的 PS 和 CV
                                体验测试支付与自动交付。不会产生真实付款。
                              </p>
                            </div>
                            <Button
                              variant="secondary"
                              disabled={
                                busy ||
                                ["paid", "test_paid"].includes(
                                  order.paymentStatus,
                                )
                              }
                              onClick={() =>
                                act(() =>
                                  update(
                                    post(
                                      `/orders/${order.id}/sample-materials`,
                                    ),
                                  ),
                                )
                              }
                            >
                              填入虚构资料
                              <ArrowRight size={15} />
                            </Button>
                          </div>
                          {order.job?.error && (
                            <Notice error>{order.job.error}</Notice>
                          )}
                        </div>
                        <aside className="checkout-card paper">
                          <span className="eyebrow">
                            YOUR PERSONAL PLAYBOOK
                          </span>
                          <h3>单项目面试准备包</h3>
                          <div className="price">
                            <small>¥</small>
                            {order.amount.toFixed(2)}
                            <span>/ 项目</span>
                          </div>
                          <ul className="check-list">
                            <li>
                              <Check size={16} />
                              历史面经与准备重点
                            </li>
                            <li>
                              <Check size={16} />
                              核心问题的双语回答
                            </li>
                            <li>
                              <Check size={16} />
                              个人经历与深入追问
                            </li>
                            <li>
                              <Check size={16} />
                              优先练习安排与来源
                            </li>
                            <li>
                              <Check size={16} />
                              网页版报告与打印导出
                            </li>
                          </ul>
                          <div className="checkout-divider" />
                          <p className="small-copy">
                            {data.settings.serviceDescription}
                          </p>
                          {["paid", "test_paid"].includes(
                            order.paymentStatus,
                          ) ? (
                            <>
                              <Tag tone="green">已付款，无需重复支付</Tag>
                              <Button
                                className="full-width"
                                disabled={busy}
                                onClick={() =>
                                  act(() =>
                                    runOrder(`/orders/${order.id}/process`),
                                  )
                                }
                              >
                                {busy ? (
                                  <LoaderCircle className="spin" size={15} />
                                ) : (
                                  <RefreshCw size={15} />
                                )}
                                继续处理
                              </Button>
                            </>
                          ) : (
                            <>
                              <div className="test-payment-note">
                                <CreditCard size={17} />
                                <span>
                                  当前为测试支付
                                  <br />
                                  <small>不会扣款，正式收款尚未开启</small>
                                </span>
                              </div>
                              <Button
                                className="full-width"
                                disabled={
                                  busy ||
                                  !["ps", "cv"].every((k) =>
                                    order.materials.some((m) => m.kind === k),
                                  ) ||
                                  !data.settings.testPayments
                                }
                                onClick={() =>
                                  act(() =>
                                    runOrder(`/orders/${order.id}/pay`, {
                                      provider: "test",
                                      idempotencyKey: "test-" + order.id,
                                    }),
                                  )
                                }
                              >
                                {busy ? (
                                  <LoaderCircle size={16} className="spin" />
                                ) : null}
                                确认测试支付并生成
                                <ArrowRight size={16} />
                              </Button>
                            </>
                          )}
                          <p className="checkout-hint">
                            材料仅用于当前准备服务。若有问题，可从订单联系运营者或申请退款。
                          </p>
                          <button
                            className="text-link"
                            onClick={() => {
                              setFormText("");
                              setModal(
                                ["paid", "test_paid"].includes(
                                  order.paymentStatus,
                                )
                                  ? "refund"
                                  : "help",
                              );
                            }}
                          >
                            联系与退款说明
                            <ArrowUpRight size={14} />
                          </button>
                        </aside>
                      </div>
                    ) : (
                      <Processing
                        order={order}
                        busy={busy}
                        onRefresh={() =>
                          act(async () => {
                            const r = await api<{ order: Order }>(
                              "/orders/" + order.id,
                            );
                            setOrder(r.order);
                          })
                        }
                        onContact={() => {
                          setFormText("");
                          setModal("refund");
                        }}
                      />
                    )}
                  </>
                )}
                {(order.feedbacks?.length || 0) > 0 && (
                  <section className="paper feedback-history">
                    <h3>反馈与处理记录</h3>
                    {order.feedbacks?.map((f) => (
                      <div key={f.id}>
                        <Status value={f.status} />
                        <p>{f.message}</p>
                        {f.reply && (
                          <blockquote>运营回复：{f.reply}</blockquote>
                        )}
                        <small>{fmt(f.createdAt)}</small>
                      </div>
                    ))}
                  </section>
                )}
                {(order.refunds?.length || 0) > 0 && (
                  <section className="paper feedback-history">
                    <h3>退款记录</h3>
                    {order.refunds?.map((r) => (
                      <div key={r.id}>
                        <Status value={r.status} />
                        <p>{r.reason}</p>
                        {r.note && <p>{r.note}</p>}
                        <small>
                          {fmt(r.createdAt)}
                          {order.testMode
                            ? " · 测试订单，未发生真实资金收退"
                            : ""}
                        </small>
                      </div>
                    ))}
                  </section>
                )}
              </>
            ) : null}
          </main>
        </div>
      )}
      {initialView === "home" && error && (
        <div className="floating-error">
          <Notice error>
            {error}
            <button
              className="inline-close"
              onClick={() => setError("")}
              aria-label="关闭"
            >
              <X size={14} />
            </button>
          </Notice>
        </div>
      )}
      {sample && (
        <Modal
          error={error}
          title="准备报告示例 · 虚构学生"
          onClose={() => setSample(null)}
          wide
        >
          <div className="sample-disclaimer">
            <Tag tone="orange">虚构学生，仅用于产品演示</Tag>
            <p>
              以下个人经历、表达与练习安排为虚构样例，不是真实客户或录取案例。
            </p>
          </div>
          <ReportView report={sample} />
        </Modal>
      )}
      {modal && (
        <Modal
          error={error}
          title={
            modal === "feedback"
              ? "反馈与纠错"
              : modal === "refund"
                ? "联系运营者 / 申请退款"
                : modal === "delete"
                  ? "删除个人资料与报告"
                  : "帮助与联系"
          }
          onClose={() => {
            setModal(null);
            setFormText("");
          }}
        >
          {modal === "delete" ? (
            <>
              <p className="body-copy">
                将删除本订单的个人材料、解析结果和报告，必要订单及支付记录会保留。此操作完成后不能恢复已删除的内容。
              </p>
              <div className="modal-actions">
                <Button variant="secondary" onClick={() => setModal(null)}>
                  保留资料
                </Button>
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() =>
                    act(async () => {
                      await api(`/orders/${order!.id}`, { method: "DELETE" });
                      setModal(null);
                      goList();
                      setMessage("个人资料与报告已删除");
                    })
                  }
                >
                  确认删除
                </Button>
              </div>
            </>
          ) : modal === "help" ? (
            <>
              <Notice>
                个人报告付款后自动生成和交付。历史面经不保证覆盖本次问题。
              </Notice>
              <h3 className="mt">联系运营者</h3>
              <p className="body-copy">
                {data?.settings.contact ||
                  "可登录后从订单提交反馈，运营者在后台处理。"}
              </p>
              <p className="small-copy">
                未收录的学校或专业可以在下方登记。请填写项目全称，不必选择申请季。
              </p>
              <label className="field">
                想登记的项目或遇到的问题
                <textarea
                  value={formText}
                  onChange={(e) => setFormText(e.target.value)}
                  placeholder="学校名称、专业名称，或你需要的帮助"
                />
              </label>
              <Button
                disabled={busy || !formText.trim()}
                onClick={() =>
                  act(async () => {
                    if (!data?.user) throw new Error("请先登录后提交需求");
                    await post("/feedback", {
                      type: "programme_request",
                      message: formText,
                    });
                    setModal(null);
                    setMessage("需求已登记，运营者可以在后台查看");
                  })
                }
              >
                提交需求
              </Button>
            </>
          ) : (
            <>
              <p className="small-copy">
                {modal === "refund"
                  ? "说明订单问题或退款原因，由运营者联系处理。提交申请不代表退款已经完成。"
                  : "描述需要纠正的事实、题目或表达，运营者可以关联本订单查看并回复。"}
              </p>
              {data?.settings.contact && (
                <p className="contact-line">
                  联系方式：{data.settings.contact}
                </p>
              )}
              <label className="field">
                {modal === "refund" ? "问题 / 退款原因" : "反馈内容"}
                <textarea
                  autoFocus
                  value={formText}
                  onChange={(e) => setFormText(e.target.value)}
                  placeholder={
                    modal === "refund"
                      ? "请说明你希望处理的问题…"
                      : "例如：第3题把团队工作写成了我的个人工作…"
                  }
                />
              </label>
              <Button
                disabled={busy || formText.trim().length < 3}
                onClick={() =>
                  act(async () => {
                    await update(
                      post(
                        `/orders/${order!.id}/${modal === "refund" ? "refund" : "feedback"}`,
                        modal === "refund"
                          ? { reason: formText }
                          : { type: "correction", message: formText },
                      ),
                    );
                    setModal(null);
                    setMessage(
                      modal === "refund"
                        ? "申请已提交，等待运营者处理"
                        : "反馈已提交，处理结果会显示在订单中",
                    );
                  })
                }
              >
                提交{modal === "refund" ? "申请" : "反馈"}
              </Button>
            </>
          )}
        </Modal>
      )}
    </div>
  );
}
function ProgrammeCard({
  programme: p,
  onStart,
  onPreview,
  compact = false,
}: {
  programme: Programme;
  onStart: () => void;
  onPreview: () => void;
  compact?: boolean;
}) {
  return (
    <article className={`programme-card ${compact ? "compact" : ""}`}>
      <div className="programme-card-top">
        <span className="school-monogram">
          {p.school.includes("理工")
            ? "P"
            : p.school.includes("科技")
              ? "U"
              : "S"}
          <i>HK</i>
        </span>
        <Tag
          tone={["ready", "active"].includes(p.status) ? "green" : "neutral"}
        >
          {["ready", "active"].includes(p.status)
            ? "历史资料已收录"
            : p.status === "accepted"
              ? "已接单 · 付款后建库"
              : "待完善资料"}
        </Tag>
      </div>
      <span className="programme-school">{p.school}</span>
      <h3>{p.name}</h3>
      <p>{p.summary}</p>
      <div className="programme-data">
        <span>
          <b>{p.sourceCount}</b>条来源记录
        </span>
        <span>
          <b>{p.questionCount}</b>个整理题目
        </span>
        <span>按专业共享入库</span>
      </div>
      <div className="programme-card-footer">
        <button className="text-link" onClick={onPreview}>
          查看报告样例
          <ArrowUpRight size={14} />
        </button>
        <button
          className="round-arrow"
          onClick={onStart}
          aria-label={"准备" + p.name}
        >
          <ArrowRight size={19} />
        </button>
      </div>
    </article>
  );
}
const kindLabels = {
  ps: ["PS · 个人陈述", "必需材料"],
  cv: ["CV · 简历", "必需材料"],
  invitation: ["面试邀请", "选填"],
  extra: ["额外经历材料", "选填"],
};
function MaterialUpload({
  kind,
  order,
  disabled,
  onUpload,
  onText,
  onDelete,
}: {
  kind: Material["kind"];
  order: Order;
  disabled: boolean;
  onUpload: (f: FormData) => void;
  onText: (text: string, name: string) => void;
  onDelete: (id: string) => void;
}) {
  const [textOpen, setTextOpen] = useState(false),
    [text, setText] = useState("");
  const files = order.materials.filter((m) => m.kind === kind);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="upload-card">
      <div className="upload-label">
        <span>{kindLabels[kind][0]}</span>
        <Tag>{kindLabels[kind][1]}</Tag>
      </div>
      {files.length > 0 ? (
        <div className="uploaded-list">
          {files.map((m) => (
            <div className="uploaded-file" key={m.id}>
              <FileText size={20} />
              <span>
                <strong>{m.name}</strong>
                <small>
                  {Math.max(1, Math.ceil(m.size / 1024))} KB ·{" "}
                  {m.parsed ? "已整理" : "已上传，付款后读取"}
                </small>
              </span>
              <button
                className="icon-btn"
                onClick={() => onDelete(m.id)}
                disabled={disabled}
                aria-label={"删除" + m.name}
              >
                <X size={15} />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <button
          className="upload-area"
          disabled={disabled}
          onClick={() => input.current?.click()}
        >
          <Upload size={23} strokeWidth={1.4} />
          <strong>选择文件上传</strong>
          <span>
            {kind === "invitation"
              ? "PDF、截图、EML 或文本"
              : "PDF、DOCX 或文本，最大 10 MB"}
          </span>
        </button>
      )}
      {(kind === "extra" || files.length === 0) && (
        <div className="upload-card-footer">
          <button
            className="text-link"
            disabled={disabled}
            onClick={() => setTextOpen(true)}
          >
            也可以粘贴文本
            <ArrowUpRight size={13} />
          </button>
          {files.length > 0 && (
            <button
              className="text-link"
              disabled={disabled}
              onClick={() => input.current?.click()}
            >
              继续添加
              <Plus size={13} />
            </button>
          )}
        </div>
      )}
      <input
        ref={input}
        type="file"
        hidden
        aria-label={"上传" + kindLabels[kind][0]}
        accept=".pdf,.docx,.txt,.md,.eml,.png,.jpg,.jpeg"
        disabled={disabled}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            const form = new FormData();
            form.set("kind", kind);
            form.set("file", f);
            onUpload(form);
          }
          e.target.value = "";
        }}
      />
      {textOpen && (
        <Modal
          title={"粘贴" + kindLabels[kind][0]}
          onClose={() => setTextOpen(false)}
        >
          <p className="small-copy">
            请先移除联系方式等无关敏感信息。内容仅保存，付款后才解析。
          </p>
          <label className="field">
            材料正文
            <textarea
              className="large-textarea"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="在这里粘贴材料内容…"
            />
          </label>
          <Button
            disabled={text.trim().length < 20 || disabled}
            onClick={() => {
              onText(text, kindLabels[kind][0] + ".txt");
              setTextOpen(false);
            }}
          >
            保存材料
          </Button>
        </Modal>
      )}
    </div>
  );
}
function Processing({
  order,
  busy,
  onRefresh,
  onContact,
}: {
  order: Order;
  busy: boolean;
  onRefresh: () => void;
  onContact: () => void;
}) {
  const stages = ["parse", "knowledge", "generate", "check", "done"];
  const current = stages.indexOf(order.job?.stage || "parse");
  return (
    <section className="paper processing-paper">
      <div className="processing-illustration">
        <BookOpen size={43} strokeWidth={1} />
        {(["paid", "processing"].includes(order.status) ||
          isKnowledgeWaiting(order)) && (
          <span className="processing-spark">
            <Sparkles size={18} />
          </span>
        )}
      </div>
      <Tag tone="green">
        {order.testMode ? "测试订单 · 不涉及真实扣款" : "个人准备报告"}
      </Tag>
      <h2>
        {isKnowledgeWaiting(order)
          ? "项目资料正在准备"
          : order.status === "refunding"
            ? "退款申请已提交"
            : order.status.includes("refund")
              ? "退款处理记录"
              : order.status === "cancelled"
                ? "本次任务已取消"
                : "正在把经历，整理成好回答。"}
      </h2>
      <p className="muted">
        {isKnowledgeWaiting(order)
          ? "多个订单共用一次项目建库，完成后会自动继续生成。"
          : order.status === "refunding"
            ? "运营者会查看申请并处理，结果会显示在订单记录中。"
            : "你可以离开页面，稍后从准备室继续查看。无需等待人工审核。"}
      </p>
      {(["paid", "processing"].includes(order.status) ||
        isKnowledgeWaiting(order)) && (
        <div className="processing-stages">
          {stages.map((s, i) => (
            <div
              className={i < current ? "done" : i === current ? "active" : ""}
              key={s}
            >
              <span>
                {i < current ? (
                  <Check size={16} />
                ) : i === current ? (
                  <LoaderCircle size={16} className="spin" />
                ) : (
                  i + 1
                )}
              </span>
              {stageText[s]}
            </div>
          ))}
        </div>
      )}
      {(order.job?.events?.length || 0) > 0 && (
        <div className="job-events">
          {order.job?.events.slice(-5).map((e, i) => (
            <div key={i}>
              <span>{fmt(e.at)}</span>
              <p>{e.detail}</p>
            </div>
          ))}
        </div>
      )}
      {order.job?.error && (
        <Notice error={!isKnowledgeWaiting(order)}>{order.job.error}</Notice>
      )}
      <div className="flex-actions center">
        <Button variant="secondary" disabled={busy} onClick={onRefresh}>
          <RefreshCw size={15} />
          刷新状态
        </Button>
        <Button variant="ghost" onClick={onContact}>
          联系运营者
        </Button>
      </div>
    </section>
  );
}
