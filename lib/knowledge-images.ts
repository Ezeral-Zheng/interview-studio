import { taskHeartbeat } from "./task-heartbeat";
import { ApiError } from "./core";
import { now, uid, type Store } from "./store";
import type { Programme, Source } from "./types";
import { imageReadComplete } from "./post-image-status";
import { resumePostImages, savePostImageManifest } from "./post-images";
import { assessCollectedKnowledge } from "./collection";

export async function resumeProgrammeImages(
  store: Store,
  input: Programme,
  options: {
    fetcher?: typeof fetch;
    parse?: (bytes: Uint8Array, index: number) => Promise<string>;
    fence?: () => Promise<unknown>;
    forceRetry?: boolean;
    manifests?: Map<string, (string | undefined)[]>;
  } = {},
) {
  if (!store.env.BUCKET)
    throw new ApiError(503, "STORAGE_UNAVAILABLE", "图片存储尚未配置");
  const token = uid();
  await options.fence?.();
  const claim = await store.run(
    "UPDATE collections SET data=json_set(data,'$.imageLeaseToken',?,'$.imageLeaseUntil',?) WHERE programme_id=? AND status='completed' AND COALESCE(json_extract(data,'$.imageLeaseUntil'),0)<=?",
    token,
    Date.now() + 180000,
    input.id,
    Date.now(),
  );
  if (!claim.meta.changes)
    throw new ApiError(
      202,
      "KNOWLEDGE_IMAGES_WAITING",
      "该专业图片正在补读，复用现有任务，不重复提交",
    );
  const heartbeat = taskHeartbeat(async () => {
    await options.fence?.();
    if (
      !(
        await store.run(
          "UPDATE collections SET data=json_set(data,'$.imageLeaseUntil',?) WHERE programme_id=? AND status='completed' AND json_extract(data,'$.imageLeaseToken')=? AND json_extract(data,'$.imageLeaseUntil')>?",
          Date.now() + 180000,
          input.id,
          token,
          Date.now(),
        )
      ).meta.changes
    )
      throw new ApiError(409, "LEASE_LOST", "图片恢复任务的租约已失效");
    const current = await store.programme(input.id);
    if (["paused", "unavailable"].includes(current.status))
      throw new ApiError(409, "PROCESS_STOPPED", "项目已停止，不再读取图片");
  });
  const fence = heartbeat.check;
  try {
    const programme = await store.programme(input.id);
    if (programme.version !== input.version)
      throw new ApiError(
        409,
        "PROGRAMME_CHANGED",
        "项目资料版本已变化，请刷新后恢复",
      );
    for (const [noteId, urls] of options.manifests ?? []) {
      const source = programme.sources?.find((s) => s.id === "xhs-" + noteId);
      if (!source?.images || source.images.length !== urls.length)
        throw new ApiError(
          400,
          "INVALID_IMAGE_MANIFEST",
          "原图序号与原帖记录不一致",
        );
      await savePostImageManifest(store.env, noteId, urls, fence);
    }
    const row = await store.first<{ data: string }>(
      "SELECT data FROM collections WHERE programme_id=?",
      input.id,
    );
    const collection = JSON.parse(row!.data) as {
      pendingImageNoteIds?: string[];
    };
    const pending = new Set([
      ...(collection.pendingImageNoteIds ?? []),
      ...(programme.sources ?? [])
        .filter((source) =>
          source.images?.some((image) => !imageReadComplete(image)),
        )
        .map((source) => source.id.replace(/^xhs-/, "")),
    ]);
    const remaining = new Set(pending);
    const sources = [...(programme.sources ?? [])];
    let retryable = false;
    let changed = false;
    let missingSource: ApiError | undefined;
    for (const noteId of pending) {
      await fence();
      let images;
      try {
        images = await resumePostImages({
          env: store.env,
          noteId,
          fetcher: options.fetcher,
          parse: options.parse,
          fence,
          forceRetry: options.forceRetry,
          expectedCount: sources.find((source) => source.id === "xhs-" + noteId)
            ?.images?.length,
        });
      } catch (error) {
        if (
          error instanceof ApiError &&
          error.code === "KNOWLEDGE_IMAGE_SOURCE_MISSING"
        ) {
          missingSource = error;
          continue;
        }
        throw error;
      }
      const index = sources.findIndex(
        (source) => source.id === "xhs-" + noteId,
      );
      let source = sources[index];
      if (source?.images && source.images.length !== images.length)
        throw new ApiError(
          422,
          "KNOWLEDGE_IMAGE_SOURCE_CHANGED",
          "原帖图片数量与原记录不同，不能按旧序号关联；需要核对原图",
        );
      if (!source) {
        const cached = await store.env.BUCKET.get(
          `post-ocr/${noteId}/note.json`,
        );
        if (!cached)
          throw new ApiError(
            422,
            "KNOWLEDGE_IMAGE_SOURCE_MISSING",
            "旧版缓存缺少原帖恢复信息，需要补充可访问原帖；不会重复收费采集",
          );
        const note = JSON.parse(
          new TextDecoder().decode(await cached.arrayBuffer()),
        ) as { id: string; title: string; content: string };
        if (note.id !== noteId)
          throw new ApiError(
            422,
            "KNOWLEDGE_EVIDENCE_INVALID",
            "原帖检查点归属不一致",
          );
        source = {
          id: "xhs-" + noteId,
          title: note.title,
          url: "https://www.xiaohongshu.com/explore/" + noteId,
          content: note.content,
          excerpt: note.content.slice(0, 220),
          type: "原帖待核验",
          images: [],
        };
      }
      if (JSON.stringify(source.images) !== JSON.stringify(images))
        changed = true;
      const updated: Source = { ...source, images };
      if (index >= 0) sources[index] = updated;
      else if (
        assessCollectedKnowledge(programme, [updated], []).sources.length
      )
        sources.push(updated);
      if (images.every(imageReadComplete)) remaining.delete(noteId);
      else
        retryable ||= images.some(
          (image) =>
            !imageReadComplete(image) &&
            ![
              "IMAGE_URL_MISSING",
              "BAIDU_TASK_FAILED",
              "BAIDU_SUBMISSION_UNKNOWN",
              "BAIDU_NOT_CONFIGURED",
            ].includes(image.errorCode ?? ""),
        );
    }
    await fence();
    const next = changed
      ? {
          ...programme,
          sources,
          sourceCount: sources.length,
          status: "needs_review",
          version: programme.version + 1,
          updatedAt: now(),
        }
      : programme;
    if (changed) await store.programmePatch(next, programme.version);
    await store.run(
      "UPDATE collections SET data=json_set(data,'$.pendingImageNoteIds',json(?),'$.imageRecoveryUpdatedAt',?) WHERE programme_id=? AND json_extract(data,'$.imageLeaseToken')=?",
      JSON.stringify([...remaining]),
      now(),
      programme.id,
      token,
    );
    await store.audit(
      "image-recovery",
      "resume_cached_post_images",
      programme.id,
    );
    if (missingSource) throw missingSource;
    if (remaining.size && !retryable)
      throw new ApiError(
        422,
        "KNOWLEDGE_READ_INCOMPLETE",
        "图片已保留具体失败原因；需补充可用原图或核验识别任务，不会重复提交收费任务",
      );
    return { programme: next, pending: remaining.size > 0 };
  } finally {
    await heartbeat.stop();
    await store.run(
      "UPDATE collections SET data=json_remove(data,'$.imageLeaseToken','$.imageLeaseUntil') WHERE programme_id=? AND json_extract(data,'$.imageLeaseToken')=?",
      input.id,
      token,
    );
  }
}
