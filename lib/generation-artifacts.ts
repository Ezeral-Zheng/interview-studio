import type { RuntimeEnv } from "./store";

// Generated answers contain student data and follow material deletion/retention.
export async function deleteGenerationArtifacts(
  env: RuntimeEnv,
  orderId: string,
) {
  await deletePrefix(env, `report-generation/${orderId}/`);
}

export async function invalidateGenerationCheckpoints(
  env: RuntimeEnv,
  orderId: string,
  version: number,
  questionIds?: string[],
) {
  await deletePrefix(
    env,
    `report-generation/${orderId}/${version}/`,
    true,
    questionIds,
  );
}

async function deletePrefix(
  env: RuntimeEnv,
  prefix: string,
  completeOnly = false,
  questionIds?: string[],
) {
  if (!env.BUCKET) return;
  let cursor: string | undefined;
  do {
    const page = await env.BUCKET.list({
      prefix,
      cursor,
    });
    for (const object of page.objects)
      if (!completeOnly || object.key.endsWith(".complete.json")) {
        if (questionIds?.length) {
          const saved = await env.BUCKET.get(object.key);
          try {
            const data =
              saved &&
              JSON.parse(new TextDecoder().decode(await saved.arrayBuffer()));
            if (
              Array.isArray(data?.answers) &&
              !data.answers.some((answer: { knowledgeQuestionId: string }) =>
                questionIds.includes(answer.knowledgeQuestionId),
              )
            )
              continue;
          } catch {
            /* Invalid caches must be invalidated as well. */
          }
        }
        await env.BUCKET.delete(object.key);
      }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);
}
