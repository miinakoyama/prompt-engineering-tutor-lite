import type { FeedbackScore } from "../types";

type LearningGradePromptInput = {
  mode: "prompt";
  learnerPrompt: string;
  task: string;
  referencePrompt: string;
  rubric: {
    criteria: { id: string; label: string; description: string }[];
    thresholds: { green: number; yellow: number };
  };
  selectedMethod?: string;
  selectedRationale?: string;
};

type LearningGradeMethodInput = {
  mode: "method";
  task: string;
  referenceMethod?: string;
  referenceRationale?: string;
  selectedMethod: string;
  selectedRationale: string;
  rubric: {
    criteria: { id: string; label: string; description: string }[];
    thresholds: { green: number; yellow: number };
  };
};

async function postJson<TResponse>(
  url: string,
  payload: unknown,
): Promise<TResponse> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    const text = await response.text();
    throw new Error(`Request failed: ${response.status} ${text}`);
  }
  return (await response.json()) as TResponse;
}

export function gradeLearning(
  input: LearningGradePromptInput | LearningGradeMethodInput,
) {
  return postJson<{
    generatedResponse?: string;
    feedbackScore: FeedbackScore;
    feedbackText: string;
  }>("/api/grade-learning", input);
}
