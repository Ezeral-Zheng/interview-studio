"use client";
import { useEffect, useState, useRef } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  FileText,
  FolderOpen,
  LoaderCircle,
  LogOut,
  Plus,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
  RefreshCw,
  Trash2,
  CreditCard,
  ChevronDown,
} from "lucide-react";
import type { Bootstrap, Order, Material, Report } from "@/lib/types";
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
  Empty,
  fmt,
  stageText,
} from "./ui";
import { ReportView } from "./report";
import { isKnowledgeWaiting, shouldPollOrder } from "@/lib/presentation";
import { SchoolPicker } from "./school-picker";
import { ProgrammePicker } from "./programme-picker";
import { FounderProfile } from "./founder-profile";
import {
  programmeOptionsForSchool,
  findCatalogueEntry,
} from "@/lib/programme-catalogue";
import { InvitationInput, SavedInvitationInput } from "./invitation-input";
import {
  makeMaterialDraft,
  submissionDrafts,
  appendExtraFiles,
  validateExtraFiles,
  type DraftMaterial,
} from "@/lib/material-drafts";
import {
  schoolCatalogue,
  matchesProgrammeSchool,
  resolveProgramme,
} from "@/lib/schools";
export function Studio() {
  const [data, setData] = useState<Bootstrap | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [order, setOrder] = useState<Order | null>(null),
    [page, setPage] = useState<"list" | "new" | "order" | "about">("new"),
    [selected, setSelected] = useState(""),
    [schoolId, setSchoolId] = useState(""),
    [customProgramme, setCustomProgramme] = useState(""),
    [sample, setSample] = useState<Report | null>(null),
    [modal, setModal] = useState<
      "feedback" | "refund" | "delete" | "help" | null
    >(null),
    [formText, setFormText] = useState(""),
    [message, setMessage] = useState(""),
    [drafts, setDrafts] = useState<DraftMaterial[]>([]),
    [invitationText, setInvitationText] = useState(""),
    [confirmOpen, setConfirmOpen] = useState(false),
    [submitting, setSubmitting] = useState(false),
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
        } else if (params.get("view") === "reports") {
          setPage("list");
        } else {
          const programmeId = params.get("programme") || "";
          const p = v.programmes.find((p) => p.id === programmeId);
          const entry = findCatalogueEntry(programmeId);
          const school = p
            ? schoolCatalogue.find((s) => matchesProgrammeSchool(p, s))
            : schoolCatalogue.find(
                (s) => s.id === (entry?.schoolId || params.get("school")),
              );
          setSchoolId(school?.id || "");
          setSelected(programmeId);
          setCustomProgramme(params.get("name") || "");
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
    if (id) setSelected(id);
    setPage("new");
    setOrder(null);
    setError("");
    history.replaceState(null, "", "/studio" + (id ? "?programme=" + id : ""));
  };
  const addDraft = (
    kind: Material["kind"],
    file?: File,
    text?: string,
    name?: string,
  ) => {
    const size = file?.size ?? new TextEncoder().encode(text || "").length;
    if (!size || size > 10 * 1024 * 1024) {
      setError("文件需介于1字节和10MB之间");
      return;
    }
    if (file && !/\.(txt|md|docx|pdf|eml|png|jpe?g|webp)$/i.test(file.name)) {
      setError("请上传 PDF、DOCX、文本或面试邀请文件");
      return;
    }
    const kept =
      kind === "extra"
        ? drafts
        : drafts.filter((d) => d.material.kind !== kind);
    const next = [...kept, makeMaterialDraft(kind, file, text, name)];
    const combined = submissionDrafts(next, invitationText);
    if (
      combined.length > 10 ||
      combined.reduce((sum, d) => sum + d.material.size, 0) > 30 * 1024 * 1024
    ) {
      setError("每单最多10份材料，总计不超过30MB");
      return;
    }
    setDrafts(next);
    setError("");
  };
  const addExtraDraftFiles = (files: File[]) => {
    try {
      setDrafts(appendExtraFiles(drafts, files, invitationText));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const create = () =>
    act(async () => {
      if (
        !targetValid ||
        !["ps", "cv"].every((kind) =>
          drafts.some((d) => d.material.kind === kind),
        )
      )
        throw new Error("请选择目标项目，并提交 PS 和 CV");
      setConfirmOpen(false);
      setSubmitting(true);
      try {
        let current = (
          await post<{ order: Order }>(
            "/orders",
            activeProgramme
              ? { schoolId, programmeId: activeProgramme.id }
              : activeOption?.catalogueId
                ? { schoolId, catalogueId: activeOption.catalogueId }
                : { schoolId, programmeName: customProgramme.trim() },
          )
        ).order;
        setOrder(current);
        setPage("order");
        history.replaceState(null, "", "/studio?order=" + current.id);
        const materials = submissionDrafts(drafts, invitationText);
        validateExtraFiles(
          materials.map((d) => d.material),
          [],
        );
        for (const draft of materials) {
          if (draft.file) {
            const form = new FormData();
            form.set("kind", draft.material.kind);
            form.set("file", draft.file);
            current = (
              await api<{ order: Order }>(`/orders/${current.id}/materials`, {
                method: "POST",
                body: form,
              })
            ).order;
          } else {
            current = (
              await post<{ order: Order }>(`/orders/${current.id}/materials`, {
                kind: draft.material.kind,
                name: draft.material.name,
                text: draft.text,
              })
            ).order;
          }
          setOrder(current);
        }
        setDrafts([]);
        setInvitationText("");
        setSubmitting(false);
        await runOrder(`/orders/${current.id}/pay`, {
          provider: "test",
          idempotencyKey: "test-" + current.id,
        });
      } finally {
        setSubmitting(false);
      }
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
    history.replaceState(null, "", "/studio?view=reports");
    reload().catch((e) => setError(e.message));
  };
  const activeSchool = schoolCatalogue.find((s) => s.id === schoolId);
  const schoolProgrammes = programmeOptionsForSchool(
    data?.programmes ?? [],
    activeSchool,
  );
  const activeOption = schoolProgrammes.find((p) => p.id === selected);
  const activeProgramme = resolveProgramme(
    data?.programmes ?? [],
    activeSchool,
    selected,
    customProgramme,
  );
  const targetName =
    activeProgramme?.name ||
    activeOption?.name ||
    (selected === "other" ? customProgramme.trim() : "");
  const targetValid = Boolean(
    activeSchool && targetName && targetName.length <= 200,
  );
  const returnParams = new URLSearchParams();
  if (schoolId) returnParams.set("school", schoolId);
  if (selected) returnParams.set("programme", selected);
  if (selected === "other" && customProgramme.trim())
    returnParams.set("name", customProgramme.trim());
  const loginHref =
    "/signin-with-chatgpt?return_to=" +
    encodeURIComponent(
      "/studio" + (returnParams.size ? "?" + returnParams.toString() : ""),
    );
  return (
    <div className="prepare-app">
      <header className="site-header prepare-header">
        <Brand />
        <div className="header-actions">
          {data?.user ? (
            <>
              <span className="prepare-user">{data.user.name}</span>
              <a
                className="signout"
                aria-label="退出登录"
                href="/signout-with-chatgpt?return_to=/studio"
                target="_top"
              >
                <LogOut size={16} />
              </a>
            </>
          ) : (
            <a className="text-link" href={loginHref} target="_top">
              登录
            </a>
          )}
        </div>
      </header>
      {(page === "new" || page === "about") && <FounderProfile />}
      <main
        className={`prepare-main ${page === "order" && order?.report ? "prepare-report-main" : ""}`}
      >
        <nav className="prepare-nav" aria-label="准备导航">
          <div className="prepare-tabs" role="tablist" aria-label="面试准备">
            <button
              role="tab"
              aria-selected={page === "new" || page === "order"}
              onClick={() => start()}
            >
              开始准备
            </button>
            <button
              role="tab"
              aria-selected={page === "about"}
              onClick={() => {
                setPage("about");
                setError("");
              }}
            >
              你会得到什么
            </button>
          </div>
          {data?.user && (
            <button
              className={`text-link ${page === "list" ? "active" : ""}`}
              onClick={goList}
            >
              <FolderOpen size={15} />
              我的报告{data.orders.length ? ` (${data.orders.length})` : ""}
            </button>
          )}
        </nav>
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
          <Busy text="正在加载…" />
        ) : page === "about" ? (
          <section className="report-intro">
            <div className="prepare-heading">
              <h1>一份可以直接拿来练习的报告。</h1>
              <p>
                结合目标项目的历史面经和你的申请材料，梳理重点、回答与追问。
              </p>
            </div>
            <div className="paper report-contents">
              {[
                [
                  "面试会考察什么",
                  "总结历史面经中的常见题型、流程与准备重点。",
                ],
                [
                  "问题背后在考什么",
                  "拆解问题的考察意图，明确回答需要提供哪些证据。",
                ],
                [
                  "你应该怎样介绍自己",
                  "提炼个人优势，把经历、申请动机和职业目标连成主线。",
                ],
                [
                  "核心问答，中英文逐字稿",
                  "给出可口述的双语回答、作答逻辑与练习提示。",
                ],
                [
                  "更多追问与回答思路",
                  "提供扩展题、准备方向和练习安排，相关历史题附小红书帖子链接。",
                ],
              ].map(([title, text], i) => (
                <div key={title}>
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  <div>
                    <h2>{title}</h2>
                    <p>{text}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="intro-actions">
              <Button
                variant="secondary"
                disabled={busy}
                onClick={() => showSample(selected)}
              >
                <BookOpen size={16} />
                查看完整报告示例
              </Button>
              <Button onClick={() => start()}>
                填写我的信息
                <ArrowRight size={16} />
              </Button>
            </div>
            <p className="prepare-footnote">
              示例使用虚构学生资料。历史面经用于确定准备方向，不代表本次必问。
            </p>
          </section>
        ) : page === "list" ? (
          <section>
            <div className="prepare-heading history-heading">
              <div>
                <h1>我的报告</h1>
                <p>继续准备，或查看之前的报告。</p>
              </div>
              <Button onClick={() => start()}>
                <Plus size={16} />
                新建报告
              </Button>
            </div>
            {data.orders.length ? (
              <div className="prepare-history">
                {data.orders.map((o) => (
                  <button key={o.id} onClick={() => openOrder(o)}>
                    <div>
                      <span>
                        {o.school} · {fmt(o.createdAt)}
                      </span>
                      <h3>{o.programmeName}</h3>
                    </div>
                    <Status value={o.status} />
                    <ArrowRight size={17} />
                  </button>
                ))}
              </div>
            ) : (
              <Empty
                title="还没有准备报告"
                description="选择目标项目，上传材料，即可开始。"
                action={
                  <Button onClick={() => start()}>
                    开始准备
                    <ArrowRight size={16} />
                  </Button>
                }
              />
            )}
          </section>
        ) : page === "new" ? (
          <section>
            <div className="prepare-heading">
              <h1>准备你的下一场面试。</h1>
              <p>选好项目，带上 PS 和 CV，生成你的专属面试准备报告。</p>
            </div>
            <div className="paper preparation-form">
              <SchoolPicker
                school={activeSchool}
                disabled={busy}
                onChange={(school) => {
                  if (school?.id !== schoolId) {
                    setSchoolId(school?.id || "");
                    setSelected("");
                    setCustomProgramme("");
                  }
                }}
              />
              <ProgrammePicker
                key={schoolId}
                options={schoolProgrammes}
                value={selected}
                onChange={setSelected}
                disabled={busy}
                hasSchool={Boolean(activeSchool)}
              />
              {selected === "other" && (
                <label className="field custom-programme-field">
                  专业完整名称
                  <input
                    value={customProgramme}
                    maxLength={200}
                    disabled={busy}
                    onChange={(e) => setCustomProgramme(e.target.value)}
                    placeholder="例如：MSc in Business Analytics，以申请项目全称为准"
                  />
                </label>
              )}
              <div className="form-material-title">
                <h2>申请材料</h2>
                <span>PDF、DOCX 或文本 · 每份不超过10 MB</span>
              </div>
              {!data.user && (
                <p className="form-signin-note">
                  <a href={loginHref} target="_top">
                    登录后添加材料
                    <ArrowRight size={13} />
                  </a>
                  <span>登录后可保存和找回报告。</span>
                </p>
              )}
              <div className="material-upload-grid">
                {(["ps", "cv"] as const).map((kind) => (
                  <MaterialUpload
                    key={kind}
                    kind={kind}
                    order={{ materials: drafts.map((d) => d.material) }}
                    pending
                    disabled={busy || !data.user}
                    onUpload={(form) =>
                      addDraft(kind, form.get("file") as File)
                    }
                    onText={(text, name) =>
                      addDraft(kind, undefined, text, name)
                    }
                    onDelete={(id) =>
                      setDrafts(drafts.filter((d) => d.material.id !== id))
                    }
                  />
                ))}
              </div>
              <InvitationInput
                value={invitationText}
                onChange={setInvitationText}
                disabled={busy || !data.user}
              />
              <details className="optional-materials extra-materials-section">
                <summary>
                  <span>
                    额外经历材料（选填）
                    <small className="optional-material-prompt">
                      补充更多经历细节，帮助我们进一步挖掘你的优势，以及与目标项目的契合点。
                    </small>
                  </span>
                  <ChevronDown size={15} />
                </summary>
                <p className="optional-material-hint">
                  主要补充实习、竞赛、科研、课程项目等信息，可上传多份
                  PDF、Word（.docx）文件，也可粘贴文本。
                </p>
                <MaterialUpload
                  kind="extra"
                  order={{ materials: drafts.map((d) => d.material) }}
                  pending
                  hideLabel
                  disabled={busy || !data.user}
                  onFiles={addExtraDraftFiles}
                  onUpload={(form) =>
                    addDraft("extra", form.get("file") as File)
                  }
                  onText={(text, name) =>
                    addDraft("extra", undefined, text, name)
                  }
                  onDelete={(id) =>
                    setDrafts(drafts.filter((d) => d.material.id !== id))
                  }
                />
              </details>
              <div className="prepare-submit">
                <div>
                  <strong>
                    ¥{data.settings.price.toFixed(2)} <span>/ 项目</span>
                  </strong>
                  {data.settings.testPayments && (
                    <small>当前为测试体验，不会扣款</small>
                  )}
                </div>
                {data.user ? (
                  <Button
                    disabled={
                      busy ||
                      !targetValid ||
                      !["ps", "cv"].every((kind) =>
                        drafts.some((d) => d.material.kind === kind),
                      )
                    }
                    onClick={() => {
                      try {
                        validateExtraFiles(
                          submissionDrafts(drafts, invitationText).map(
                            (d) => d.material,
                          ),
                          [],
                        );
                        setConfirmOpen(true);
                      } catch (e) {
                        setError((e as Error).message);
                      }
                    }}
                  >
                    开始生成报告
                    <ArrowRight size={17} />
                  </Button>
                ) : (
                  <a className="btn btn-primary" href={loginHref} target="_top">
                    登录并继续
                    <ArrowRight size={17} />
                  </a>
                )}
              </div>
              <p className="prepare-footnote">
                请先移除联系方式、证件号等敏感信息。确认付款后才读取和分析材料。
              </p>
            </div>
          </section>
        ) : submitting ||
          (processingRequest && order?.paymentStatus === "unpaid") ? (
          <Busy
            text={
              submitting ? "正在提交你的申请材料…" : "正在确认付款并启动生成…"
            }
          />
        ) : order ? (
          <>
            {order.status === "delivered" && order.report ? (
              <>
                <div className="order-meta-row">
                  <button className="text-link" onClick={goList}>
                    返回我的报告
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
                  <Button variant="ghost" onClick={() => setModal("delete")}>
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
                (order.status === "paid" && order.job?.status !== "running") ? (
                  <div className="materials-layout">
                    <div>
                      <section className="paper">
                        <div className="paper-title">
                          <div>
                            <h2>确认申请材料</h2>
                            <p>补齐或更新 PS 和 CV 后，继续生成报告。</p>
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
                        <SavedInvitationInput
                          key={order.id}
                          materials={order.materials.filter(
                            (m) => m.kind === "invitation",
                          )}
                          disabled={busy}
                          onSave={(text) =>
                            act(() =>
                              update(
                                post(`/orders/${order.id}/materials`, {
                                  kind: "invitation",
                                  name: "面试邀请.txt",
                                  text,
                                }),
                              ),
                            )
                          }
                          onDelete={(id) =>
                            act(() =>
                              update(
                                api(`/orders/${order.id}/materials/${id}`, {
                                  method: "DELETE",
                                }),
                              ),
                            )
                          }
                        />
                        <details
                          className="optional-materials extra-materials-section"
                          open={
                            order.materials.some((m) => m.kind === "extra")
                              ? true
                              : undefined
                          }
                        >
                          <summary>
                            <span>
                              额外经历材料（选填）
                              <small className="optional-material-prompt">
                                补充更多经历细节，帮助我们进一步挖掘你的优势，以及与目标项目的契合点。
                              </small>
                            </span>
                            <ChevronDown size={15} />
                          </summary>
                          <p className="optional-material-hint">
                            主要补充实习、竞赛、科研、课程项目等信息，可上传多份
                            PDF、Word（.docx）文件，也可粘贴文本。
                          </p>
                          <MaterialUpload
                            kind="extra"
                            order={order}
                            hideLabel
                            disabled={busy}
                            onFiles={(files) =>
                              act(async () => {
                                validateExtraFiles(order.materials, files);
                                for (const file of files) {
                                  const form = new FormData();
                                  form.set("kind", "extra");
                                  form.set("file", file);
                                  await update(
                                    api(`/orders/${order.id}/materials`, {
                                      method: "POST",
                                      body: form,
                                    }),
                                  );
                                }
                              })
                            }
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
                                    kind: "extra",
                                    name,
                                    text,
                                  }),
                                ),
                              )
                            }
                            onDelete={(id) =>
                              act(() =>
                                update(
                                  api(`/orders/${order.id}/materials/${id}`, {
                                    method: "DELETE",
                                  }),
                                ),
                              )
                            }
                          />
                        </details>
                      </section>
                      {data.settings.testPayments && (
                        <details className="prepare-test-tools">
                          <summary>使用虚构资料测试流程</summary>
                          <p className="small-copy">
                            仅供演示，不会产生真实付款。
                          </p>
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
                                  post(`/orders/${order.id}/sample-materials`),
                                ),
                              )
                            }
                          >
                            填入虚构资料
                          </Button>
                        </details>
                      )}
                      {order.job?.error && (
                        <Notice error>{order.job.error}</Notice>
                      )}
                    </div>
                    <aside className="checkout-card paper">
                      <span className="eyebrow">YOUR PERSONAL PLAYBOOK</span>
                      <h3>单项目面试准备包</h3>
                      <div className="price">
                        <small>¥</small>
                        {order.amount.toFixed(2)}
                        <span>/ 项目</span>
                      </div>
                      <p className="small-copy">材料齐备后即可生成报告。</p>
                      {["paid", "test_paid"].includes(order.paymentStatus) ? (
                        <>
                          <Tag tone="green">已付款，无需重复支付</Tag>
                          <Button
                            className="full-width"
                            disabled={busy}
                            onClick={() =>
                              act(() => runOrder(`/orders/${order.id}/process`))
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
                            ["paid", "test_paid"].includes(order.paymentStatus)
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
                    {f.reply && <blockquote>运营回复：{f.reply}</blockquote>}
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
                      {order.testMode ? " · 测试订单，未发生真实资金收退" : ""}
                    </small>
                  </div>
                ))}
              </section>
            )}
          </>
        ) : null}
      </main>
      <footer className="prepare-footer">
        <button
          onClick={() => {
            setFormText("");
            setModal("help");
          }}
        >
          帮助与联系
        </button>
        {data?.user?.isAdmin && <a href="/admin">管理后台</a>}
      </footer>
      {confirmOpen && data && (
        <Modal
          title="确认生成报告"
          error={error}
          onClose={() => setConfirmOpen(false)}
        >
          <div className="confirm-programme">
            <span>{activeSchool?.nameZh}</span>
            <h3>{targetName}</h3>
            <p>
              {drafts.length + (invitationText.trim() ? 1 : 0)} 份材料 · ¥
              {data.settings.price.toFixed(2)} / 项目
            </p>
          </div>
          <p className="body-copy">
            确认后将根据你的申请材料生成面试准备报告，完成后可在「我的报告」中查看。
          </p>
          <p className="prepare-footnote">
            {data.settings.testPayments
              ? "当前为测试支付，不会产生真实扣款。"
              : "正式支付尚未开启，请联系运营者。"}
          </p>
          <div className="modal-actions">
            <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
              返回修改
            </Button>
            <Button
              disabled={busy || !data.settings.testPayments}
              onClick={create}
            >
              确认测试支付并生成
              <ArrowRight size={16} />
            </Button>
          </div>
        </Modal>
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
const kindLabels = {
  ps: ["PS · 个人陈述", "必需材料"],
  cv: ["CV · 简历", "必需材料"],
  invitation: ["面试邀请", "选填"],
  extra: ["额外经历材料", "选填"],
};
function MaterialUpload({
  kind,
  order,
  pending = false,
  hideLabel = false,
  disabled,
  onUpload,
  onFiles,
  onText,
  onDelete,
}: {
  kind: Material["kind"];
  order: Pick<Order, "materials">;
  pending?: boolean;
  hideLabel?: boolean;
  disabled: boolean;
  onFiles?: (files: File[]) => void;
  onUpload: (f: FormData) => void;
  onText: (text: string, name: string) => void;
  onDelete: (id: string) => void;
}) {
  const [textOpen, setTextOpen] = useState(false),
    [text, setText] = useState(""),
    [textError, setTextError] = useState("");
  const files = order.materials.filter((m) => m.kind === kind);
  const input = useRef<HTMLInputElement>(null);
  return (
    <div className="upload-card">
      {!hideLabel && (
        <div className="upload-label">
          <span>{kindLabels[kind][0]}</span>
          <Tag>{kindLabels[kind][1]}</Tag>
        </div>
      )}
      {files.length > 0 ? (
        <div className="uploaded-list">
          {files.map((m) => (
            <div className="uploaded-file" key={m.id}>
              <FileText size={20} />
              <span>
                <strong>{m.name}</strong>
                <small>
                  {Math.max(1, Math.ceil(m.size / 1024))} KB ·{" "}
                  {pending
                    ? "已选择"
                    : m.parsed
                      ? "已整理"
                      : "已上传，付款后读取"}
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
          <strong>
            {kind === "extra" ? "选择文件（可多选）" : "选择文件上传"}
          </strong>
          <span>
            {kind === "invitation"
              ? "PDF、截图、EML 或文本"
              : "也可粘贴材料正文"}
          </span>
        </button>
      )}
      {(kind === "extra" || files.length === 0) && (
        <div className="upload-card-footer">
          <button
            className="text-link"
            disabled={disabled}
            onClick={() => {
              setTextError("");
              setTextOpen(true);
            }}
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
        accept={
          kind === "extra"
            ? ".pdf,.docx"
            : ".pdf,.docx,.txt,.md,.eml,.png,.jpg,.jpeg"
        }
        multiple={kind === "extra" && Boolean(onFiles)}
        disabled={disabled}
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length && kind === "extra" && onFiles) onFiles(files);
          else if (files[0]) {
            const form = new FormData();
            form.set("kind", kind);
            form.set("file", files[0]);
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
            {pending
              ? "请先移除联系方式等无关敏感信息，材料将在确认生成时提交。"
              : "请先移除联系方式等无关敏感信息。内容仅保存，付款后才解析。"}
          </p>
          <label className="field">
            材料正文
            <textarea
              className="large-textarea"
              value={text}
              onChange={(e) => {
                setText(e.target.value);
                setTextError("");
              }}
              aria-invalid={Boolean(textError)}
              aria-describedby={
                textError ? `material-text-error-${kind}` : undefined
              }
              placeholder="在这里粘贴材料内容…"
            />
          </label>
          {textError && (
            <p
              id={`material-text-error-${kind}`}
              role="alert"
              className="material-text-error"
            >
              {textError}
            </p>
          )}
          <Button
            disabled={disabled}
            onClick={() => {
              const content = text.trim();
              if (!content) {
                setTextError("请先输入或粘贴材料内容。");
                return;
              }
              if (content.length > 24000) {
                setTextError("材料内容过长，请精简到 24,000 字以内。");
                return;
              }
              onText(content, kindLabels[kind][0] + ".txt");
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
          ? "正在整理该项目的面试资料，完成后会继续生成你的报告。"
          : order.status === "refunding"
            ? "运营者会查看申请并处理，结果会显示在订单记录中。"
            : order.status === "refunded" &&
                order.job?.errorCode === "KNOWLEDGE_UNAVAILABLE"
              ? "未找到足够的相关面经，本次准备已自动退款。测试订单未发生真实资金收退。"
              : "你可以离开页面，稍后从「我的报告」继续查看。"}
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
