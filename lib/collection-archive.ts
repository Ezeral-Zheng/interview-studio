import { ApiError } from "./core";
import { now, uid, type Store } from "./store";

export type PostDecision = {
  stage: "capture" | "keywords" | "attribution" | "curation" | "review";
  status: "pending" | "included" | "excluded" | "review";
  code: string;
  reason: string;
};
export type ArchivedPost = {
  id: string;
  title: string;
  url: string;
  content?: string;
  requestId?: string;
  capturedAt?: string;
  imageCount?: number;
  skippedImages?: number[];
  decision: PostDecision;
  history: (PostDecision & { at: string })[];
};

export class CollectionArchive {
  readonly store: Store;
  readonly runId: string;
  constructor(store: Store, runId: string) {
    this.store = store;
    this.runId = runId;
  }

  async start(programmeId: string, actor: string, imageMode: string) {
    const metadata = { actor, imageMode, policy: "archive-before-filter-v1" };
    await this.store.run(
      "INSERT OR IGNORE INTO collection_runs(id,programme_id,status,created_at,data) VALUES(?,?,'running',?,?)",
      this.runId,
      programmeId,
      now(),
      JSON.stringify(metadata),
    );
    const owner = await this.store.first<{
      programme_id: string;
      status: string;
    }>(
      "SELECT programme_id,status FROM collection_runs WHERE id=?",
      this.runId,
    );
    if (owner?.programme_id !== programmeId || owner.status !== "running")
      throw new ApiError(
        409,
        "COLLECTION_KEY_CONFLICT",
        "采集批次归属或状态不匹配，不能写入其他批次",
      );
    try {
      await this.store.env.BUCKET!.put(
        `collection-archive/${this.runId}/run.json`,
        JSON.stringify({
          ...metadata,
          programmeId,
          runId: this.runId,
          createdAt: now(),
        }),
      );
    } catch {
      await this.finish("failed", {
        errorCode: "COLLECTION_ARCHIVE_WRITE_FAILED",
        requests: 0,
      });
      await this.store.run(
        "UPDATE collections SET status='failed',data=json_patch(data,?) WHERE programme_id=? AND json_extract(data,'$.runId')=?",
        JSON.stringify({
          code: "COLLECTION_ARCHIVE_WRITE_FAILED",
          requests: 0,
        }),
        programmeId,
        this.runId,
      );
      throw new ApiError(
        503,
        "COLLECTION_ARCHIVE_WRITE_FAILED",
        "原始资料存储检查失败，未调用收费采集接口",
      );
    }
  }

  async beginRequest(
    sequence: number,
    endpoint: string,
    params: Record<string, string>,
  ) {
    const id = uid();
    await this.store.run(
      "INSERT INTO collection_requests(id,run_id,sequence,status,data) VALUES(?,?,?,'started',?)",
      id,
      this.runId,
      sequence,
      JSON.stringify({ endpoint, params, startedAt: now() }),
    );
    return id;
  }

  async requestFailure(id: string, code: string) {
    await this.store.run(
      "UPDATE collection_requests SET status='failed',data=json_patch(data,?) WHERE id=? AND run_id=?",
      JSON.stringify({ errorCode: code, finishedAt: now() }),
      id,
      this.runId,
    );
  }

  async captureResponse(id: string, response: Response) {
    // Never persist request headers. Response bodies stay in the private bucket.
    // Redact only an echoed service credential; preserve source text and media URLs.
    const received = await response.text();
    const secret = this.store.env.TIKHUB_API_KEY;
    const raw = secret
      ? received.replaceAll(secret, "[credential-redacted]")
      : received;
    let payload: Record<string, unknown> | undefined;
    try {
      payload = JSON.parse(raw);
    } catch {
      /* Archive malformed responses too. */
    }
    const rawKey = `collection-archive/${this.runId}/responses/${id}.txt`;
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(raw),
    );
    const data = {
      receivedAt: now(),
      httpStatus: response.status,
      rawKey,
      providerRequestId:
        typeof payload?.request_id === "string"
          ? payload.request_id
          : undefined,
      cacheUrl:
        typeof payload?.cache_url === "string" ? payload.cache_url : undefined,
      sha256: Array.from(new Uint8Array(digest), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join(""),
      credentialRedacted: raw !== received,
    };
    // Keep the upstream recovery identifiers even if object storage fails.
    await this.store.run(
      "UPDATE collection_requests SET data=json_patch(data,?) WHERE id=? AND run_id=?",
      JSON.stringify(data),
      id,
      this.runId,
    );
    try {
      await this.store.env.BUCKET!.put(rawKey, raw);
    } catch {
      await this.requestFailure(id, "COLLECTION_ARCHIVE_WRITE_FAILED");
      throw new ApiError(
        503,
        "COLLECTION_ARCHIVE_WRITE_FAILED",
        "原始响应存档失败，已停止后续收费请求，请核查已保存的请求编号",
      );
    }
    await this.store.run(
      "UPDATE collection_requests SET status='archived' WHERE id=? AND run_id=?",
      id,
      this.runId,
    );
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      await this.requestFailure(id, "COLLECTION_RESPONSE_INVALID");
      throw new ApiError(
        502,
        "COLLECTION_RESPONSE_INVALID",
        "原始响应已保存，但返回内容无法解析，不自动重复请求",
      );
    }
    return payload;
  }

  async register(id: string, title: string) {
    const decision: PostDecision = {
      stage: "capture",
      status: "pending",
      code: "DETAIL_NOT_READ",
      reason: "已列入候选，尚未读取详情",
    };
    await this.store.run(
      "INSERT OR IGNORE INTO collection_posts(run_id,note_id,data) VALUES(?,?,?)",
      this.runId,
      id,
      JSON.stringify({
        id,
        title,
        url: "https://www.xiaohongshu.com/explore/" + id,
        decision,
        history: [{ ...decision, at: now() }],
      }),
    );
  }

  async patchPost(id: string, patch: Partial<ArchivedPost>) {
    await this.store.run(
      "UPDATE collection_posts SET data=json_patch(data,?) WHERE run_id=? AND note_id=?",
      JSON.stringify(patch),
      this.runId,
      id,
    );
  }

  async decide(id: string, decision: PostDecision) {
    await this.store.run(
      "UPDATE collection_posts SET data=json_set(data,'$.decision',json(?),'$.history[#]',json(?)) WHERE run_id=? AND note_id=?",
      JSON.stringify(decision),
      JSON.stringify({ ...decision, at: now() }),
      this.runId,
      id,
    );
  }

  async finish(status: string, data: Record<string, unknown>) {
    await this.store.run(
      "UPDATE collection_runs SET status=?,data=json_patch(data,?) WHERE id=? AND status='running'",
      status,
      JSON.stringify({ ...data, finishedAt: now() }),
      this.runId,
    );
  }
}

export async function readCollectionArchive(store: Store, runId: string) {
  const run = await store.first<{
    id: string;
    programme_id: string;
    status: string;
    created_at: string;
    data: string;
  }>("SELECT * FROM collection_runs WHERE id=?", runId);
  if (!run)
    throw new ApiError(404, "COLLECTION_RUN_NOT_FOUND", "采集批次不存在");
  const requests = await store.all<{
    id: string;
    sequence: number;
    status: string;
    data: string;
  }>(
    "SELECT * FROM collection_requests WHERE run_id=? ORDER BY sequence",
    runId,
  );
  const posts = await store.all<{ data: string }>(
    "SELECT data FROM collection_posts WHERE run_id=? ORDER BY rowid",
    runId,
  );
  return {
    run: {
      id: run.id,
      programmeId: run.programme_id,
      status: run.status,
      createdAt: run.created_at,
      ...JSON.parse(run.data),
    },
    requests: requests.map((r) => ({
      id: r.id,
      sequence: r.sequence,
      status: r.status,
      ...JSON.parse(r.data),
    })),
    posts: posts.map((p) => JSON.parse(p.data) as ArchivedPost),
  };
}
