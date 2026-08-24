/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useRef, useState, type ReactNode } from "react";
import { motion, AnimatePresence } from "motion/react";
import { ArrowRight, Home, Lightbulb, Loader2, RotateCcw } from "lucide-react";
import {
  FlowStage,
  LogEntry,
  PendingAction,
  PromptingMethod,
  Technique,
  Level,
  Rubric,
  FeedbackScore,
} from "./types";
import {
  MODULES,
  ZERO_SHOT_RUBRIC,
  FEW_SHOT_RUBRIC,
  COT_RUBRIC,
  TECHNIQUE_SELECTION_RUBRIC,
  METHOD_OPTIONS,
  METHOD_RATIONALE_RUBRIC,
} from "./constants";
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { gradeLearning } from "./lib/apiClient";

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

function getExerciseHint(
  technique: Technique | undefined,
  level: Level | undefined,
): string | undefined {
  if (!technique || !level) {
    return undefined;
  }
  const moduleDef = MODULES.find((m) => m.id === technique);
  return moduleDef?.content.levels[level]?.hint;
}

function getRubricForTechnique(technique: Technique): Rubric {
  switch (technique) {
    case "Zero-shot":
      return ZERO_SHOT_RUBRIC;
    case "Few-shot":
      return FEW_SHOT_RUBRIC;
    case "Chain-of-Thought":
      return COT_RUBRIC;
    case "Technique Selection":
      return TECHNIQUE_SELECTION_RUBRIC;
    default: {
      const _exhaustiveCheck: never = technique;
      throw new Error(`Unsupported technique: ${_exhaustiveCheck}`);
    }
  }
}

function getRubricForMethod(method: PromptingMethod): Rubric {
  switch (method) {
    case "Zero-shot":
      return ZERO_SHOT_RUBRIC;
    case "Few-shot":
      return FEW_SHOT_RUBRIC;
    case "Chain-of-Thought":
      return COT_RUBRIC;
    default: {
      const _exhaustiveCheck: never = method;
      throw new Error(`Unsupported method: ${_exhaustiveCheck}`);
    }
  }
}

const TECHNIQUE_SUMMARIES: Record<Technique, string> = {
  "Zero-shot":
    "Write one clear instruction with the right audience, format, and constraints.",
  "Few-shot":
    "Guide the model with consistent examples so it can continue the pattern.",
  "Chain-of-Thought":
    "Ask for step-by-step reasoning when the task needs structured thinking.",
  "Technique Selection":
    "Select the most appropriate prompting technique, then apply it effectively.",
};

const EMPTY_PROGRESS: Record<Technique, Level[]> = {
  "Zero-shot": [],
  "Few-shot": [],
  "Chain-of-Thought": [],
  "Technique Selection": [],
};

function getTechniqueFromPath(pathname: string): Technique | null {
  const normalized = pathname.replace(/^\/+|\/+$/g, "").toLowerCase();
  switch (normalized) {
    case "zero":
    case "zero-shot":
      return "Zero-shot";
    case "few":
    case "few-shot":
      return "Few-shot";
    case "cot":
    case "chain-of-thought":
      return "Chain-of-Thought";
    case "selection":
    case "technique-selection":
      return "Technique Selection";
    default:
      return null;
  }
}

export default function App() {
  const [flowStage, setFlowStage] = useState<FlowStage>(() => {
    if (typeof window === "undefined") {
      return "start";
    }
    if (getTechniqueFromPath(window.location.pathname)) {
      return "learning";
    }
    return "start";
  });
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [currentTechnique, setCurrentTechnique] =
    useState<Technique>("Zero-shot");
  const [currentLevel, setCurrentLevel] = useState<Level>(1);
  const [isWaitingForResult, setIsWaitingForResult] = useState(false);
  const [isModuleIntro, setIsModuleIntro] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(
    null,
  );
  const [completedLevels, setCompletedLevels] =
    useState<Record<Technique, Level[]>>(EMPTY_PROGRESS);
  const [expandedResults, setExpandedResults] = useState<
    Record<string, boolean>
  >({});
  const [promptDrafts, setPromptDrafts] = useState<Record<string, string>>({});
  const [openExerciseHints, setOpenExerciseHints] = useState<
    Record<string, boolean>
  >({});
  const [methodReviewingLogId, setMethodReviewingLogId] = useState<
    string | null
  >(null);
  const [focusLogId, setFocusLogId] = useState<string | null>(null);
  const [bottomFocusLogId, setBottomFocusLogId] = useState<string | null>(null);
  const [deepLinkedTechnique] = useState<Technique | null>(() => {
    if (typeof window === "undefined") {
      return null;
    }
    return getTechniqueFromPath(window.location.pathname);
  });

  useEffect(() => {
    if (deepLinkedTechnique) {
      setFlowStage("learning");
      setCompletedLevels(EMPTY_PROGRESS);
      setExpandedResults({});
      setPendingAction(null);
      startModule(deepLinkedTechnique);
    }
  }, [deepLinkedTechnique]);

  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!focusLogId) {
      return;
    }

    const element = document.getElementById(`log-${focusLogId}`);
    if (!element) {
      return;
    }

    requestAnimationFrame(() => {
      element.scrollIntoView({ behavior: "smooth", block: "start" });
      setFocusLogId(null);
    });
  }, [focusLogId, logs]);

  useEffect(() => {
    if (!bottomFocusLogId) {
      return;
    }

    const element = document.getElementById(`log-${bottomFocusLogId}`);
    if (!element) {
      return;
    }

    requestAnimationFrame(() => {
      element.scrollIntoView({ behavior: "smooth", block: "end" });
      setBottomFocusLogId(null);
    });
  }, [bottomFocusLogId, logs]);

  const addLog = (entry: Omit<LogEntry, "id" | "timestamp">) => {
    const id = Math.random().toString(36).slice(2, 11);
    setLogs((prev) => [
      ...prev,
      {
        ...entry,
        id,
        timestamp: Date.now(),
      },
    ]);
    return id;
  };

  const markLevelComplete = (technique: Technique, level: Level) => {
    setCompletedLevels((prev) => {
      const completed = prev[technique];
      if (completed.includes(level)) {
        return prev;
      }

      return {
        ...prev,
        [technique]: [...completed, level].sort(),
      };
    });
  };

  const startModule = (technique: Technique) => {
    const module = MODULES.find((item) => item.id === technique)!;
    const content = module.content;

    setCurrentTechnique(technique);
    setCurrentLevel(1);
    setPendingAction(null);
    setIsModuleIntro(true);
    setLogs([]);
    setPromptDrafts({});
    setOpenExerciseHints({});
    setMethodReviewingLogId(null);

    const introLogId = addLog({
      type: "intro",
      content: `### ${module.title}\n${module.description}`,
    });
    addLog({
      type: "intro",
      content: "",
      technique,
      comparisonBad: content.badExample,
      comparisonGood: content.goodExample,
    });
    setFocusLogId(introLogId);
  };

  const handleStartLearning = () => {
    setFlowStage("learning");
    setCompletedLevels(EMPTY_PROGRESS);
    setExpandedResults({});
    setPendingAction(null);
    startModule("Zero-shot");
  };

  const handleReset = () => {
    setFlowStage("start");
    setLogs([]);
    setCurrentTechnique("Zero-shot");
    setCurrentLevel(1);
    setIsWaitingForResult(false);
    setIsModuleIntro(false);
    setPendingAction(null);
    setCompletedLevels(EMPTY_PROGRESS);
    setExpandedResults({});
    setFocusLogId(null);
    setPromptDrafts({});
    setOpenExerciseHints({});
    setMethodReviewingLogId(null);
  };

  const handleRestartTrack = () => {
    setCompletedLevels(EMPTY_PROGRESS);
    setExpandedResults({});
    setPendingAction(null);
    setPromptDrafts({});
    setOpenExerciseHints({});
    setMethodReviewingLogId(null);
    startModule("Zero-shot");
  };

  const proceedToLevel = (level: Level) => {
    const module = MODULES.find((item) => item.id === currentTechnique)!;
    const levelData = module.content.levels[level];

    setCurrentLevel(level);
    setPendingAction(null);
    setIsModuleIntro(false);

    const logId = addLog({
      type: "build",
      content: "",
      level,
      technique: currentTechnique,
      title: `Level ${level}: ${levelData.title}`,
      task: levelData.task,
    });

    if (level === 2) {
      setBottomFocusLogId(logId);
    } else {
      setFocusLogId(logId);
    }
  };

  const handleContinue = () => {
    if (!pendingAction) {
      return;
    }

    if (pendingAction.kind === "level") {
      proceedToLevel(pendingAction.level);
      return;
    }

    if (pendingAction.kind === "module") {
      startModule(pendingAction.technique);
      return;
    }

    setPendingAction(null);
    setFlowStage("done");
  };

  const handleChoiceSelect = (
    choice: {
      text: string;
      isCorrect: boolean;
      explanation: string;
      retryFeedback?: string;
    },
    logId: string,
  ) => {
    const targetLog = logs.find((entry) => entry.id === logId);
    const isTsL1 =
      targetLog?.technique === "Technique Selection" && targetLog?.level === 1;
    const prevMcqAttempts = targetLog?.mcqAttempts ?? 0;

    if (isTsL1) {
      if (prevMcqAttempts >= 2 || targetLog?.mcqAwaitingRetry) {
        return;
      }
      if (
        targetLog?.selectedChoice &&
        (targetLog.isCorrect === true || prevMcqAttempts >= 2)
      ) {
        return;
      }
    }

    const nextMcqAttempt = prevMcqAttempts + 1;
    const mcqCompleteNow = !isTsL1 || choice.isCorrect || nextMcqAttempt >= 2;

    if (isTsL1 && !mcqCompleteNow) {
      const choiceFeedback = `**Not quite**\n\n${choice.retryFeedback || "That method is not the best fit for this task. Try again with a different choice."}`;
      setLogs((prev) =>
        prev.map((log) =>
          log.id === logId
            ? {
                ...log,
                mcqAttempts: nextMcqAttempt,
                mcqAwaitingRetry: true,
                choiceFeedback,
                choiceRetryHint: undefined,
                selectedChoice: choice.text,
                isCorrect: false,
                explanation: choice.explanation,
              }
            : log,
        ),
      );

      return;
    }

    setLogs((prev) =>
      prev.map((log) => {
        if (log.id === logId) {
          return {
            ...log,
            ...(isTsL1
              ? {
                  mcqAttempts: nextMcqAttempt,
                  mcqAwaitingRetry: false,
                  choiceFeedback: undefined,
                  choiceRetryHint: undefined,
                }
              : {}),
            selectedChoice: choice.text,
            isCorrect: choice.isCorrect,
            explanation: choice.explanation,
          };
        }
        return log;
      }),
    );

    const reviewLogId = addLog({
      type: "review",
      content: `**${choice.isCorrect ? "Correct" : "Not quite"}**\n\n${choice.explanation}`,
      isCorrect: choice.isCorrect,
      reviewType: "choice",
    });
    setFocusLogId(reviewLogId);

    markLevelComplete(currentTechnique, currentLevel);

    const nextLevel = (currentLevel + 1) as Level;
    if (nextLevel <= 3) {
      if (currentLevel === 1) {
        // Show the technique instruction only once, after Level 1
        const module = MODULES.find((item) => item.id === currentTechnique)!;
        const instructionLogId = addLog({
          type: "intro",
          content: module.content.instruction,
        });
        setFocusLogId(instructionLogId);
      }
      setPendingAction({ kind: "level", level: nextLevel });
    }
  };

  const handleTsL1TryAgain = (logId: string) => {
    setLogs((prev) =>
      prev.map((log) =>
        log.id === logId
          ? {
              ...log,
              mcqAwaitingRetry: false,
              selectedChoice: undefined,
              isCorrect: undefined,
              explanation: undefined,
              choiceFeedback: undefined,
              choiceRetryHint: undefined,
            }
          : log,
      ),
    );
  };

  const handlePromptTryAgain = (logId: string) => {
    setLogs((prev) =>
      prev.map((log) =>
        log.id === logId
          ? {
              ...log,
              promptAwaitingRetry: false,
              submittedPrompt: undefined,
              previousPrompt: log.submittedPrompt || log.previousPrompt,
              previousPromptFeedback:
                log.promptStepFeedback || log.previousPromptFeedback,
              previousPromptFeedbackScore:
                log.promptStepFeedbackScore || log.previousPromptFeedbackScore,
              promptStepFeedback: undefined,
              promptStepFeedbackScore: undefined,
              promptStepRetryHint: undefined,
              showPreviousPromptFeedback: false,
            }
          : log,
      ),
    );
  };

  const togglePreviousPromptFeedback = (logId: string) => {
    setLogs((prev) =>
      prev.map((log) =>
        log.id === logId
          ? {
              ...log,
              showPreviousPromptFeedback: !log.showPreviousPromptFeedback,
            }
          : log,
      ),
    );
  };

  const handlePromptSubmit = async (prompt: string, logId: string) => {
    if (!prompt.trim() || isWaitingForResult) {
      return;
    }

    const targetLog = logs.find((entry) => entry.id === logId);
    if (
      targetLog?.technique === "Technique Selection" &&
      !targetLog.methodStepCompleted
    ) {
      return;
    }

    const activeTechnique = currentTechnique;
    const activeLevel = currentLevel;
    const isTsL3 =
      targetLog?.technique === "Technique Selection" && targetLog?.level === 3;
    const prevPromptAttempts = targetLog?.promptAttempts ?? 0;

    if (isTsL3 && (prevPromptAttempts >= 2 || targetLog?.promptAwaitingRetry)) {
      return;
    }

    const module = MODULES.find((item) => item.id === activeTechnique)!;
    const moduleContent = module.content;
    const levelTask = moduleContent.levels[activeLevel].task;

    if (!isTsL3) {
      setLogs((prev) =>
        prev.map((log) => {
          if (log.id === logId) {
            return { ...log, submittedPrompt: prompt };
          }
          return log;
        }),
      );
    }

    setPendingAction(null);
    setIsWaitingForResult(true);
    setPromptDrafts((prev) => {
      if (isTsL3) {
        return prev;
      }
      const next = { ...prev };
      delete next[logId];
      return next;
    });

    try {
      const levelData = moduleContent.levels[activeLevel];
      const selectedMethod = targetLog?.selectedMethod;
      const rubric =
        activeTechnique === "Technique Selection" && selectedMethod
          ? getRubricForMethod(selectedMethod)
          : levelData.rubric || getRubricForTechnique(activeTechnique);
      const gradingResult = await gradeLearning({
        mode: "prompt",
        learnerPrompt: prompt,
        task: levelTask,
        referencePrompt: levelData.referencePrompt || "",
        rubric,
        selectedMethod: selectedMethod,
        selectedRationale: targetLog?.selectedRationale,
      });
      const resultText = gradingResult.generatedResponse || "";
      const feedbackScore = gradingResult.feedbackScore;
      const feedbackText = gradingResult.feedbackText;

      const nextPromptAttempt = prevPromptAttempts + 1;
      const isFullyCorrect = feedbackScore?.grade === "green";
      const promptCompleteNow =
        !isTsL3 || isFullyCorrect || nextPromptAttempt >= 2;

      if (isTsL3 && !promptCompleteNow) {
        setLogs((prev) =>
          prev.map((log) =>
            log.id === logId
              ? {
                  ...log,
                  promptAttempts: nextPromptAttempt,
                  promptAwaitingRetry: true,
                  submittedPrompt: prompt,
                  promptStepFeedback: feedbackText || "",
                  promptStepFeedbackScore: feedbackScore || undefined,
                  promptStepRetryHint: undefined,
                }
              : log,
          ),
        );
        setIsWaitingForResult(false);
        return;
      }

      const reviewContent =
        isTsL3 && nextPromptAttempt >= 2 && !isFullyCorrect && feedbackText
          ? `${feedbackText}\n\nYou've used both attempts on this prompt. You can continue when you're ready.`
          : feedbackText;

      setLogs((prev) =>
        prev.map((log) =>
          log.id === logId
            ? {
                ...log,
                submittedPrompt: prompt,
                ...(isTsL3
                  ? {
                      promptAttempts: nextPromptAttempt,
                      promptAwaitingRetry: false,
                      promptStepFeedback: undefined,
                      promptStepFeedbackScore: undefined,
                      promptStepRetryHint: undefined,
                    }
                  : {}),
              }
            : log,
        ),
      );

      const reviewLogId = addLog({
        type: "review",
        content: reviewContent,
        reviewType: "feedback",
        feedbackScore: feedbackScore || undefined,
        referencePrompt: levelData.referencePrompt || "",
        prompt,
        generatedResponse: resultText,
      });

      setExpandedResults((prev) => ({
        ...prev,
        [reviewLogId]: false,
      }));
      setFocusLogId(reviewLogId);
      setIsWaitingForResult(false);

      markLevelComplete(activeTechnique, activeLevel);

      const nextLevel = (activeLevel + 1) as Level;
      if (nextLevel <= 2) {
        setPendingAction({ kind: "level", level: nextLevel });
        return;
      }

      const nextTechniqueIndex =
        MODULES.findIndex((item) => item.id === activeTechnique) + 1;
      if (nextTechniqueIndex < MODULES.length) {
        setPendingAction({
          kind: "module",
          technique: MODULES[nextTechniqueIndex].id,
        });
        return;
      }

      setPendingAction({ kind: "complete" });
    } catch (error) {
      console.error("ApiError:", error);
      setIsWaitingForResult(false);

      const errorMessage = String(error);
      let userMessage =
        "An error occurred while communicating with the AI. Please try again.";

      if (
        errorMessage.includes("429") ||
        errorMessage.includes("RESOURCE_EXHAUSTED") ||
        errorMessage.includes("rate limit")
      ) {
        userMessage =
          "The class is using the tutor at the same time. Please wait a moment and try again.";
      } else if (
        errorMessage.includes("API_KEY") ||
        errorMessage.includes("MISTRAL")
      ) {
        userMessage =
          "API key issue detected. Please check your API key configuration.";
      }

      addLog({
        type: "intro",
        content: userMessage,
      });
    }
  };

  const handleTechniqueSelectionMethodSubmit = async (logId: string) => {
    const targetLog = logs.find((entry) => entry.id === logId);
    if (
      !targetLog ||
      targetLog.technique !== "Technique Selection" ||
      !targetLog.selectedMethod ||
      !targetLog.selectedRationale?.trim()
    ) {
      return;
    }

    if (targetLog.methodStepCompleted) {
      return;
    }

    const prevAttempts = targetLog.methodSelectionAttempts ?? 0;
    if (prevAttempts >= 2) {
      return;
    }

    const module = MODULES.find((item) => item.id === targetLog.technique)!;
    const levelData = module.content.levels[targetLog.level || 3];

    setMethodReviewingLogId(logId);
    try {
      const result = await gradeLearning({
        mode: "method",
        task: levelData.task,
        referenceMethod: levelData.referenceMethod,
        referenceRationale: levelData.referenceRationale,
        selectedMethod: targetLog.selectedMethod,
        selectedRationale: targetLog.selectedRationale,
        rubric: METHOD_RATIONALE_RUBRIC,
      });
      const methodFeedbackScore = result.feedbackScore;
      const feedbackText = result.feedbackText?.trim();
      const refMethod = levelData.referenceMethod;
      const refRationale = levelData.referenceRationale?.trim() ?? "";
      const selectedMethod = targetLog.selectedMethod;

      const methodLines: string[] = [];
      if (refMethod) {
        methodLines.push(
          `Correct method for this task: ${refMethod}. ${refRationale}`,
        );
      }
      if (
        refMethod &&
        selectedMethod &&
        selectedMethod !== refMethod &&
        levelData.incorrectMethodFeedback?.[selectedMethod]
      ) {
        methodLines.push(
          `Why ${selectedMethod} is not the best fit here: ${levelData.incorrectMethodFeedback[selectedMethod]}`,
        );
      } else if (refMethod && selectedMethod && selectedMethod !== refMethod) {
        methodLines.push(
          `Why ${selectedMethod} is not the best fit here: For this scenario, another technique matches the task structure better than ${selectedMethod}.`,
        );
      }
      if (feedbackText) {
        methodLines.push(`Notes on your rationale:\n${feedbackText}`);
      }
      let composedMethodFeedback =
        methodLines.join("\n\n") ||
        feedbackText ||
        "Nice start. Refine your method rationale to align with task structure.";

      const nextAttempt = prevAttempts + 1;
      const isMethodCorrect = !!(
        refMethod &&
        selectedMethod &&
        selectedMethod === refMethod
      );
      // Step 1 completes as soon as the method matches the reference, regardless of
      // rationale rubric scores. A second attempt is only offered when the method is wrong.
      const completeStep = isMethodCorrect || nextAttempt >= 2;

      const retryHintText =
        "You can revise your method and rationale and submit one more time.";
      let methodFeedbackRetryHint: string | undefined;
      if (!completeStep) {
        methodFeedbackRetryHint = retryHintText;
      } else if (nextAttempt >= 2 && !isMethodCorrect) {
        composedMethodFeedback +=
          "\n\nYou've used both attempts. Continue to Step 2 using the correct method above.";
      }

      setLogs((prev) =>
        prev.map((log) =>
          log.id === logId
            ? {
                ...log,
                methodSelectionAttempts: nextAttempt,
                methodStepCompleted: completeStep,
                methodFeedback: composedMethodFeedback,
                methodFeedbackRetryHint,
                methodFeedbackScore,
                ...(!completeStep
                  ? {
                      selectedMethod: undefined,
                      selectedRationale: "",
                    }
                  : {}),
              }
            : log,
        ),
      );
    } finally {
      setMethodReviewingLogId(null);
    }
  };

  const completedExerciseCount = Object.values(completedLevels).reduce(
    (sum, levels) => sum + levels.length,
    0,
  );
  const totalExerciseCount = MODULES.length * 3;
  const progressPercent = (completedExerciseCount / totalExerciseCount) * 100;

  const getPendingActionLabel = () => {
    if (!pendingAction) {
      return "";
    }

    if (pendingAction.kind === "level") {
      return `Continue to Level ${pendingAction.level}`;
    }

    if (pendingAction.kind === "module") {
      return `Start ${pendingAction.technique}`;
    }

    return "Finish";
  };

  const renderScoredFeedback = (
    title: string,
    text: string,
    score: FeedbackScore | undefined,
    extra?: ReactNode,
  ) => (
    <div
      className={cn(
        "p-5 rounded-xl border space-y-4",
        score?.grade === "green"
          ? "bg-emerald-50 border-emerald-200"
          : score?.grade === "yellow"
            ? "bg-amber-50 border-amber-200"
            : score?.grade === "red"
              ? "bg-red-50 border-red-200"
              : "bg-white border-slate-200",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
          {title}
        </p>
        {score && (
          <div className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2 shrink-0">
            <span className="text-[11px] font-medium text-slate-600 text-right leading-snug max-w-[12rem] sm:max-w-none">
              AI-evaluated score for your answer (earned / total points)
            </span>
            <span
              className={cn(
                "px-3 py-1 rounded-full text-xs font-semibold tabular-nums",
                score.grade === "green"
                  ? "bg-emerald-100 text-emerald-700"
                  : score.grade === "yellow"
                    ? "bg-amber-100 text-amber-700"
                    : "bg-red-100 text-red-700",
              )}
            >
              {score.totalScore}/{score.maxScore}
            </span>
          </div>
        )}
      </div>
      {score && (
        <div className="space-y-2">
          {score.criteriaScores.some((c) => c.score === 1) && (
            <div className="flex flex-wrap gap-2">
              {score.criteriaScores
                .filter((c) => c.score === 1)
                .map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-100"
                  >
                    <span className="text-emerald-600 text-sm font-bold">
                      ✓
                    </span>
                    <span className="text-sm font-medium text-emerald-700">
                      {c.label}
                    </span>
                  </span>
                ))}
            </div>
          )}
          {score.criteriaScores.some((c) => c.score === 0) && (
            <div className="space-y-1.5">
              {score.criteriaScores
                .filter((c) => c.score === 0)
                .map((c) => (
                  <div
                    key={c.id}
                    className="flex gap-3 items-start px-3 py-2.5 rounded-lg bg-red-50 border border-red-100"
                  >
                    <span className="text-red-500 text-sm font-bold mt-0.5 shrink-0">
                      ✗
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-red-700">
                        {c.label}
                      </p>
                      {c.reason && (
                        <p className="text-sm text-slate-600 mt-0.5 leading-relaxed">
                          {c.reason}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
      {text && (
        <p className="text-base text-slate-700 leading-relaxed whitespace-pre-line">
          {text}
        </p>
      )}
      {extra}
    </div>
  );

  const renderMcqChoices = (
    choices: { text: string; isCorrect: boolean; explanation: string }[],
    log: LogEntry,
    choiceLocked: boolean,
    monoText = false,
  ) => {
    const hasSelection = !!log.selectedChoice;
    const showCorrect =
      choiceLocked && !log.isCorrect && !log.mcqAwaitingRetry;
    return choices.map((choice, idx) => {
      const isSelected = log.selectedChoice === choice.text;
      const revealCorrect = showCorrect && choice.isCorrect && !isSelected;
      return (
        <button
          key={idx}
          disabled={choiceLocked}
          onClick={() => handleChoiceSelect(choice, log.id)}
          className={cn(
            "w-full p-6 rounded-2xl border text-left transition-all group relative overflow-hidden",
            !hasSelection
              ? "bg-white border-slate-100 hover:border-brand-pink hover:shadow-md"
              : isSelected
                ? choice.isCorrect
                  ? "bg-emerald-50 border-emerald-200"
                  : "bg-red-50 border-red-200"
                : revealCorrect
                  ? "bg-emerald-50 border-emerald-200"
                  : "bg-slate-50 border-slate-100 opacity-50",
          )}
        >
          <div className="flex items-start gap-4">
            <div
              className={cn(
                "w-6 h-6 rounded-full border flex items-center justify-center shrink-0 mt-1",
                !hasSelection
                  ? "border-slate-200 group-hover:border-brand-pink"
                  : isSelected
                    ? choice.isCorrect
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : "border-red-500 bg-red-500 text-white"
                    : revealCorrect
                      ? "border-emerald-500 bg-emerald-500 text-white"
                      : "border-slate-200",
              )}
            >
              {isSelected
                ? choice.isCorrect
                  ? "✓"
                  : "×"
                : revealCorrect
                  ? "✓"
                  : null}
            </div>
            <p
              className={cn(
                "text-base leading-relaxed",
                monoText && "font-mono whitespace-pre-line",
                isSelected
                  ? choice.isCorrect
                    ? "text-emerald-900"
                    : "text-red-900"
                  : revealCorrect
                    ? "text-emerald-900"
                    : "text-slate-700",
              )}
            >
              {choice.text}
            </p>
          </div>
        </button>
      );
    });
  };

  const progressPanel = (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-slate-400">
          Progress
        </p>
        <p className="text-sm font-semibold text-slate-600">
          {completedExerciseCount}/{totalExerciseCount}
        </p>
      </div>

      <div className="h-1 rounded-full bg-slate-100 overflow-hidden">
        <div
          className="h-full gradient-bg transition-all duration-500"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="space-y-2">
        {MODULES.map((module) => {
          const completed = completedLevels[module.id];
          const isCurrentModule = module.id === currentTechnique;

          return (
            <div
              key={module.id}
              className={cn(
                "rounded-lg p-3 transition-all",
                isCurrentModule
                  ? "bg-white shadow-sm border border-slate-100"
                  : "bg-transparent",
              )}
            >
              <div className="flex items-center gap-3">
                <div className="flex gap-1">
                  {[1, 2, 3].map((level) => {
                    const typedLevel = level as Level;
                    const isComplete = completed.includes(typedLevel);
                    const isCurrentStep =
                      isCurrentModule && currentLevel === typedLevel;

                    return (
                      <div
                        key={level}
                        className={cn(
                          "w-2 h-2 rounded-full transition-all",
                          isComplete
                            ? "bg-emerald-500"
                            : isCurrentStep
                              ? "bg-brand-pink"
                              : "bg-slate-200",
                        )}
                      />
                    );
                  })}
                </div>
                <p
                  className={cn(
                    "text-sm font-medium flex-1",
                    isCurrentModule ? "text-slate-900" : "text-slate-500",
                  )}
                >
                  {module.id}
                </p>
                {completed.length === 3 && (
                  <span className="text-xs font-bold uppercase tracking-[0.12em] text-emerald-600">
                    ✓
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );

  const headerStageLabel =
    flowStage === "done"
      ? "Completed"
      : flowStage === "learning"
        ? `${currentTechnique} | Level ${currentLevel}`
        : "Welcome";

  return (
    <div className="h-screen flex flex-col bg-[#fcfcfc] text-slate-800 font-sans">
      <header className="h-16 border-b border-slate-100 flex items-center justify-between px-10 shrink-0 bg-white/90 backdrop-blur-md sticky top-0 z-50 shadow-[0_1px_2px_rgba(0,0,0,0.02)]">
        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-2 cursor-pointer"
            aria-label="Return to the home screen"
          >
            <h2 className="font-serif text-2xl font-light tracking-tight gradient-text">
              Prompt Mentor
            </h2>
          </button>
          <div className="h-4 w-px bg-slate-200" />
          <p className="text-sm font-bold uppercase tracking-[0.16em] text-slate-500">
            {headerStageLabel}
          </p>
        </div>
      </header>

      {flowStage === "done" ? (
        <main className="flex-1 flex items-center justify-center p-6">
          <div className="max-w-xl w-full p-10 text-center rounded-2xl border border-slate-200 bg-white shadow-sm">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-pink mb-4">
              Completed
            </p>
            <h3 className="text-4xl font-serif font-light text-slate-900 mb-3">
              Nice work!
            </h3>
            <p className="text-base text-slate-600 leading-relaxed mb-8">
              You finished all four prompt engineering modules.
            </p>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl gradient-bg text-white font-semibold"
            >
              Back to Home
            </button>
          </div>
        </main>
      ) : flowStage === "start" ? (
        <div className="flex-1 flex items-center justify-center p-6">
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-2xl w-full p-8 text-center"
          >
            <div className="mb-12">
              <h1 className="text-5xl sm:text-6xl font-serif font-light mb-3 tracking-tight gradient-text whitespace-nowrap">
                Prompt Mentor
              </h1>
              <p className="text-slate-600 font-bold uppercase tracking-[0.2em] text-sm">
                Learn to Write Better Prompts
              </p>
            </div>

            <div className="max-w-sm mx-auto">
              <button
                type="button"
                onClick={handleStartLearning}
                className="w-full py-5 px-8 rounded-xl bg-white border border-slate-100 hover:border-brand-pink shadow-sm hover:shadow-md transition-all flex items-center justify-between group"
              >
                <span className="text-base font-semibold text-slate-700">
                  Start Learning
                </span>
                <ArrowRight className="w-4 h-4 text-slate-300 group-hover:text-brand-pink transition-all transform group-hover:translate-x-1" />
              </button>
            </div>
          </motion.div>
        </div>
      ) : (
        <main className="flex-1 overflow-hidden flex relative">
          <aside className="hidden lg:flex flex-col w-56 xl:w-64 shrink-0 border-r border-slate-100 bg-white/80 backdrop-blur-sm">
            <div className="flex-1 overflow-y-auto p-5">{progressPanel}</div>
          </aside>

          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto scrollbar-hide"
          >
            <div className="w-full px-5 lg:px-10 xl:px-14 2xl:px-20 py-8">
              <div className="min-w-0 space-y-16 pb-48">
                <section className="lg:hidden">
                  <div className="p-4 rounded-xl border border-slate-100 bg-white shadow-sm">
                    {progressPanel}
                  </div>
                </section>

                <AnimatePresence mode="popLayout">
                  {logs.map((log) => (
                    <motion.div
                      key={log.id}
                      id={`log-${log.id}`}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="w-full scroll-mt-24"
                    >
                      {log.type === "intro" && (
                        <div className="space-y-8">
                          {log.content.startsWith("###") &&
                          !log.content.includes("\n1.") &&
                          !/\n\|/.test(log.content) ? (
                            <div className="max-w-none">
                              <div className="w-12 h-1 gradient-bg mb-6" />
                              <h3 className="text-4xl font-serif font-light text-slate-900 mb-4 tracking-tight">
                                {log.content.split("\n")[0].replace("### ", "")}
                              </h3>
                              <p className="text-lg font-serif italic text-slate-500 leading-relaxed">
                                {log.content.split("\n")[1]}
                              </p>
                            </div>
                          ) : log.comparisonBad && log.comparisonGood ? (
                            (() => {
                              const isTechniqueSelectionContrast =
                                log.technique === "Technique Selection";

                              const parseTechniqueSelectionExample = (
                                text: string,
                              ) => {
                                const match = text.match(
                                  /^Task:\s*(.+)\nTechnique:\s*(.+)\nPrompt:\n([\s\S]*)$/,
                                );
                                if (!match) {
                                  return {
                                    task: "",
                                    technique: "",
                                    prompt: text,
                                  };
                                }
                                return {
                                  task: match[1].trim(),
                                  technique: match[2].trim(),
                                  prompt: match[3].trim(),
                                };
                              };

                              const badParsed = isTechniqueSelectionContrast
                                ? parseTechniqueSelectionExample(
                                    log.comparisonBad,
                                  )
                                : {
                                    task: "",
                                    technique: "",
                                    prompt: log.comparisonBad,
                                  };
                              const goodParsed = isTechniqueSelectionContrast
                                ? parseTechniqueSelectionExample(
                                    log.comparisonGood,
                                  )
                                : {
                                    task: "",
                                    technique: "",
                                    prompt: log.comparisonGood,
                                  };
                              const sharedTask =
                                badParsed.task &&
                                badParsed.task === goodParsed.task
                                  ? badParsed.task
                                  : "";

                              return (
                                <div className="space-y-6">
                                  <div className="flex items-center gap-3">
                                    <div className="h-px flex-1 bg-slate-100" />
                                    <span className="text-xs font-bold uppercase tracking-[0.18em] text-slate-400">
                                      Contrast Analysis
                                    </span>
                                    <div className="h-px flex-1 bg-slate-100" />
                                  </div>
                                  {isTechniqueSelectionContrast &&
                                    sharedTask && (
                                      <div className="p-5 rounded-xl border border-slate-200 bg-white shadow-sm">
                                        <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500 mb-2">
                                          Task
                                        </p>
                                        <p className="text-slate-700 text-base leading-relaxed font-medium">
                                          {sharedTask}
                                        </p>
                                      </div>
                                    )}
                                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    <div className="p-6 rounded-2xl bg-slate-50 border border-slate-100 space-y-3">
                                      <span className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                                        Ineffective Prompt
                                      </span>
                                      {isTechniqueSelectionContrast &&
                                        badParsed.technique && (
                                          <p className="text-sm font-semibold text-slate-500">
                                            Technique: {badParsed.technique}
                                          </p>
                                        )}
                                      <p className="text-slate-600 font-mono text-base leading-relaxed whitespace-pre-line">
                                        {badParsed.prompt}
                                      </p>
                                    </div>
                                    <div className="p-6 rounded-2xl bg-white border border-brand-pink/10 shadow-sm space-y-3">
                                      <span className="text-xs font-bold uppercase tracking-[0.14em] text-brand-pink">
                                        Effective Prompt
                                      </span>
                                      {isTechniqueSelectionContrast &&
                                        goodParsed.technique && (
                                          <p className="text-sm font-semibold text-brand-pink">
                                            Technique: {goodParsed.technique}
                                          </p>
                                        )}
                                      <p className="text-slate-800 font-mono text-base leading-relaxed whitespace-pre-line">
                                        {goodParsed.prompt}
                                      </p>
                                    </div>
                                  </div>
                                </div>
                              );
                            })()
                          ) : (
                            <div className="markdown-content text-slate-600 leading-relaxed font-serif text-xl italic">
                              <ReactMarkdown
                                remarkPlugins={[remarkGfm]}
                                components={{
                                  h3: ({ children }) => (
                                    <h3 className="text-4xl font-serif font-light text-slate-900 mb-4 mt-8 first:mt-0 tracking-tight not-italic">
                                      {children}
                                    </h3>
                                  ),
                                  p: ({ children }) => (
                                    <p className="mb-4 last:mb-0 font-serif italic text-xl">
                                      {children}
                                    </p>
                                  ),
                                  ul: ({ children }) => (
                                    <ul className="space-y-4 my-8">
                                      {children}
                                    </ul>
                                  ),
                                  li: ({ children }) => (
                                    <li className="flex gap-4 items-start font-sans text-base not-italic">
                                      <div className="w-1.5 h-1.5 rounded-full gradient-bg mt-2.5 shrink-0" />
                                      <div className="text-slate-700 leading-relaxed">
                                        {children}
                                      </div>
                                    </li>
                                  ),
                                  strong: ({ children }) => (
                                    <strong className="font-bold text-slate-900">
                                      {children}
                                    </strong>
                                  ),
                                  table: ({ children }) => (
                                    <div className="my-8 -mx-1 overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm not-italic">
                                      <table className="w-full min-w-[36rem] text-left text-sm border-collapse">
                                        {children}
                                      </table>
                                    </div>
                                  ),
                                  thead: ({ children }) => (
                                    <thead className="bg-slate-50">
                                      {children}
                                    </thead>
                                  ),
                                  tbody: ({ children }) => (
                                    <tbody className="divide-y divide-slate-100">
                                      {children}
                                    </tbody>
                                  ),
                                  tr: ({ children }) => <tr>{children}</tr>,
                                  th: ({ children }) => (
                                    <th className="px-4 py-3 font-bold text-slate-900 border-b border-slate-200 align-top font-sans text-xs uppercase tracking-wide">
                                      {children}
                                    </th>
                                  ),
                                  td: ({ children }) => (
                                    <td className="px-4 py-3 text-slate-700 align-top font-sans text-base leading-relaxed not-italic">
                                      {children}
                                    </td>
                                  ),
                                }}
                              >
                                {log.content}
                              </ReactMarkdown>
                            </div>
                          )}
                        </div>
                      )}

                      {log.type === "build" && (
                        <div className="pt-12 border-t border-slate-100">
                          <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-pink mb-8">
                            Current Exercise
                          </p>

                          <div className="space-y-6">
                            <div className="space-y-2">
                              <p className="text-sm font-bold uppercase tracking-[0.16em] text-brand-orange">
                                {log.title}
                              </p>
                              {log.technique === "Technique Selection" &&
                                log.level === 1 && (
                                  <p className="text-sm font-medium text-slate-600 normal-case tracking-normal">
                                    This multiple-choice question allows a
                                    maximum of 2 attempts.
                                  </p>
                                )}
                              {log.technique === "Technique Selection" &&
                                log.level === 3 && (
                                  <div className="space-y-1 text-sm font-medium text-slate-600 normal-case tracking-normal">
                                    <p>
                                      Step 1 (method selection) allows a maximum
                                      of 2 attempts.
                                    </p>
                                    <p>
                                      Step 2 (writing your prompt) allows a
                                      maximum of 2 attempts.
                                    </p>
                                  </div>
                                )}
                            </div>
                            <p className="text-2xl font-serif font-light text-slate-900 leading-relaxed whitespace-pre-line">
                              {log.task}
                            </p>
                          </div>

                          {(() => {
                            const hintText = getExerciseHint(
                              log.technique,
                              log.level,
                            );
                            if (!hintText) {
                              return null;
                            }
                            return (
                              <div className="mt-8">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setOpenExerciseHints((prev) => ({
                                      ...prev,
                                      [log.id]: !prev[log.id],
                                    }))
                                  }
                                  className={cn(
                                    "inline-flex items-center gap-2 px-4 py-2 rounded-lg border text-sm font-semibold transition-colors",
                                    openExerciseHints[log.id]
                                      ? "bg-amber-50 border-amber-200 text-amber-900"
                                      : "bg-white border-slate-200 text-slate-600 hover:border-brand-orange hover:text-slate-800",
                                  )}
                                >
                                  <Lightbulb
                                    className="w-4 h-4 shrink-0"
                                    aria-hidden
                                  />
                                  {openExerciseHints[log.id]
                                    ? "Hide hint"
                                    : "Hint"}
                                </button>
                                {openExerciseHints[log.id] ? (
                                  <div
                                    className="mt-3 p-5 rounded-xl border border-amber-100 bg-amber-50/40 markdown-content"
                                    role="region"
                                    aria-label="Exercise hint"
                                  >
                                    <ReactMarkdown
                                      components={{
                                        p: ({ children }) => (
                                          <p className="mb-3 last:mb-0 text-sm text-slate-700 leading-relaxed">
                                            {children}
                                          </p>
                                        ),
                                        h3: ({ children }) => (
                                          <h3 className="text-sm font-bold text-slate-900 mb-2 mt-4 first:mt-0">
                                            {children}
                                          </h3>
                                        ),
                                        ul: ({ children }) => (
                                          <ul className="space-y-2 my-3 list-disc pl-5 text-sm text-slate-700">
                                            {children}
                                          </ul>
                                        ),
                                        ol: ({ children }) => (
                                          <ol className="space-y-2 my-3 list-decimal pl-5 text-sm text-slate-700">
                                            {children}
                                          </ol>
                                        ),
                                        li: ({ children }) => (
                                          <li className="leading-relaxed">
                                            {children}
                                          </li>
                                        ),
                                        strong: ({ children }) => (
                                          <strong className="font-semibold text-slate-900">
                                            {children}
                                          </strong>
                                        ),
                                        code: ({
                                          className,
                                          children,
                                          ...props
                                        }) => {
                                          const isFence = Boolean(
                                            className?.includes("language-"),
                                          );
                                          if (isFence) {
                                            return (
                                              <code
                                                className={cn(
                                                  "block w-full bg-transparent p-0 border-0 font-mono text-xs text-slate-800 leading-relaxed",
                                                  className,
                                                )}
                                                {...props}
                                              >
                                                {children}
                                              </code>
                                            );
                                          }
                                          return (
                                            <code
                                              className="font-mono text-xs bg-white px-1.5 py-0.5 rounded border border-amber-200/90 text-slate-800"
                                              {...props}
                                            >
                                              {children}
                                            </code>
                                          );
                                        },
                                        pre: ({ children }) => (
                                          <pre className="my-3 p-4 rounded-lg bg-white/95 border border-amber-200/90 text-slate-800 text-xs overflow-x-auto font-mono leading-relaxed whitespace-pre-wrap shadow-sm">
                                            {children}
                                          </pre>
                                        ),
                                      }}
                                    >
                                      {hintText}
                                    </ReactMarkdown>
                                  </div>
                                ) : null}
                              </div>
                            );
                          })()}

                          {log.level === 2 &&
                            (() => {
                              const levelData = MODULES.find(
                                (m) => m.id === log.technique,
                              )?.content.levels[2];
                              if (!levelData?.choices) return null;
                              const locked = !!log.selectedChoice;
                              return (
                                <div className="mt-6 space-y-4">
                                  {levelData.diagnosticPrompt && (
                                    <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70">
                                      <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400 mb-3">
                                        Sample Prompt
                                      </p>
                                      <pre className="text-sm text-slate-700 whitespace-pre-wrap font-mono leading-relaxed">
                                        {levelData.diagnosticPrompt}
                                      </pre>
                                    </div>
                                  )}
                                  {renderMcqChoices(
                                    levelData.choices,
                                    log,
                                    locked,
                                  )}
                                </div>
                              );
                            })()}

                          {log.level === 1 && (
                            <div className="mt-12 space-y-4">
                              {log.technique === "Technique Selection" &&
                                !log.mcqAwaitingRetry &&
                                !(
                                  log.selectedChoice &&
                                  (log.isCorrect === true ||
                                    (log.mcqAttempts ?? 0) >= 2)
                                ) && (
                                  <p className="text-xs font-semibold text-slate-600">
                                    Attempt {(log.mcqAttempts ?? 0) + 1} of 2
                                  </p>
                                )}
                              {(() => {
                                const choices = MODULES.find(
                                  (module) => module.id === log.technique,
                                )?.content.levels[1].choices;
                                if (!choices) return null;
                                const isTsL1Mcq =
                                  log.technique === "Technique Selection" &&
                                  log.level === 1;
                                const choiceLocked = isTsL1Mcq
                                  ? !!(
                                      log.mcqAwaitingRetry ||
                                      (log.selectedChoice &&
                                        (log.isCorrect === true ||
                                          (log.mcqAttempts ?? 0) >= 2))
                                    )
                                  : !!log.selectedChoice;
                                return renderMcqChoices(
                                  choices,
                                  log,
                                  choiceLocked,
                                  true,
                                );
                              })()}
                              {log.technique === "Technique Selection" &&
                                log.mcqAwaitingRetry &&
                                log.choiceFeedback && (
                                  <div className="p-5 rounded-xl border border-red-100 bg-red-50/40 markdown-content space-y-3">
                                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
                                      Question Feedback
                                    </p>
                                    <ReactMarkdown
                                      remarkPlugins={[remarkGfm]}
                                      components={{
                                        p: ({ children }) => (
                                          <p className="text-base text-slate-700 leading-relaxed mb-2 last:mb-0">
                                            {children}
                                          </p>
                                        ),
                                        strong: ({ children }) => (
                                          <strong className="font-bold text-slate-900">
                                            {children}
                                          </strong>
                                        ),
                                      }}
                                    >
                                      {log.choiceFeedback}
                                    </ReactMarkdown>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        handleTsL1TryAgain(log.id)
                                      }
                                      className="w-full py-3 rounded-xl font-bold text-sm uppercase tracking-[0.14em] gradient-bg text-white shadow-lg shadow-brand-pink/20 hover:scale-[1.01] transition-all"
                                    >
                                      Try again
                                    </button>
                                  </div>
                                )}
                            </div>
                          )}

                          {log.level && log.level >= 3 && (
                            <div className="mt-12 space-y-5">
                              {log.technique === "Technique Selection" &&
                                log.level === 3 && (
                                  <>
                                    <div className="p-5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-4">
                                      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
                                        <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
                                          Step 1: Select Method and Explain Why
                                        </p>
                                        {!log.methodStepCompleted && (
                                          <p className="text-xs font-semibold text-slate-600">
                                            Attempt{" "}
                                            {(log.methodSelectionAttempts ??
                                              0) + 1}{" "}
                                            of 2
                                          </p>
                                        )}
                                      </div>
                                      <div className="flex flex-wrap gap-2">
                                        {METHOD_OPTIONS.map((method) => (
                                          <button
                                            key={method}
                                            type="button"
                                            disabled={!!log.methodStepCompleted}
                                            onClick={() =>
                                              setLogs((prev) =>
                                                prev.map((entry) =>
                                                  entry.id === log.id
                                                    ? {
                                                        ...entry,
                                                        selectedMethod: method,
                                                      }
                                                    : entry,
                                                ),
                                              )
                                            }
                                            className={cn(
                                              "px-4 py-2 rounded-lg border text-sm font-semibold transition-colors",
                                              log.selectedMethod === method
                                                ? "bg-brand-pink/10 border-brand-pink text-brand-pink"
                                                : "bg-white border-slate-200 text-slate-600",
                                              log.methodStepCompleted &&
                                                "opacity-70 cursor-not-allowed",
                                            )}
                                          >
                                            {method}
                                          </button>
                                        ))}
                                      </div>
                                      <textarea
                                        placeholder="Why is this method the best fit?"
                                        value={log.selectedRationale || ""}
                                        readOnly={!!log.methodStepCompleted}
                                        onChange={(event) =>
                                          setLogs((prev) =>
                                            prev.map((entry) =>
                                              entry.id === log.id
                                                ? {
                                                    ...entry,
                                                    selectedRationale:
                                                      event.target.value,
                                                  }
                                                : entry,
                                            ),
                                          )
                                        }
                                        className={cn(
                                          "w-full bg-white border border-slate-200 rounded-xl py-4 px-5 focus:outline-none focus:border-brand-pink shadow-sm transition-all text-base resize-none min-h-[100px]",
                                          log.methodStepCompleted &&
                                            "bg-slate-100 text-slate-600",
                                        )}
                                      />
                                      {!log.methodStepCompleted && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            handleTechniqueSelectionMethodSubmit(
                                              log.id,
                                            )
                                          }
                                          disabled={
                                            !log.selectedMethod ||
                                            !log.selectedRationale?.trim() ||
                                            methodReviewingLogId === log.id
                                          }
                                          className={cn(
                                            "w-full py-3 rounded-xl font-bold text-sm uppercase tracking-[0.14em] transition-all",
                                            !log.selectedMethod ||
                                              !log.selectedRationale?.trim() ||
                                              methodReviewingLogId === log.id
                                              ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                                              : "gradient-bg text-white shadow-lg shadow-brand-pink/20 hover:scale-[1.01]",
                                          )}
                                        >
                                          {methodReviewingLogId === log.id
                                            ? "Reviewing..."
                                            : (log.methodSelectionAttempts ??
                                                  0) === 0
                                              ? "Submit Method"
                                              : "Submit final attempt"}
                                        </button>
                                      )}
                                    </div>

                                    {(log.methodSelectionAttempts ?? 0) >= 1 &&
                                      log.methodFeedback && (
                                        <div
                                          className={cn(
                                            "p-5 rounded-xl border space-y-4",
                                            log.methodFeedbackScore?.grade ===
                                              "green"
                                              ? "bg-emerald-50 border-emerald-200"
                                              : log.methodFeedbackScore
                                                    ?.grade === "yellow"
                                                ? "bg-amber-50 border-amber-200"
                                                : log.methodFeedbackScore
                                                      ?.grade === "red"
                                                  ? "bg-red-50 border-red-200"
                                                  : "bg-white border-slate-200",
                                          )}
                                        >
                                          <div className="flex items-center justify-between gap-3">
                                            <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
                                              Method Feedback
                                            </p>
                                            {log.methodFeedbackScore && (
                                              <div className="flex flex-col items-end gap-1 sm:flex-row sm:items-center sm:gap-2 shrink-0">
                                                <span className="text-[11px] font-medium text-slate-600 text-right leading-snug max-w-[12rem] sm:max-w-none">
                                                  AI-evaluated score for your
                                                  answer (earned / total points)
                                                </span>
                                                <span
                                                  className={cn(
                                                    "px-3 py-1 rounded-full text-xs font-semibold tabular-nums",
                                                    log.methodFeedbackScore
                                                      .grade === "green"
                                                      ? "bg-emerald-100 text-emerald-700"
                                                      : log.methodFeedbackScore
                                                            .grade === "yellow"
                                                        ? "bg-amber-100 text-amber-700"
                                                        : "bg-red-100 text-red-700",
                                                  )}
                                                >
                                                  {
                                                    log.methodFeedbackScore
                                                      .totalScore
                                                  }
                                                  /
                                                  {
                                                    log.methodFeedbackScore
                                                      .maxScore
                                                  }
                                                </span>
                                              </div>
                                            )}
                                          </div>
                                          {log.methodFeedbackScore && (
                                            <div className="space-y-2">
                                              {log.methodFeedbackScore.criteriaScores.some(
                                                (c) => c.score === 1,
                                              ) && (
                                                <div className="flex flex-wrap gap-2">
                                                  {log.methodFeedbackScore.criteriaScores
                                                    .filter(
                                                      (c) => c.score === 1,
                                                    )
                                                    .map((c) => (
                                                      <span
                                                        key={c.id}
                                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-100"
                                                      >
                                                        <span className="text-emerald-600 text-sm font-bold">
                                                          ✓
                                                        </span>
                                                        <span className="text-sm font-medium text-emerald-700">
                                                          {c.label}
                                                        </span>
                                                      </span>
                                                    ))}
                                                </div>
                                              )}
                                              {log.methodFeedbackScore.criteriaScores.some(
                                                (c) => c.score === 0,
                                              ) && (
                                                <div className="space-y-1.5">
                                                  {log.methodFeedbackScore.criteriaScores
                                                    .filter(
                                                      (c) => c.score === 0,
                                                    )
                                                    .map((c) => (
                                                      <div
                                                        key={c.id}
                                                        className="flex gap-3 items-start px-3 py-2.5 rounded-lg bg-red-50 border border-red-100"
                                                      >
                                                        <span className="text-red-500 text-sm font-bold mt-0.5 shrink-0">
                                                          ✗
                                                        </span>
                                                        <div>
                                                          <p className="text-sm font-semibold text-red-700">
                                                            {c.label}
                                                          </p>
                                                          {c.reason && (
                                                            <p className="text-sm text-slate-600 mt-0.5 leading-relaxed">
                                                              {c.reason}
                                                            </p>
                                                          )}
                                                        </div>
                                                      </div>
                                                    ))}
                                                </div>
                                              )}
                                            </div>
                                          )}
                                          {log.methodFeedback && (
                                            <p className="text-base text-slate-700 leading-relaxed whitespace-pre-line">
                                              {log.methodFeedback}
                                            </p>
                                          )}
                                          {log.methodFeedbackRetryHint && (
                                            <p className="text-base font-bold text-slate-900 leading-relaxed mt-3">
                                              {log.methodFeedbackRetryHint}
                                            </p>
                                          )}
                                        </div>
                                      )}
                                  </>
                                )}

                              {(log.technique !== "Technique Selection" ||
                                log.level !== 3 ||
                                log.methodStepCompleted) && (
                                <div
                                  className={cn(
                                    "space-y-3",
                                    log.technique === "Technique Selection" &&
                                      log.level === 3 &&
                                      log.methodStepCompleted &&
                                      "p-5 rounded-xl border border-slate-200 bg-slate-50/70",
                                  )}
                                >
                                  {log.technique === "Technique Selection" &&
                                    log.level === 3 &&
                                    log.methodStepCompleted && (
                                      <>
                                        <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
                                          <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
                                            Step 2: Write Your Prompt
                                          </p>
                                          {!log.submittedPrompt &&
                                            !log.promptAwaitingRetry && (
                                            <p className="text-xs font-semibold text-slate-600">
                                              Attempt{" "}
                                              {(log.promptAttempts ?? 0) + 1} of
                                              2
                                            </p>
                                          )}
                                        </div>
                                        <p className="text-sm text-slate-700 leading-relaxed">
                                          Based on the method feedback above,
                                          use the correct prompting technique,
                                          write your full prompt and submit it.
                                        </p>
                                      </>
                                    )}
                                  <div className="space-y-3">
                                    {log.submittedPrompt ? (
                                      <textarea
                                        readOnly
                                        value={log.submittedPrompt}
                                        className="w-full bg-slate-50 border border-slate-200 rounded-xl py-5 px-8 shadow-sm transition-all text-base resize-none min-h-[120px] text-slate-700"
                                      />
                                    ) : (
                                      <>
                                        <textarea
                                          autoFocus
                                          placeholder="Compose your prompt..."
                                          value={promptDrafts[log.id] || ""}
                                          disabled={isWaitingForResult}
                                          onChange={(event) =>
                                            setPromptDrafts((prev) => ({
                                              ...prev,
                                              [log.id]: event.target.value,
                                            }))
                                          }
                                          className={cn(
                                            "w-full bg-white border border-slate-200 rounded-xl py-5 px-8 focus:outline-none focus:border-brand-pink shadow-sm transition-all text-base resize-none min-h-[120px]",
                                            isWaitingForResult &&
                                              "bg-slate-50 text-slate-600 cursor-wait",
                                          )}
                                          onKeyDown={(event) => {
                                            if (isWaitingForResult) {
                                              return;
                                            }
                                            if (
                                              event.key === "Enter" &&
                                              (event.metaKey || event.ctrlKey)
                                            ) {
                                              event.preventDefault();
                                              handlePromptSubmit(
                                                promptDrafts[log.id] || "",
                                                log.id,
                                              );
                                            }
                                          }}
                                        />
                                        <button
                                          type="button"
                                          disabled={
                                            isWaitingForResult ||
                                            !(
                                              promptDrafts[log.id] || ""
                                            ).trim()
                                          }
                                          onClick={() => {
                                            handlePromptSubmit(
                                              promptDrafts[log.id] || "",
                                              log.id,
                                            );
                                          }}
                                          className={cn(
                                            "w-full inline-flex items-center justify-center gap-2 py-3 rounded-xl font-bold text-sm uppercase tracking-[0.14em] transition-all",
                                            isWaitingForResult ||
                                              !(
                                                promptDrafts[log.id] || ""
                                              ).trim()
                                              ? "bg-slate-200 text-slate-500 cursor-not-allowed"
                                              : "gradient-bg text-white shadow-lg shadow-brand-pink/20 hover:scale-[1.01]",
                                          )}
                                        >
                                          {isWaitingForResult ? (
                                            <>
                                              <Loader2 className="w-4 h-4 animate-spin" />
                                              Reviewing...
                                            </>
                                          ) : (log.promptAttempts ?? 0) === 0 ? (
                                            "Submit Prompt"
                                          ) : (
                                            "Submit final attempt"
                                          )}
                                        </button>
                                        <p className="text-xs text-slate-500">
                                          Press Cmd/Ctrl + Enter to submit
                                        </p>
                                      </>
                                    )}
                                  </div>
                                  {log.technique === "Technique Selection" &&
                                    log.level === 3 &&
                                    log.methodStepCompleted &&
                                    log.promptAwaitingRetry &&
                                    log.promptStepFeedback &&
                                    renderScoredFeedback(
                                      "Prompt Feedback",
                                      log.promptStepFeedback,
                                      log.promptStepFeedbackScore,
                                      <button
                                        type="button"
                                        onClick={() =>
                                          handlePromptTryAgain(log.id)
                                        }
                                        className="w-full py-3 rounded-xl font-bold text-sm uppercase tracking-[0.14em] gradient-bg text-white shadow-lg shadow-brand-pink/20 hover:scale-[1.01] transition-all"
                                      >
                                        Try again
                                      </button>,
                                    )}
                                  {log.technique === "Technique Selection" &&
                                    log.level === 3 &&
                                    log.methodStepCompleted &&
                                    !log.promptAwaitingRetry &&
                                    log.previousPromptFeedback && (
                                      <div className="space-y-3">
                                        <button
                                          type="button"
                                          onClick={() =>
                                            togglePreviousPromptFeedback(
                                              log.id,
                                            )
                                          }
                                          className="inline-flex items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100"
                                        >
                                          {log.showPreviousPromptFeedback
                                            ? "Hide first attempt"
                                            : "View first attempt"}
                                        </button>
                                        {log.showPreviousPromptFeedback && (
                                          <>
                                            {log.previousPrompt && (
                                              <div className="space-y-2">
                                                <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-500">
                                                  First Prompt
                                                </p>
                                                <textarea
                                                  readOnly
                                                  value={log.previousPrompt}
                                                  className="w-full bg-slate-50 border border-slate-200 rounded-xl py-4 px-5 shadow-sm text-base resize-none min-h-[96px] text-slate-700"
                                                />
                                              </div>
                                            )}
                                            {renderScoredFeedback(
                                              "First Prompt Feedback",
                                              log.previousPromptFeedback,
                                              log.previousPromptFeedbackScore,
                                            )}
                                          </>
                                        )}
                                      </div>
                                    )}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {log.type === "review" && log.reviewType === "choice" && (
                        <div
                          className={cn(
                            "p-8 border rounded-xl markdown-content",
                            log.isCorrect === false
                              ? "bg-red-50/30 border-red-100"
                              : "bg-emerald-50/30 border-emerald-100",
                          )}
                        >
                          <ReactMarkdown
                            components={{
                              p: ({ children }) => (
                                <p
                                  className={cn(
                                    "text-base leading-relaxed italic font-serif",
                                    log.isCorrect === false
                                      ? "text-red-900"
                                      : "text-emerald-900",
                                  )}
                                >
                                  {children}
                                </p>
                              ),
                              strong: ({ children }) => (
                                <strong
                                  className={cn(
                                    "font-bold",
                                    log.isCorrect === false
                                      ? "text-red-950"
                                      : "text-emerald-950",
                                  )}
                                >
                                  {children}
                                </strong>
                              ),
                            }}
                          >
                            {log.content}
                          </ReactMarkdown>
                        </div>
                      )}

                      {log.type === "review" &&
                        log.reviewType === "feedback" && (
                          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                            <div className="p-6 space-y-5">
                              {log.generatedResponse && (
                                <div className="p-5 bg-slate-50 rounded-xl border border-slate-100">
                                  <div className="flex items-center justify-between gap-4 mb-3">
                                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-brand-pink">
                                      Here is the response generated from your
                                      prompt:
                                    </p>
                                    {log.generatedResponse.length > 700 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedResults((prev) => ({
                                            ...prev,
                                            [log.id]: !prev[log.id],
                                          }))
                                        }
                                        className="text-sm font-semibold text-slate-500 hover:text-slate-700"
                                      >
                                        {expandedResults[log.id]
                                          ? "Collapse"
                                          : "Expand"}
                                      </button>
                                    )}
                                  </div>

                                  <div className="relative">
                                    <div
                                      className={cn(
                                        "leading-relaxed text-slate-700 text-base markdown-content",
                                        !expandedResults[log.id] &&
                                          log.generatedResponse.length > 700 &&
                                          "max-h-64 overflow-hidden",
                                      )}
                                    >
                                      <ReactMarkdown
                                        components={{
                                          p: ({ children }) => (
                                            <p className="mb-3 last:mb-0">
                                              {children}
                                            </p>
                                          ),
                                          ul: ({ children }) => (
                                            <ul className="space-y-2 my-4 list-disc pl-5">
                                              {children}
                                            </ul>
                                          ),
                                          ol: ({ children }) => (
                                            <ol className="space-y-2 my-4 list-decimal pl-5">
                                              {children}
                                            </ol>
                                          ),
                                          li: ({ children }) => (
                                            <li className="text-slate-700">
                                              {children}
                                            </li>
                                          ),
                                          strong: ({ children }) => (
                                            <strong className="font-semibold text-slate-900">
                                              {children}
                                            </strong>
                                          ),
                                        }}
                                      >
                                        {log.generatedResponse}
                                      </ReactMarkdown>
                                    </div>

                                    {!expandedResults[log.id] &&
                                      log.generatedResponse.length > 700 && (
                                        <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-slate-50 to-transparent pointer-events-none" />
                                      )}
                                  </div>
                                </div>
                              )}

                              <div className="flex items-center justify-between gap-4">
                                <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500">
                                  Feedback
                                </p>
                                {log.feedbackScore && (
                                  <span
                                    className={cn(
                                      "px-3 py-1 rounded-full text-xs font-semibold",
                                      log.feedbackScore.grade === "green"
                                        ? "bg-emerald-100 text-emerald-700"
                                        : log.feedbackScore.grade === "yellow"
                                          ? "bg-amber-100 text-amber-700"
                                          : "bg-red-100 text-red-700",
                                    )}
                                  >
                                    {log.feedbackScore.grade === "green"
                                      ? "Great job!"
                                      : log.feedbackScore.grade === "yellow"
                                        ? "Getting there!"
                                        : "Keep practicing!"}
                                  </span>
                                )}
                              </div>

                              {log.feedbackScore && (
                                <div className="space-y-2">
                                  {log.feedbackScore.criteriaScores.some(
                                    (c) => c.score === 1,
                                  ) && (
                                    <div className="flex flex-wrap gap-2">
                                      {log.feedbackScore.criteriaScores
                                        .filter((c) => c.score === 1)
                                        .map((c) => (
                                          <span
                                            key={c.id}
                                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-50 border border-emerald-100"
                                          >
                                            <span className="text-emerald-600 text-sm font-bold">
                                              ✓
                                            </span>
                                            <span className="text-sm font-medium text-emerald-700">
                                              {c.label}
                                            </span>
                                          </span>
                                        ))}
                                    </div>
                                  )}
                                  {log.feedbackScore.criteriaScores.some(
                                    (c) => c.score === 0,
                                  ) && (
                                    <div className="space-y-1.5">
                                      {log.feedbackScore.criteriaScores
                                        .filter((c) => c.score === 0)
                                        .map((c) => (
                                          <div
                                            key={c.id}
                                            className="flex gap-3 items-start px-3 py-2.5 rounded-lg bg-red-50 border border-red-100"
                                          >
                                            <span className="text-red-500 text-sm font-bold mt-0.5 shrink-0">
                                              ✗
                                            </span>
                                            <div>
                                              <p className="text-sm font-semibold text-red-700">
                                                {c.label}
                                              </p>
                                              {c.reason && (
                                                <p className="text-sm text-slate-600 mt-0.5 leading-relaxed">
                                                  {c.reason}
                                                </p>
                                              )}
                                            </div>
                                          </div>
                                        ))}
                                    </div>
                                  )}
                                </div>
                              )}

                              {log.content && (
                                <p className="text-base text-slate-700 leading-relaxed">
                                  {log.content}
                                </p>
                              )}

                              {log.referencePrompt && (
                                <div className="p-5 bg-indigo-50/60 rounded-xl border border-indigo-100">
                                  <div className="flex items-center justify-between gap-4 mb-3">
                                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-indigo-700">
                                      Sample Answer
                                    </p>
                                    {log.referencePrompt.length > 520 && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setExpandedResults((prev) => ({
                                            ...prev,
                                            [`${log.id}-reference`]:
                                              !prev[`${log.id}-reference`],
                                          }))
                                        }
                                        className="text-sm font-semibold text-indigo-600 hover:text-indigo-800"
                                      >
                                        {expandedResults[`${log.id}-reference`]
                                          ? "Collapse"
                                          : "Expand"}
                                      </button>
                                    )}
                                  </div>
                                  <p className="text-sm text-indigo-800 mb-3">
                                    Compare this reference with your own prompt
                                    to identify what constraints or structure
                                    you can improve next.
                                  </p>
                                  <div className="relative">
                                    <pre
                                      className={cn(
                                        "text-sm leading-relaxed text-slate-800 whitespace-pre-wrap break-words bg-white border border-indigo-100 rounded-lg p-4",
                                        !expandedResults[
                                          `${log.id}-reference`
                                        ] &&
                                          log.referencePrompt.length > 520 &&
                                          "max-h-56 overflow-hidden",
                                      )}
                                    >
                                      {log.referencePrompt}
                                    </pre>
                                    {!expandedResults[`${log.id}-reference`] &&
                                      log.referencePrompt.length > 520 && (
                                        <div className="absolute inset-x-0 bottom-0 h-10 bg-gradient-to-t from-white to-transparent pointer-events-none rounded-b-lg" />
                                      )}
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                      {log.type === "completion" && (
                        <div className="p-10 rounded-3xl border border-brand-pink/15 bg-white shadow-sm space-y-8">
                          <div className="space-y-3">
                            <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-pink">
                              Course Complete
                            </p>
                            <h3 className="text-4xl font-serif font-light text-slate-900">
                              You completed Prompt Mentor
                            </h3>
                            <p className="text-lg text-slate-600 leading-relaxed">
                              You practiced the core techniques and technique
                              selection in this tutor and completed all 8
                              exercises.
                            </p>
                          </div>

                          <div className="grid grid-cols-1 gap-4">
                            {MODULES.map((module) => (
                              <div
                                key={module.id}
                                className="p-5 rounded-2xl border border-slate-100 bg-slate-50/60"
                              >
                                <p className="text-base font-semibold text-slate-900">
                                  {module.id}
                                </p>
                                <p className="text-base text-slate-600 mt-1">
                                  {TECHNIQUE_SUMMARIES[module.id]}
                                </p>
                              </div>
                            ))}
                          </div>

                          <div className="flex flex-col sm:flex-row gap-3">
                            <button
                              type="button"
                              onClick={handleReset}
                              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl border border-slate-200 bg-white text-slate-700 font-semibold hover:border-slate-300 transition-colors"
                            >
                              <Home className="w-4 h-4" />
                              Go Back Home
                            </button>
                            <button
                              type="button"
                              onClick={handleRestartTrack}
                              className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl gradient-bg text-white font-semibold"
                            >
                              <RotateCcw className="w-4 h-4" />
                              Practice Again
                            </button>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  ))}
                </AnimatePresence>

                {isWaitingForResult && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="flex items-center gap-4 text-slate-400"
                  >
                    <div className="flex gap-1.5">
                      <div className="w-1.5 h-1.5 rounded-full bg-brand-pink animate-bounce" />
                      <div className="w-1.5 h-1.5 rounded-full bg-brand-orange animate-bounce delay-100" />
                      <div className="w-1.5 h-1.5 rounded-full bg-brand-pink animate-bounce delay-200" />
                    </div>
                    <div className="flex flex-col gap-1">
                      <span className="text-xs font-bold uppercase tracking-[0.14em]">
                        Reviewing your prompt
                      </span>
                      <span className="text-xs text-slate-400 normal-case tracking-normal">
                        If the class is busy, this may take a little longer.
                      </span>
                    </div>
                  </motion.div>
                )}
              </div>
            </div>
          </div>

          <div className="absolute bottom-0 left-0 lg:left-56 xl:left-64 right-0 p-6 lg:p-8 bg-gradient-to-t from-[#fcfcfc] via-[#fcfcfc] to-transparent pointer-events-none">
            <div className="max-w-md mx-auto pointer-events-auto">
              {isModuleIntro && (
                <button
                  onClick={() => proceedToLevel(1)}
                  className="w-full py-4 gradient-bg text-white rounded-xl font-bold text-sm uppercase tracking-[0.14em] shadow-lg shadow-brand-pink/20 hover:scale-[1.01] transition-all"
                >
                  Begin Practice
                </button>
              )}

              {!isModuleIntro && pendingAction && !isWaitingForResult && (
                <button
                  onClick={handleContinue}
                  className="w-full py-4 gradient-bg text-white rounded-xl font-bold text-sm uppercase tracking-[0.14em] shadow-lg shadow-brand-pink/20 hover:scale-[1.01] transition-all"
                >
                  {getPendingActionLabel()}
                </button>
              )}
            </div>
          </div>
        </main>
      )}
    </div>
  );
}
