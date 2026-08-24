export type Technique = 'Zero-shot' | 'Few-shot' | 'Chain-of-Thought' | 'Technique Selection';

export type PromptingMethod = 'Zero-shot' | 'Few-shot' | 'Chain-of-Thought';

export type Level = 1 | 2 | 3;

export type FlowStage = 'start' | 'learning' | 'done';

export type PendingAction =
  | { kind: 'level'; level: Level }
  | { kind: 'module'; technique: Technique }
  | { kind: 'complete' };

export interface CriterionScore {
  id: string;
  label: string;
  score: 0 | 1;
  reason: string;
}

export interface FeedbackScore {
  totalScore: number;
  maxScore: number;
  grade: 'green' | 'yellow' | 'red';
  criteriaScores: CriterionScore[];
}

export interface LogEntry {
  id: string;
  type: 'intro' | 'build' | 'predict' | 'result' | 'review' | 'completion';
  content: string;
  prediction?: string;
  prompt?: string;
  generatedResponse?: string;
  selectedChoice?: string;
  /** Technique Selection L1 MCQ: submission count (max 2). */
  mcqAttempts?: number;
  /** After a wrong L1 answer, choices stay locked until Try Again. */
  mcqAwaitingRetry?: boolean;
  choiceFeedback?: string;
  choiceRetryHint?: string;
  selectedMethod?: PromptingMethod;
  selectedRationale?: string;
  methodStepCompleted?: boolean;
  /** Technique Selection L2 step 1: number of method submissions (max 2). */
  methodSelectionAttempts?: number;
  methodFeedback?: string;
  /** Shown in bold below method feedback when another Step 1 attempt is allowed. */
  methodFeedbackRetryHint?: string;
  methodFeedbackScore?: FeedbackScore;
  isCorrect?: boolean;
  explanation?: string;
  technique?: Technique;
  level?: Level;
  submittedPrompt?: string;
  /** Technique Selection L3 Step 2: prompt submission count (max 2). */
  promptAttempts?: number;
  /** After a weak first prompt, the editor stays locked until Try Again. */
  promptAwaitingRetry?: boolean;
  promptStepFeedback?: string;
  promptStepFeedbackScore?: FeedbackScore;
  promptStepRetryHint?: string;
  previousPrompt?: string;
  previousPromptFeedback?: string;
  previousPromptFeedbackScore?: FeedbackScore;
  showPreviousPromptFeedback?: boolean;
  title?: string;
  task?: string;
  reviewType?: 'choice' | 'feedback';
  comparisonBad?: string;
  comparisonGood?: string;
  feedbackScore?: FeedbackScore;
  referencePrompt?: string;
  timestamp: number;
}

export interface RubricCriterion {
  id: string;
  label: string;
  description: string;
}

export interface Rubric {
  criteria: RubricCriterion[];
  thresholds: {
    green: number;
    yellow: number;
  };
}

export interface ModuleLevel {
  title: string;
  task: string;
  /** Methodology hint only—must not restate the reference answer. */
  hint?: string;
  options?: string[];
  choices?: {
    text: string;
    isCorrect: boolean;
    explanation: string;
    /** First-attempt hint only. Must not name the correct option. */
    retryFeedback?: string;
  }[];
  blanks?: string[];
  template?: string;
  referencePrompt?: string;
  referenceMethod?: PromptingMethod;
  referenceRationale?: string;
  /** For Technique Selection L3: why each non-reference method is a poor fit for this task. */
  incorrectMethodFeedback?: Partial<Record<PromptingMethod, string>>;
  rubric?: Rubric;
  /** For Level 2 diagnostic MCQ: the sample prompt learners analyze to identify a missing criterion. */
  diagnosticPrompt?: string;
}

export interface ModuleContent {
  badExample: string;
  goodExample: string;
  instruction: string;
  levels: { [key in Level]: ModuleLevel };
}

export interface Module {
  id: Technique;
  title: string;
  description: string;
  content: ModuleContent;
}
