"use client";
import { useEffect, useState, useRef, useCallback } from "react";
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
  ChevronDown,
} from "lucide-react";
import type {
  Bootstrap,
  Order,
  Material,
  Report,
  ProductType,
} from "@/lib/types";
import {
  api as rawApi,
  RequestError,
  post as rawPost,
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
import { studentErrorMessage, studentRefundNote } from "@/lib/student-copy";
import {
  isProgrammeUnavailable,
  programmeUnavailableMessage,
} from "@/lib/programme-availability";
import { EmailLogin } from "./email-login";
import { PaymentCheckout } from "./payment-checkout";
import { OrderHistory } from "./order-history";
import { MaterialReview } from "./material-review";
import {
  RequestScope,
  StaleRequestError,
  type RequestToken,
} from "@/lib/request-scope";
import {
  isKnowledgeWaiting,
  shouldPollOrder,
  canRetryOrder,
  needsMaterialInput,
  needsMaterialReview,
  canRecoverMaterialPreview,
} from "@/lib/presentation";
import { SchoolPicker } from "./school-picker";
import { ProgrammePicker } from "./programme-picker";
import { FounderProfile } from "./founder-profile";
import {
  programmeOptionsForSchool,
  findCatalogueEntry,
  normalizeProgrammeTitle,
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
    [productType, setProductType] = useState<ProductType>("personalized"),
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
  const [unavailableNotice, setUnavailableNotice] = useState("");
  const [dismissedUnavailable, setDismissedUnavailable] = useState("");
  const [loginOpen, setLoginOpen] = useState(false),
    [loginIntent, setLoginIntent] = useState<"confirm" | "order" | null>(null),
    [resumeId, setResumeId] = useState(""),
    [pollError, setPollError] = useState("");
  const [requests] = useState(() => new RequestScope());
  const [loggingOut, setLoggingOut] = useState(false);
  const [draftContext, setDraftContext] = useState(0);
  const knownUser = useRef<string | null | undefined>(undefined);
  const renderedRequest = requests.capture();
  const api = useCallback(
    <T,>(path: string, init?: RequestInit) =>
      requests.request((signal) => rawApi<T>(path, { ...init, signal })),
    [requests],
  );
  const post = <T,>(path: string, body: unknown = {}) =>
    api<T>(path, { method: "POST", body: JSON.stringify(body) });
  const clearPrivate = useCallback((clearDrafts = false) => {
    setBusy(false);
    setError("");
    setOrder(null);
    setResumeId("");
    setSample(null);
    setUnavailableNotice("");
    setDismissedUnavailable("");
    setModal(null);
    setConfirmOpen(false);
    setLoginOpen(false);
    setLoginIntent(null);
    setFormText("");
    setPollError("");
    setMessage("");
    setSubmitting(false);
    setProcessingRequest(false);
    if (clearDrafts) {
      setDrafts([]);
      setInvitationText("");
      setDraftContext((context) => context + 1);
    }
  }, []);
  const reload = useCallback(async () => {
    const token = requests.capture();
    const v = await api<Bootstrap>("/bootstrap");
    token.assertCurrent();
    const userId = v.user?.id || null;
    if (knownUser.current !== undefined && knownUser.current !== userId) {
      requests.invalidate();
      clearPrivate(Boolean(knownUser.current));
      setBusy(false);
    }
    knownUser.current = userId;
    setData(v);
    return v;
  }, [api, requests, clearPrivate]);
  useEffect(() => {
    requests.activate();
    const token = requests.capture();
    reload()
      .then(async (v) => {
        token.assertCurrent();
        const params = new URLSearchParams(window.location.search),
          id = params.get("order");
        if (params.get("service") === "summary") setProductType("summary");
        if (id) {
          setResumeId(id);
          setPage("order");
          if (!v.user) {
            setLoginIntent("order");
            setLoginOpen(true);
          } else {
            try {
              const result = await api<{ order: Order }>("/orders/" + id);
              token.assertCurrent();
              setOrder(result.order);
            } catch {
              if (!token.isCurrent()) return;
              setError(
                "无法打开订单，请使用下单邮箱登录，或从「我的报告」查看自己的订单。",
              );
            }
          }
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
      .catch((e) => {
        if (token.isCurrent()) setError(e.message);
      });
    return () => {
      requests.dispose();
    };
  }, [api, reload, requests]);
  const orderId = order?.id;
  const polling = shouldPollOrder(order, processingRequest);
  useEffect(() => {
    if (!orderId || !polling) return;
    let cancelled = false;
    const token = requests.capture();
    const timer = setInterval(async () => {
      try {
        token.assertCurrent();
        const result = await api<{ order: Order }>("/orders/" + orderId);
        if (!cancelled && token.isCurrent()) {
          setOrder(result.order);
          setPollError("");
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
        if (!cancelled && token.isCurrent()) setPollError((e as Error).message);
      }
    }, 1800);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [orderId, polling, api, reload, requests]);
  const act = async (fn: (token: RequestToken) => Promise<void>) => {
    const token = requests.capture();
    if (!token.isCurrent()) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await fn(token);
    } catch (e) {
      if (token.isCurrent() && !(e instanceof StaleRequestError)) {
        if (e instanceof RequestError && e.code === "PROGRAMME_UNAVAILABLE") {
          setConfirmOpen(false);
          setUnavailableNotice(e.message);
          reload().catch(() => {});
        } else setError((e as Error).message);
      }
    } finally {
      if (token.isCurrent()) setBusy(false);
    }
  };
  const showSample = (id?: string) =>
    act(async (token) => {
      const result = await api<{ report: Report }>(
        "/sample?programmeId=" +
          encodeURIComponent(id || data?.programmes[0]?.id || ""),
      );
      token.assertCurrent();
      setSample(result.report);
    });
  const openOrder = (o: Order) =>
    act(async (token) => {
      const result = await api<{ order: Order }>("/orders/" + o.id);
      token.assertCurrent();
      setOrder(result.order);
      setResumeId(o.id);
      setPage("order");
      history.replaceState(null, "", "/studio?order=" + o.id);
    });
  const start = (id?: string) => {
    setDismissedUnavailable("");
    setUnavailableNotice("");
    if (id) setSelected(id);
    setPage("new");
    setOrder(null);
    setResumeId("");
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
    act(async (token) => {
      if (
        !targetValid ||
        (productType !== "summary" &&
          !["ps", "cv"].every((kind) =>
            drafts.some((d) => d.material.kind === kind),
          ))
      )
        throw new Error(
          productType === "summary"
            ? "请选择目标项目"
            : "请选择目标项目，并提交 PS 和 CV",
        );
      setConfirmOpen(false);
      setSubmitting(true);
      try {
        let current = (
          await post<{ order: Order }>(
            "/orders",
            activeProgramme
              ? { schoolId, programmeId: activeProgramme.id, productType }
              : activeOption?.catalogueId
                ? {
                    schoolId,
                    catalogueId: activeOption.catalogueId,
                    productType,
                  }
                : {
                    schoolId,
                    programmeName: customProgramme.trim(),
                    productType,
                  },
          )
        ).order;
        token.assertCurrent();
        setOrder(current);
        setPage("order");
        history.replaceState(null, "", "/studio?order=" + current.id);
        const materials =
          productType === "summary"
            ? []
            : submissionDrafts(drafts, invitationText);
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
          token.assertCurrent();
          setOrder(current);
        }
        token.assertCurrent();
        setDrafts([]);
        setInvitationText("");
        setSubmitting(false);
        await reload();
      } finally {
        if (token.isCurrent()) setSubmitting(false);
      }
    });
  const signedIn = async () => {
    requests.invalidate();
    clearPrivate(Boolean(knownUser.current));
    knownUser.current = undefined;
    setData((previous) =>
      previous
        ? { ...previous, user: null, orders: [], nextCursor: null }
        : null,
    );
    const token = requests.capture();
    const b = await reload();
    token.assertCurrent();
    setLoginOpen(false);
    setError("");
    if (loginIntent === "confirm") setConfirmOpen(true);
    if (resumeId && (loginIntent === "order" || page === "order")) {
      setResumeId(resumeId);
      try {
        const r = await api<{ order: Order }>("/orders/" + resumeId);
        token.assertCurrent();
        setOrder(r.order);
        setPage("order");
      } catch (e) {
        if (!token.isCurrent()) return;
        setOrder(null);
        setError(
          e instanceof RequestError && [403, 404].includes(e.status)
            ? "请使用下单邮箱登录，或从「我的报告」查看自己的订单。"
            : (e as Error).message,
        );
      }
    }
    if (!b.user) setError("登录状态未能读取，请重试登录。");
    setLoginIntent(null);
  };
  const logout = async () => {
    requests.invalidate();
    clearPrivate(true);
    setData(null);
    setPage("new");
    setBusy(true);
    setLoggingOut(true);
    setError("");
    try {
      await rawPost("/auth/logout");
      requests.dispose();
      window.location.replace("/studio");
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
      setLoggingOut(false);
      await reload().catch(() => {});
    }
  };
  const requestConfirm = () => {
    try {
      if (isProgrammeUnavailable(activeProgramme)) {
        setUnavailableNotice(programmeUnavailableMessage());
        return;
      }
      if (
        !targetValid ||
        (productType !== "summary" &&
          !["ps", "cv"].every((k) => drafts.some((d) => d.material.kind === k)))
      )
        throw new Error(
          productType === "summary"
            ? "请选择目标项目"
            : "请选择目标项目，并提交 PS 和 CV",
        );
      if (productType !== "summary")
        validateExtraFiles(
          submissionDrafts(drafts, invitationText).map((d) => d.material),
          [],
        );
      if (!data?.user) {
        setLoginIntent("confirm");
        setLoginOpen(true);
      } else setConfirmOpen(true);
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const update = async (result: Promise<{ order: Order }>) => {
    const token = requests.capture();
    const r = await result;
    token.assertCurrent();
    setOrder(r.order);
    await reload();
  };
  const runOrder = async (path: string, body: unknown = {}) => {
    const token = requests.capture();
    setProcessingRequest(true);
    try {
      await update(post(path, body));
    } finally {
      if (token.isCurrent()) setProcessingRequest(false);
    }
  };
  const goList = () => {
    setPage("list");
    setOrder(null);
    setError("");
    history.replaceState(null, "", "/studio?view=reports");
    const token = requests.capture();
    reload().catch((e) => {
      if (token.isCurrent()) setError(e.message);
    });
  };
  const activeSchool = schoolCatalogue.find((s) => s.id === schoolId);
  const schoolProgrammes = programmeOptionsForSchool(
    data?.programmes ?? [],
    activeSchool,
  );
  const activeOption = schoolProgrammes.find((p) => p.id === selected);
  const activeProgramme =
    resolveProgramme(
      data?.programmes ?? [],
      activeSchool,
      selected,
      customProgramme,
    ) ??
    (data?.programmes ?? []).find(
      (p) =>
        activeSchool &&
        matchesProgrammeSchool(p, activeSchool) &&
        normalizeProgrammeTitle(p.name) ===
          normalizeProgrammeTitle(
            activeOption?.name || findCatalogueEntry(selected)?.name || "",
          ),
    );
  const selectedUnavailable = isProgrammeUnavailable(activeProgramme);
  const selectedUnavailableMessage = programmeUnavailableMessage();
  const unavailableSelectionKey =
    selected +
    ":" +
    (activeProgramme?.unavailability?.checkedAt ||
      activeProgramme?.status ||
      "");
  const displayedUnavailableNotice =
    unavailableNotice ||
    (page === "new" &&
    selectedUnavailable &&
    dismissedUnavailable !== unavailableSelectionKey
      ? selectedUnavailableMessage
      : "");
  const dismissUnavailable = () => {
    setUnavailableNotice("");
    setDismissedUnavailable(unavailableSelectionKey);
  };
  const targetName =
    activeProgramme?.name ||
    activeOption?.name ||
    (selected === "other" ? customProgramme.trim() : "");
  const targetValid = Boolean(
    activeSchool && targetName && targetName.length <= 200,
  );
  const servicePrice =
    productType === "summary"
      ? (data?.settings.summaryPrice ?? 19.9)
      : (data?.settings.price ?? 99);
  const returnParams = new URLSearchParams();
  if (productType === "summary") returnParams.set("service", "summary");
  if (schoolId) returnParams.set("school", schoolId);
  if (selected) returnParams.set("programme", selected);
  if (selected === "other" && customProgramme.trim())
    returnParams.set("name", customProgramme.trim());
  const loginHref =
    "/signin-with-chatgpt?return_to=" +
    encodeURIComponent(
      page === "order" && resumeId
        ? "/studio?order=" + encodeURIComponent(resumeId)
        : "/studio" + (returnParams.size ? "?" + returnParams.toString() : ""),
    );
  return (
    <div className="prepare-app">
      <header className="site-header prepare-header">
        <Brand />
        <div className="header-actions">
          {data?.user ? (
            <>
              <span className="prepare-user">{data.user.name}</span>
              {data.settings.authMode === "site" ? (
                <a
                  className="signout"
                  aria-label="退出登录"
                  href="/signout-with-chatgpt?return_to=/studio"
                  target="_top"
                  onClick={() => {
                    requests.invalidate();
                    clearPrivate(true);
                    setData(null);
                  }}
                >
                  <LogOut size={16} />
                </a>
              ) : (
                <button
                  className="signout icon-btn"
                  aria-label="退出登录"
                  onClick={logout}
                >
                  <LogOut size={16} />
                </button>
              )}
            </>
          ) : data?.settings.authMode === "site" ? (
            <a className="text-link" href={loginHref} target="_top">
              登录
            </a>
          ) : (
            <button
              className="text-link"
              disabled={loggingOut}
              onClick={() => setLoginOpen(true)}
            >
              登录
            </button>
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
              我的报告
            </button>
          )}
        </nav>
        {data?.settings.alipayEnvironment === "sandbox" && (
          <Notice>当前为测试环境，不会扣除真实款项。</Notice>
        )}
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
            <section className="paper">
              <h2>只想了解项目往年怎么面？</h2>
              <p className="body-copy">
                选择「项目面经汇总」，无需上传个人材料。先了解面试流程，再按实际题型阅读历史问题和相关帖子来源，支持
                Word 和 PDF 下载。¥
                {(data.settings.summaryPrice ?? 19.9).toFixed(2)} / 项目。
              </p>
              <Button
                variant="secondary"
                onClick={() => {
                  setProductType("summary");
                  start();
                }}
              >
                获取项目面经汇总
              </Button>
            </section>
            <div className="prepare-heading">
              <h1>一份可以直接拿来练习的报告。</h1>
              <p>
                沿用项目面经的完整题目，结合你的材料，在每道题下直接给出回答。
              </p>
            </div>
            <div className="paper report-contents">
              {[
                [
                  "面试流程情况",
                  "用一页了解面试形式、主要环节和笔试情况；有面试邀请时优先采用邀请中的安排。",
                ],
                [
                  "按题型整理的完整问题",
                  "分类根据该专业实际面经归纳，逐题呈现历史问题。",
                ],
                [
                  "逐题中英文回答",
                  "个人经历和动机题结合你的真实背景，通常提供可口述1–2分钟的双语回答；知识题直接讲清原理。",
                ],
                [
                  "讨论与辩论思路",
                  "遇到讨论或辩论任务，按论点、论据、反方回应和结论展开，提供约5分钟的分点思路与英文表达。",
                ],
                [
                  "笔试题目与解答",
                  "有笔试的项目单列笔试部分，纳入已核实的全部题目；定制版补充推导步骤或代码解答。",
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
                查看面经总结示例
              </Button>
              <Button onClick={() => start()}>
                填写我的信息
                <ArrowRight size={16} />
              </Button>
            </div>
            <p className="prepare-footnote">
              示例展示项目面经总结的完整结构；定制版会在每道题下增加对应的双语回答或讨论思路。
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
            {data.user ? (
              <OrderHistory
                key={data.user.id}
                initial={{
                  orders: data.orders,
                  nextCursor: data.nextCursor || null,
                }}
                onOpen={openOrder}
                onNew={() => start()}
              />
            ) : (
              <Empty
                title="登录查看我的报告"
                description="请使用下单邮箱登录。"
                action={
                  data.settings.authMode === "site" ? (
                    <a
                      className="btn btn-primary"
                      href={loginHref}
                      target="_top"
                    >
                      登录
                    </a>
                  ) : (
                    <Button onClick={() => setLoginOpen(true)}>登录</Button>
                  )
                }
              />
            )}
          </section>
        ) : page === "new" ? (
          <section>
            <div className="prepare-heading">
              <h1>准备你的下一场面试。</h1>
              <p>
                选择项目，获取历史面经汇总，或结合个人材料生成专属准备报告。
              </p>
            </div>
            <div className="paper preparation-form" key={draftContext}>
              <fieldset className="service-options">
                <legend>选择服务</legend>
                {(
                  [
                    [
                      "summary",
                      "项目面经汇总",
                      "面试流程、按题型整理的历史问题与来源链接，无需上传材料",
                      data.settings.summaryPrice ?? 19.9,
                    ],
                    [
                      "personalized",
                      "定制面试准备",
                      "上传 PS 和 CV，在每道题下获得对应的双语回答或讨论思路",
                      data.settings.price,
                    ],
                  ] as const
                ).map(([value, title, description, price]) => (
                  <label
                    key={value}
                    className={`service-option ${productType === value ? "selected" : ""}`}
                  >
                    <input
                      type="radio"
                      name="service"
                      value={value}
                      checked={productType === value}
                      disabled={busy}
                      onChange={() => {
                        setProductType(value);
                        setError("");
                      }}
                    />
                    <span>
                      <strong>{title}</strong>
                      <small>{description}</small>
                    </span>
                    <b>¥{price.toFixed(2)}</b>
                  </label>
                ))}
              </fieldset>
              <SchoolPicker
                school={activeSchool}
                disabled={busy}
                onChange={(school) => {
                  if (school?.id !== schoolId) {
                    setSchoolId(school?.id || "");
                    setSelected("");
                    setCustomProgramme("");
                    setUnavailableNotice("");
                    setDismissedUnavailable("");
                  }
                }}
              />
              <ProgrammePicker
                key={schoolId}
                options={schoolProgrammes}
                value={selected}
                onChange={(id) => {
                  setSelected(id);
                  setUnavailableNotice("");
                  setDismissedUnavailable("");
                }}
                disabled={busy}
                hasSchool={Boolean(activeSchool)}
              />
              {selectedUnavailable && (
                <Notice error>{selectedUnavailableMessage}</Notice>
              )}
              {selected === "other" && (
                <label className="field custom-programme-field">
                  专业完整名称
                  <input
                    value={customProgramme}
                    maxLength={200}
                    disabled={busy}
                    onChange={(e) => {
                      setCustomProgramme(e.target.value);
                      setDismissedUnavailable("");
                    }}
                    placeholder="例如：MSc in Business Analytics，以申请项目全称为准"
                  />
                </label>
              )}
              {productType !== "summary" && (
                <>
                  <div className="form-material-title">
                    <h2>申请材料</h2>
                    <span>PDF、DOCX 或文本 · 每份不超过10 MB</span>
                  </div>
                  {!data.user && (
                    <p className="form-signin-note">
                      可以先添加材料，继续时登录。未提交的内容仅保留在当前页面。
                    </p>
                  )}
                  <div className="material-upload-grid">
                    {(["ps", "cv"] as const).map((kind) => (
                      <MaterialUpload
                        key={kind}
                        kind={kind}
                        order={{ materials: drafts.map((d) => d.material) }}
                        pending
                        disabled={busy}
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
                    disabled={busy}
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
                      disabled={busy}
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
                </>
              )}
              <div className="prepare-submit">
                <div>
                  <strong>
                    ¥{servicePrice.toFixed(2)} <span>/ 项目</span>
                  </strong>
                  {data.settings.alipayEnvironment === "sandbox" && (
                    <small>测试付款，不会扣除真实款项</small>
                  )}
                  {data.settings.paymentMode === "test" && (
                    <small>仅测试生成，不会扣款</small>
                  )}
                </div>
                {selectedUnavailable ? (
                  <Button disabled>该专业暂不支持购买</Button>
                ) : data.settings.authMode === "site" && !data.user ? (
                  <a className="btn btn-primary" href={loginHref} target="_top">
                    登录并继续
                  </a>
                ) : (
                  <Button disabled={busy} onClick={requestConfirm}>
                    {productType === "summary"
                      ? "确认项目，获取面经汇总"
                      : "确认项目与材料"}
                    <ArrowRight size={17} />
                  </Button>
                )}
              </div>
              <p className="prepare-footnote">
                {productType === "summary"
                  ? "付款后交付所选项目的历史面经汇总，不含个人分析与定制回答。"
                  : "请先移除联系方式、证件号等敏感信息。确认付款后才读取和分析材料。"}
              </p>
            </div>
          </section>
        ) : submitting ||
          (processingRequest && order?.paymentStatus === "unpaid") ? (
          <Busy
            text={
              submitting
                ? productType === "summary"
                  ? "正在创建面经汇总订单…"
                  : "正在提交你的申请材料…"
                : "正在确认付款并开始读取材料…"
            }
          />
        ) : order ? (
          <>
            {pollError && (
              <Notice error>
                状态暂未更新，已保留当前内容。
                <button
                  className="text-link"
                  onClick={() =>
                    act(async (token) => {
                      const r = await api<{ order: Order }>(
                        "/orders/" + order.id,
                      );
                      token.assertCurrent();
                      setOrder(r.order);
                      setPollError("");
                    })
                  }
                >
                  重新加载
                </button>
              </Notice>
            )}
            {order.status === "delivered" && order.report ? (
              <>
                <div className="order-meta-row">
                  <button className="text-link" onClick={goList}>
                    返回我的报告
                  </button>
                  <div className="flex-actions">
                    <Tag>
                      {order.productType === "summary"
                        ? "项目面经汇总"
                        : "定制面试准备"}
                      {order.testMode ? " · 测试订单" : ""}
                    </Tag>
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
                            act(async (token) => {
                              const result = await api<{ report: Report }>(
                                `/orders/${order.id}/report?version=${r.version}`,
                              );
                              token.assertCurrent();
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
                  {order.productType !== "summary" && (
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
                  )}
                  <Button variant="ghost" onClick={() => setModal("delete")}>
                    <Trash2 size={15} />
                    {order.productType === "summary"
                      ? "删除汇总报告"
                      : "删除个人资料与报告"}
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
                  <Status
                    value={
                      needsMaterialReview(order)
                        ? "material_review"
                        : order.status
                    }
                  />
                </div>
                {needsMaterialReview(order) ? (
                  <MaterialReview
                    key={`${order.id}:${order.materialVersion}`}
                    order={order}
                    busy={busy}
                    onConfirm={(input) =>
                      act(() =>
                        update(
                          post(`/orders/${order.id}/material-review`, input),
                        ),
                      )
                    }
                  />
                ) : order.productType === "summary" &&
                  ["draft", "unpaid"].includes(order.status) ? (
                  <section className="checkout-card paper summary-checkout">
                    <p className="body-copy">
                      {order.school} · {order.programmeName}
                    </p>
                    <PaymentCheckout
                      key={order.id}
                      order={order}
                      settings={data.settings}
                      programmeStatus={
                        data.programmes.find((p) => p.id === order.programmeId)
                          ?.status
                      }
                      onUpdate={(next) => {
                        if (renderedRequest.isCurrent()) setOrder(next);
                      }}
                      onContact={() => {
                        setFormText("");
                        setModal("feedback");
                      }}
                      onNew={() => start()}
                    />
                  </section>
                ) : ["draft", "unpaid"].includes(order.status) ||
                  (needsMaterialInput(order) &&
                    !canRecoverMaterialPreview(order)) ? (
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
                              act(async (token) => {
                                validateExtraFiles(order.materials, files);
                                for (const file of files) {
                                  token.assertCurrent();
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
                      {data.settings.paymentMethods?.includes("test") && (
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
                        <Notice error>
                          {order.job.errorCode === "MATERIAL_EXPIRED"
                            ? "部分材料已过保存期限，请删除过期材料后重新上传。"
                            : studentErrorMessage(
                                order.job.errorCode,
                                order.job.error,
                                422,
                              )}
                        </Notice>
                      )}
                    </div>
                    <aside className="checkout-card paper">
                      {["paid", "test_paid"].includes(order.paymentStatus) ? (
                        <>
                          <Tag tone="green">已付款，无需重复支付</Tag>
                          <p className="small-copy">
                            请替换缺失或过期的材料后继续。此前报告仍保留。
                          </p>
                          <Button
                            className="full-width"
                            disabled={
                              busy ||
                              !["ps", "cv"].every((k) =>
                                order.materials.some(
                                  (m) => m.kind === k && !m.expiredAt,
                                ),
                              ) ||
                              order.materials.some((m) => Boolean(m.expiredAt))
                            }
                            onClick={() =>
                              act(() => runOrder(`/orders/${order.id}/process`))
                            }
                          >
                            材料已补齐，继续准备
                          </Button>
                          <button
                            className="text-link mt"
                            onClick={() => {
                              setFormText("");
                              setModal("refund");
                            }}
                          >
                            联系客服
                          </button>
                        </>
                      ) : (
                        <PaymentCheckout
                          key={order.id}
                          order={order}
                          settings={data.settings}
                          programmeStatus={
                            data.programmes.find(
                              (p) => p.id === order.programmeId,
                            )?.status
                          }
                          onUpdate={(next) => {
                            if (renderedRequest.isCurrent()) setOrder(next);
                          }}
                          onContact={() => {
                            setFormText("");
                            setModal("feedback");
                          }}
                          onNew={() => start()}
                        />
                      )}
                    </aside>
                  </div>
                ) : (
                  <Processing
                    order={order}
                    busy={busy}
                    onRefresh={() =>
                      act(async (token) => {
                        const r = await api<{ order: Order }>(
                          "/orders/" + order.id,
                        );
                        token.assertCurrent();
                        setOrder(r.order);
                      })
                    }
                    onContact={() => {
                      setFormText("");
                      setModal(
                        ["paid", "test_paid"].includes(order.paymentStatus)
                          ? "refund"
                          : "feedback",
                      );
                    }}
                    onRetry={() =>
                      act(() => runOrder(`/orders/${order.id}/process`))
                    }
                    onReview={() =>
                      act(() =>
                        update(
                          post(`/orders/${order.id}/material-preview`, {
                            version: order.materialVersion,
                          }),
                        ),
                      )
                    }
                    onNew={() => start()}
                  />
                )}
              </>
            )}
            {order.status !== "delivered" &&
              order.report &&
              ["paid", "test_paid"].includes(order.paymentStatus) && (
                <details className="paper mt">
                  <summary>查看已交付报告与历史版本</summary>
                  <div className="flex-actions mt">
                    {(order.reports || [order.report]).map((r) => (
                      <Button
                        key={r.id}
                        variant="secondary"
                        onClick={() =>
                          act(async (token) => {
                            const v = await api<{ report: Report }>(
                              `/orders/${order.id}/report?version=${r.version}`,
                            );
                            token.assertCurrent();
                            setOrder({ ...order, report: v.report });
                          })
                        }
                      >
                        报告 V{r.version}
                      </Button>
                    ))}
                  </div>
                  <ReportView report={order.report} orderId={order.id} />
                </details>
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
                    {studentRefundNote(r) && <p>{studentRefundNote(r)}</p>}
                    <small>
                      {fmt(r.createdAt)}
                      {order.paymentStatus.startsWith("test_")
                        ? " · 测试订单，未发生真实资金收退"
                        : ""}
                    </small>
                  </div>
                ))}
              </section>
            )}
          </>
        ) : page === "order" ? (
          <Empty
            title="登录后查看订单"
            description="请使用下单邮箱登录，或返回我的报告查找订单。"
            action={
              data?.settings.authMode === "site" ? (
                <a className="btn btn-primary" href={loginHref} target="_top">
                  登录查看订单
                </a>
              ) : (
                <Button
                  onClick={() => {
                    setLoginIntent("order");
                    setLoginOpen(true);
                  }}
                >
                  使用下单邮箱登录
                </Button>
              )
            }
          />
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
        <a href="/terms" target="_blank" rel="noreferrer">
          服务说明
        </a>
        <a href="/privacy" target="_blank" rel="noreferrer">
          隐私说明
        </a>
        {data?.user?.isAdmin && <a href="/admin">管理后台</a>}
      </footer>
      {displayedUnavailableNotice && (
        <Modal title="该专业暂不支持购买" onClose={dismissUnavailable}>
          <p className="body-copy">{displayedUnavailableNotice}</p>
          <div className="modal-actions">
            <Button onClick={dismissUnavailable}>我知道了</Button>
          </div>
        </Modal>
      )}
      {confirmOpen &&
        data &&
        !selectedUnavailable &&
        !displayedUnavailableNotice && (
          <Modal
            title={
              productType === "summary" ? "确认项目面经汇总" : "确认项目与材料"
            }
            error={error}
            onClose={() => setConfirmOpen(false)}
          >
            <div className="confirm-programme">
              <span>{activeSchool?.nameZh}</span>
              <h3>{targetName}</h3>
              <p>
                {productType === "summary"
                  ? "项目面经汇总，无需材料"
                  : `${drafts.length + (invitationText.trim() ? 1 : 0)} 份材料`}{" "}
                · ¥{servicePrice.toFixed(2)} / 项目
              </p>
            </div>
            <p className="body-copy">
              {productType === "summary"
                ? "确认后进入付款选择。付款确认后整理该项目的面经概览、历史题目、考察意图和来源链接，可从「我的报告」查看。不含个人材料分析与定制回答。"
                : "确认后保存订单与材料，并进入付款选择。付款后先解析材料，待你核对正文后再生成报告，报告可从「我的报告」查看。"}
            </p>
            <div className="modal-actions">
              <Button variant="secondary" onClick={() => setConfirmOpen(false)}>
                返回修改
              </Button>
              <Button disabled={busy} onClick={create}>
                确认并进入付款
                <ArrowRight size={16} />
              </Button>
            </div>
          </Modal>
        )}
      {loginOpen && data && data.settings.authMode !== "site" && (
        <EmailLogin
          settings={data.settings}
          onClose={() => {
            setLoginOpen(false);
            setLoginIntent(null);
          }}
          onSuccess={async () => {
            if (renderedRequest.isCurrent()) await signedIn();
          }}
        />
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
                ? "联系客服 / 申请退款"
                : modal === "delete"
                  ? order?.productType === "summary"
                    ? "删除面经汇总报告"
                    : "删除个人资料与报告"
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
                {order?.productType === "summary"
                  ? "将删除本订单的汇总报告，必要订单及支付记录会保留。此操作完成后不能恢复已删除的内容。"
                  : "将删除本订单的个人材料、解析结果和报告，必要订单及支付记录会保留。此操作完成后不能恢复已删除的内容。"}
              </p>
              <div className="modal-actions">
                <Button variant="secondary" onClick={() => setModal(null)}>
                  保留资料
                </Button>
                <Button
                  variant="danger"
                  disabled={busy}
                  onClick={() =>
                    act(async (token) => {
                      await api(`/orders/${order!.id}`, { method: "DELETE" });
                      token.assertCurrent();
                      setModal(null);
                      goList();
                      setMessage(
                        order?.productType === "summary"
                          ? "面经汇总报告已删除"
                          : "个人资料与报告已删除",
                      );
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
                项目面经汇总无需上传材料，付款后整理交付；定制准备在付款后先解析材料，核对正文后生成报告。历史面经不保证覆盖本次问题。
              </Notice>
              <h3 className="mt">联系客服</h3>
              <p className="body-copy">
                {data?.settings.contact?.replace(/运营者/g, "客服") ||
                  "登录后可从订单提交问题，我们会尽快处理。"}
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
                  act(async (token) => {
                    if (!data?.user) throw new Error("请先登录后提交需求");
                    await post("/feedback", {
                      type: "programme_request",
                      message: formText,
                    });
                    token.assertCurrent();
                    setModal(null);
                    setMessage("需求已提交，我们会尽快处理。");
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
                  ? "请说明退款原因。提交后可在订单中查看进度，退款到账以支付渠道确认为准。"
                  : "请说明需要纠正的事实、题目或表达，处理结果会显示在订单中。"}
              </p>
              {data?.settings.contact && (
                <p className="contact-line">
                  联系方式：{data.settings.contact.replace(/运营者/g, "客服")}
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
                  act(async (token) => {
                    await update(
                      post(
                        `/orders/${order!.id}/${modal === "refund" ? "refund" : "feedback"}`,
                        modal === "refund"
                          ? { reason: formText }
                          : { type: "correction", message: formText },
                      ),
                    );
                    token.assertCurrent();
                    setModal(null);
                    setMessage(
                      modal === "refund"
                        ? "申请已提交，可在订单中查看处理进度。"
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
                  {m.expiredAt
                    ? "材料已过期，请删除后重新上传"
                    : pending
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
  onRetry,
  onReview,
  onNew,
}: {
  order: Order;
  busy: boolean;
  onRefresh: () => void;
  onContact: () => void;
  onRetry: () => void;
  onReview: () => void;
  onNew: () => void;
}) {
  const summaryOnly = order.productType === "summary";
  const stages = summaryOnly
    ? ["knowledge", "generate", "check", "done"]
    : ["parse", "review", "knowledge", "generate", "check", "done"];
  const current = stages.indexOf(
    order.job?.stage || (summaryOnly ? "knowledge" : "parse"),
  );
  const waiting = isKnowledgeWaiting(order);
  const working =
    ["paid", "processing", "waiting_knowledge"].includes(order.status) ||
    waiting;
  const terminal = ["cancelled", "refunded"].includes(order.status);
  const latestRefund = order.refunds?.[0];
  const refunding = order.status === "refunding";
  const title = waiting
    ? "项目资料正在准备"
    : refunding
      ? "付款与退款处理中"
      : order.status === "refunded"
        ? "本次退款已确认"
        : order.status === "cancelled"
          ? "本次准备已取消"
          : working
            ? summaryOnly
              ? "正在整理项目面经汇总。"
              : "正在把经历，整理成好回答。"
            : "报告暂未完成";
  const description = waiting
    ? "正在整理该项目的面试资料，完成后会继续准备报告。"
    : refunding
      ? latestRefund?.status === "failed"
        ? "退款尚未成功，请联系客服核对。准备工作已暂停。"
        : latestRefund?.status === "processing"
          ? "退款仍在支付渠道处理中，尚未确认退回。准备工作已暂停。"
          : "退款申请正在处理，到账后会更新订单状态。"
      : order.status === "refunded"
        ? order.paymentStatus === "test_refunded"
          ? "测试退款已完成，未发生真实资金收退。"
          : "支付渠道已确认退款。"
        : order.status === "cancelled"
          ? "如有未确认的付款，请联系客服核对。"
          : working
            ? "可以离开页面，稍后从「我的报告」查看。"
            : canRetryOrder(order)
              ? "暂未完成报告，可重新生成，或联系客服。"
              : "暂时无法继续准备，请通过订单联系客服。";
  return (
    <section className="paper processing-paper">
      <div className="processing-illustration">
        <BookOpen size={43} strokeWidth={1} />
        {working && (
          <span className="processing-spark">
            <Sparkles size={18} />
          </span>
        )}
      </div>
      <Tag tone="green">
        {order.paymentStatus.startsWith("test_")
          ? "测试订单 · 不涉及真实扣款"
          : summaryOnly
            ? "项目面经汇总"
            : "个人准备报告"}
      </Tag>
      <h2>{title}</h2>
      <p className="muted" role="status">
        {description}
      </p>
      {working && (
        <div className="processing-stages" aria-label="准备阶段">
          {stages.map((stage, i) => (
            <div
              className={i < current ? "done" : i === current ? "active" : ""}
              key={stage}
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
              {summaryOnly && stage === "generate"
                ? "整理面经汇总"
                : stageText[stage]}
            </div>
          ))}
        </div>
      )}
      {!working && !terminal && !refunding && order.job?.errorCode && (
        <Notice error>
          {["TOKEN_BUDGET", "ORDER_TOKEN_BUDGET", "RETRY_BUDGET"].includes(
            order.job.errorCode,
          )
            ? "报告暂时无法完成，请联系客服处理。"
            : order.job.errorCode.includes("KNOWLEDGE")
              ? "该专业的面经暂时无法完成准备，请联系客服处理订单。"
              : "报告暂时无法完成，请稍后重试或联系客服。"}
        </Notice>
      )}
      <div className="flex-actions center">
        <Button variant="secondary" disabled={busy} onClick={onRefresh}>
          <RefreshCw size={15} />
          刷新状态
        </Button>
        {canRetryOrder(order) && (
          <Button disabled={busy} onClick={onRetry}>
            重新生成
          </Button>
        )}
        {canRecoverMaterialPreview(order) && (
          <Button disabled={busy} onClick={onReview}>
            查看并核对材料
          </Button>
        )}
        <Button variant="ghost" onClick={onContact}>
          联系客服
        </Button>
        {terminal && <Button onClick={onNew}>新建准备</Button>}
      </div>
    </section>
  );
}
