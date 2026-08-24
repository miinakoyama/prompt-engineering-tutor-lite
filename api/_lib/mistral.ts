import "./loadEnv.js";

export type RubricCriterion = {
  id: string;
  label: string;
  description: string;
};

export type Rubric = {
  criteria: RubricCriterion[];
  thresholds: { green: number; yellow: number };
};

export type CriterionScore = {
  id: string;
  label: string;
  score: 0 | 1;
  reason: string;
};

export type FeedbackScore = {
  totalScore: number;
  maxScore: number;
  grade: "green" | "yellow" | "red";
  criteriaScores: CriterionScore[];
};

const mistralKey = process.env.MISTRAL_API_KEY;
if (!mistralKey) {
  throw new Error("Missing MISTRAL_API_KEY");
}

const MISTRAL_API_URL = "https://api.mistral.ai/v1/chat/completions";
const MISTRAL_PRIMARY_MODEL =
  process.env.MISTRAL_MODEL || "mistral-medium-latest";
const MISTRAL_FALLBACK_MODELS = [
  "mistral-small-latest",
  "ministral-8b-2512",
] as const;

function buildModelChain(): string[] {
  const chain = [MISTRAL_PRIMARY_MODEL, ...MISTRAL_FALLBACK_MODELS];
  const seen = new Set<string>();
  return chain.filter((model) => {
    if (seen.has(model)) return false;
    seen.add(model);
    return true;
  });
}

class HttpStatusError extends Error {
  status: number;
  retryAfterMs: number | null;

  constructor(status: number, body: string, retryAfterMs: number | null) {
    super(`Mistral API error ${status}: ${body}`);
    this.status = status;
    this.retryAfterMs = retryAfterMs;
  }
}

function isQuotaOrCapacityError(error: unknown): boolean {
  if (error instanceof HttpStatusError) {
    return error.status === 429 || error.status === 503;
  }
  const msg = String(error).toLowerCase();
  return (
    msg.includes("429") ||
    msg.includes("rate limit") ||
    msg.includes("too many requests") ||
    msg.includes("capacity") ||
    msg.includes("503")
  );
}

function isTransientServerError(error: unknown): boolean {
  if (error instanceof HttpStatusError) {
    return error.status >= 500;
  }
  const msg = String(error).toLowerCase();
  return msg.includes("502") || msg.includes("503") || msg.includes("504");
}

function parseRetryAfterMs(header: string | null): number | null {
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds) && seconds > 0) {
    return seconds * 1000;
  }
  return null;
}

async function callMistralOnce(model: string, prompt: string): Promise<string> {
  const response = await fetch(MISTRAL_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${mistralKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: "user", content: prompt }],
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new HttpStatusError(
      response.status,
      body.slice(0, 500),
      parseRetryAfterMs(response.headers.get("retry-after")),
    );
  }

  const data = (await response.json()) as {
    choices?: { message?: { content?: string } }[];
  };
  return data.choices?.[0]?.message?.content || "No response received.";
}

/**
 * Quality-first chain: medium → small → ministral-8b.
 * Rate-limit / capacity errors fail over to the next model immediately.
 * Only the last model is retried, since there is no further fallback.
 */
export async function callMistralWithRetry(prompt: string, lastModelRetries = 5) {
  const models = buildModelChain();
  let lastError: Error | null = null;

  for (let modelIndex = 0; modelIndex < models.length; modelIndex += 1) {
    const model = models[modelIndex];
    const isLastModel = modelIndex === models.length - 1;
    const attempts = isLastModel ? lastModelRetries : 1;

    for (let attempt = 0; attempt < attempts; attempt += 1) {
      try {
        return await callMistralOnce(model, prompt);
      } catch (error) {
        lastError = error as Error;
        const quotaOrCapacity = isQuotaOrCapacityError(error);
        const transientServer = isTransientServerError(error);

        if ((quotaOrCapacity || transientServer) && !isLastModel) {
          break;
        }

        if ((quotaOrCapacity || transientServer) && isLastModel) {
          const retryAfterMs =
            error instanceof HttpStatusError ? error.retryAfterMs : null;
          const backoffMs = Math.min(
            Math.pow(2, attempt) * 1000 + Math.random() * 1000,
            15000,
          );
          const waitTime = Math.max(retryAfterMs ?? 0, backoffMs);
          await new Promise((resolve) => setTimeout(resolve, waitTime));
          continue;
        }

        throw error;
      }
    }
  }

  throw lastError || new Error("Mistral failed after retries");
}

export function parseGradingResponse(response: string, rubric: Rubric): FeedbackScore {
  const parsed = extractJsonObject(response);
  const criteriaScores: CriterionScore[] = rubric.criteria.map((criterion) => {
    const criterionScore = parsed.scores?.[criterion.id];
    return {
      id: criterion.id,
      label: criterion.label,
      score: criterionScore?.met ? 1 : 0,
      reason: criterionScore?.reason || "",
    };
  });

  const totalScore = criteriaScores.reduce((sum, current) => sum + current.score, 0);
  const maxScore = criteriaScores.length;
  const grade =
    totalScore >= rubric.thresholds.green
      ? "green"
      : totalScore >= rubric.thresholds.yellow
        ? "yellow"
        : "red";

  return { totalScore, maxScore, grade, criteriaScores };
}

export function extractFeedbackText(response: string) {
  try {
    const parsed = extractJsonObject(response);
    return String(parsed.feedback || "");
  } catch (error) {
    console.error("Failed to parse feedback JSON from model response", error);
    return null;
  }
}

function extractJsonObject(response: string): any {
  const jsonMatch = response.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error("Model response did not contain JSON");
  }
  return JSON.parse(jsonMatch[0]);
}
