import { Module, PromptingMethod, Rubric } from "./types";

export const ZERO_SHOT_RUBRIC: Rubric = {
  criteria: [
    {
      id: "specificity",
      label: "Specificity",
      description: "The task is clearly and precisely defined",
    },
    {
      id: "audience",
      label: "Audience",
      description: "The target audience or context is specified",
    },
    {
      id: "format",
      label: "Format",
      description: "The desired output format is indicated",
    },
    {
      id: "constraints",
      label: "Constraints",
      description: "Length, exclusions, or other boundaries are set",
    },
  ],
  thresholds: { green: 3, yellow: 2 },
};

export const FEW_SHOT_RUBRIC: Rubric = {
  criteria: [
    {
      id: "pattern_consistency",
      label: "Pattern Consistency",
      description:
        "Input/output format is highly uniform and easy for the model to follow",
    },
    {
      id: "representational_logic",
      label: "Representational Logic",
      description:
        "Examples demonstrate the transformation rule across different variations",
    },
    {
      id: "completion_trigger",
      label: "Completion Trigger",
      description:
        "Prompt ends with the final label so the model continues correctly",
    },
    {
      id: "constraints",
      label: "Constraints",
      description:
        "Prompt includes useful response constraints and avoids unnecessary extra text",
    },
  ],
  thresholds: { green: 3, yellow: 2 },
};

export const COT_RUBRIC: Rubric = {
  criteria: [
    {
      id: "reasoning_trigger",
      label: "Reasoning Trigger",
      description: "Explicitly asks the model to show reasoning step by step",
    },
    {
      id: "logic_sequencing",
      label: "Logic Sequencing",
      description:
        "Includes all relevant chronological facts and relationships",
    },
    {
      id: "specificity",
      label: "Specificity",
      description: "Goal and scenario details are clearly defined",
    },
    {
      id: "format",
      label: "Format",
      description:
        "Prompt is structured for multi-step reasoning instead of a one-line answer",
    },
  ],
  thresholds: { green: 3, yellow: 2 },
};

export const TECHNIQUE_SELECTION_RUBRIC: Rubric = {
  criteria: [
    {
      id: "technique_fit",
      label: "Technique Fit",
      description:
        "Selects the most appropriate technique for the task and model behavior needed",
    },
    {
      id: "technique_signal",
      label: "Technique Signal",
      description: "Prompt structure clearly reflects the chosen technique",
    },
    {
      id: "execution_quality",
      label: "Execution Quality",
      description:
        "Applies the selected technique correctly in the prompt structure",
    },
    {
      id: "output_control",
      label: "Output Control",
      description:
        "Includes clear constraints for output quality, format, or completeness",
    },
  ],
  thresholds: { green: 3, yellow: 2 },
};

export const METHOD_RATIONALE_RUBRIC: Rubric = {
  criteria: [
    {
      id: "method_correctness",
      label: "Method Correctness",
      description:
        "Selected method is appropriate for the scenario complexity and ambiguity",
    },
    {
      id: "rationale_quality",
      label: "Rationale Quality",
      description:
        "Rationale clearly explains why the selected method fits better than alternatives",
    },
  ],
  thresholds: { green: 2, yellow: 1 },
};

export const METHOD_OPTIONS: PromptingMethod[] = [
  "Zero-shot",
  "Few-shot",
  "Chain-of-Thought",
];

export const MODULES: Module[] = [
  {
    id: "Zero-shot",
    title: "Zero-shot Prompting",
    description:
      "Providing an AI model with a task or instruction without any previous examples of the desired output.",
    content: {
        badExample: "Explain photosynthesis.",
        goodExample:
          "Explain photosynthesis in 3 short paragraphs for an introductory biology class: one on the inputs, one on the chloroplast process, and one on the outputs. Use clear language and include one classroom-friendly analogy.",
        instruction:
          "### How to write a good Zero-shot prompt:\n1. **Be Specific:** Clearly define the topic, length, and format.\n2. **Set the Tone:** Specify if you want it to be professional, witty, or poetic.\n3. **Define the Audience:** Tell the AI who the content is for.\n4. **Add Constraints:** Mention what to include or exclude.",
        levels: {
          1: {
            title: "The Choice",
            task: "Select from given prompt examples. Which zero-shot prompt is more likely to give a high-quality, specific result for a class or lesson task?",
            hint: `### Hint
Strong **zero-shot** prompts spell out **format**, **length**, **audience**, and **topic scope**. Weak prompts only name a broad topic. Ask: which option forces a specific, usable deliverable?`,
            choices: [
              {
                text: "Summarize the causes of World War I.",
                isCorrect: false,
                explanation:
                  "This is too vague. The AI doesn't know the required length, format (essay vs bullet points), or grade level.",
              },
              {
                text: "Summarize the main causes of World War I in 4 bullet points for a high school history essay draft. Keep each point under 2 sentences.",
                isCorrect: true,
                explanation:
                  "This prompt gives a clear format (bullet points), length (4 points, under 2 sentences each), and context (high school essay).",
              },
            ],
          },
          2: {
            title: "Spot the Gap",
            task: "Look at the prompt below. Which Zero-shot rubric criterion is MISSING?",
            diagnosticPrompt: "Write a 3-paragraph summary of climate change causes for college students.",
            choices: [
              {
                text: "Specificity — the topic isn't clearly defined",
                isCorrect: false,
                explanation: "The topic (climate change causes) is clearly named, so Specificity is present.",
              },
              {
                text: "Audience — the target reader isn't specified",
                isCorrect: false,
                explanation: "College students are explicitly mentioned, so Audience is covered.",
              },
              {
                text: "Format — the output structure isn't described",
                isCorrect: false,
                explanation: "Three paragraphs is a concrete format, so Format is present.",
              },
              {
                text: "Constraints — no length limits or scope boundaries are set",
                isCorrect: true,
                explanation: "Correct. The prompt specifies paragraphs and audience but sets no word count, depth limit, or exclusions (e.g., 'don't include policy solutions'). Adding a constraint like 'keep each paragraph under 80 words' would strengthen it.",
              },
            ],
          },
          3: {
            title: "Application",
            task: 'Task: Write a prompt to explain "Photosynthesis" for an academic audience (students and instructors). Ensure your prompt is specific, sets a tone, defines the audience, and adds constraints (e.g., length or format).',
            hint: `### How to write a strong zero-shot prompt here
- **Be specific:** name the concept and what the explanation should cover.
- **Set the tone:** e.g. clear, educational, appropriate for class use.
- **Define the audience:** both students and instructors (or who reads it first).
- **Add constraints:** number of paragraphs or sections, approximate length, bullets vs prose.

You are only writing *instructions* for the model—not the biology content itself.`,
            referencePrompt:
              "Explain the concept of photosynthesis for an introductory biology class handout that can be used by both students and instructors. Use a clear and educational tone. Structure the explanation in 3-4 short paragraphs covering: what photosynthesis is, where it happens, and why it matters. Keep the total length under 200 words.",
            rubric: ZERO_SHOT_RUBRIC,
          },
        },
    },
  },
  {
    id: "Few-shot",
    title: "Few-shot Prompting",
    description:
      "Providing a few examples to guide the AI's output format or style.",
    content: {
        badExample:
          'These are easy: "2+2". These are hard: "Solve the system of equations." Now classify: "Write an essay on symbolism."',
        goodExample:
          'Item: "Summarize chapter 1" Category: Reading Task. Item: "Solve problem 5" Category: Quantitative Task. Item: "Write an essay on symbolism" Category:',
        instruction:
          '### How to write a good Few-shot prompt:\n1. **Consistency is Key:** Use the exact same format for every example.\n2. **Label Clearly:** Use labels like "Input:" and "Output:" or "Q:" and "A:".\n3. **Diverse Examples:** Provide a range of examples (e.g., positive, negative, and neutral).\n4. **End with a Trigger:** Finish with a trailing label (like "Output:") to signal the AI to start.',
        levels: {

          1: {
            title: "The Choice",
            task: "Select from given prompt examples. Which few-shot prompt better helps the AI classify academic tasks in a consistent format?",
            hint: `### Hint 
Few-shot works when every example uses the **same labels, spacing, and line shape**, and the prompt **ends with an unfinished last line** so the model continues the pattern. Inconsistent or mashed-together examples are harder to copy.`,
            choices: [
              {
                text: 'These are easy: "2+2". These are hard: "Solve the system of equations." Now classify: "Write an essay on symbolism."',
                isCorrect: false,
                explanation:
                  "The format is inconsistent and doesn't clearly separate each example for the AI to copy.",
              },
              {
                text: 'Task: "Summarize chapter 1" Type: Reading\nTask: "Solve problem 5" Type: Quantitative\nTask: "Write an essay on symbolism" Type:',
                isCorrect: true,
                explanation:
                  'Uses a clear, consistent "Task:" and "Type:" pattern so the AI can classify the last item the same way.',
              },
            ],
          },
          2: {
            title: "Spot the Gap",
            task: "Look at the few-shot prompt below. Which Few-shot rubric criterion is MISSING or WEAKEST?",
            diagnosticPrompt: 'Classify the following sources as "Primary" or "Secondary":\n\nInput: "A letter written by Charles Darwin in 1859."\nOutput: "Primary"\n\nInput: "A textbook chapter summarizing Darwin\'s theory of evolution."\nOutput: "Secondary"\n\nInput: "A research article written by Marie Curie in 1903."',
            choices: [
              {
                text: "Pattern Consistency — the input/output format is inconsistent across examples",
                isCorrect: false,
                explanation: "The format is consistent: every example uses the same 'Input:' / 'Output:' labels with identical spacing.",
              },
              {
                text: "Representational Logic — the examples don't demonstrate the classification rule",
                isCorrect: false,
                explanation: "Both examples clearly show the rule (first-hand source vs. derived commentary), so Representational Logic is present.",
              },
              {
                text: "Completion Trigger — the prompt doesn't end with an output label to signal the model",
                isCorrect: true,
                explanation: "Correct. The last entry ends at 'Input: ...' with no trailing 'Output:' label. Without that trigger, the model may not know it should produce a label next. Adding 'Output:' on a new line after the final input would fix this.",
              },
              {
                text: "Constraints — the allowed label values aren't defined",
                isCorrect: false,
                explanation: "The two allowed labels (Primary and Secondary) are shown clearly in the examples, so Constraints are present.",
              },
            ],
          },
          3: {

            title: "Application",
            task: 'Task: Create a few-shot prompt to classify academic support tips as "Time Management", "Learning Strategy", or "Assessment Prep". Provide at least 3 examples in a consistent format (e.g., Tip: ... Category: ...).',
            hint: `### Example *pattern* (different topic—illustration only)
Use a **fixed template** for every example, then leave the last category blank:

\`\`\`
Note: "Need budget sign-off by Friday" → Follow-up: Finance
Note: "Design review moved to Tuesday" → Follow-up: Calendar
Note: "Pipeline is blocked on approvals" → Follow-up: Leadership
Note: [next note here] → Follow-up:
\`\`\`

Your real exercise uses **Time Management / Learning Strategy / Assessment Prep**—copy this *shape* with **your own** tip text (do not copy any model solution).`,
            referencePrompt:
              'Tip: "Break your study session into 25-minute blocks with 5-minute breaks."\nCategory: Time Management\n\nTip: "Use concept maps to connect key ideas from each lecture."\nCategory: Learning Strategy\n\nTip: "Practice with past exams under timed conditions."\nCategory: Assessment Prep\n\nTip: "Review your notes within 24 hours of class."\nCategory:',
            rubric: FEW_SHOT_RUBRIC,
          },
        },
    },
  },
  {
    id: "Chain-of-Thought",
    title: "Chain-of-Thought (CoT)",
    description:
      'Encouraging the AI to "think out loud" or show its reasoning steps.',
    content: {
        badExample:
          "Choose the fastest route from City A to City D for a fragile chemistry package.",
        goodExample:
          "A school must deliver a fragile chemistry apparatus from City A to City D. Think step by step: compare total cost after insurance, risk of damage, and time for each route, then choose the best route under the $40 budget.",
        instruction:
          '### How to write a good Chain-of-Thought prompt:\n1. **Use Triggers:** Phrases like "Let\'s think step by step" or "Show your reasoning" are powerful.\n2. **Decompose Tasks:** Break complex problems into smaller, logical sub-tasks.\n3. **Provide a Path:** Sometimes showing one example of the reasoning process helps the AI follow suit.\n4. **Verify Steps:** Ask the AI to double-check its own logic at the end.',
        levels: {

          1: {
            title: "The Choice",
            task: "Select from given prompt examples. Scenario: Your school needs to deliver a fragile chemistry apparatus from City A to City D. Route 1 costs $40 with 5% damage risk and takes 4 hours. Route 2 costs $30 with 20% risk and takes 3 hours. If risk is over 15%, insurance adds $15. Which prompt best uses Chain-of-Thought?",
            hint: `### Hint 
Strong **Chain-of-Thought** prompts **order** the work: compute costs (with rules like insurance), compare risk and time, check constraints, *then* recommend. Prompts that ask for a final choice in one jump usually skip that scaffolding.`,
            choices: [
              {
                text: "Choose the best route for the school package.",
                isCorrect: false,
                explanation:
                  "This asks for an answer but gives no reasoning structure, so the model may skip key trade-offs.",
              },
              {
                text: "Think step by step: calculate total cost for each route including insurance when applicable, compare risk and delivery time, check the $40 budget constraint, then recommend the best route with a brief justification.",
                isCorrect: true,
                explanation:
                  "This explicitly sequences the reasoning steps and forces constraint checking before a final recommendation.",
              },
              {
                text: "Pick Route 1 unless Route 2 is cheaper.",
                isCorrect: false,
                explanation:
                  "This is an oversimplified rule and does not instruct the model to reason through risk penalties and constraints.",
              },
            ],
          },
          2: {
            title: "Spot the Gap",
            task: "Look at the Chain-of-Thought prompt below. Which CoT rubric criterion is MISSING?",
            diagnosticPrompt: "Solve this problem step by step, numbering each step: A class of 30 students needs to be divided into groups of 4 for a project. How many complete groups can be formed, and how many students will be left over?",
            choices: [
              {
                text: "Reasoning Trigger — the prompt doesn't ask the model to think step by step",
                isCorrect: false,
                explanation: "'Step by step' is explicitly stated, so the Reasoning Trigger is present.",
              },
              {
                text: "Logic Sequencing — no numbered or ordered steps are requested",
                isCorrect: false,
                explanation: "'Numbering each step' is explicitly requested, so Logic Sequencing is covered.",
              },
              {
                text: "Specificity — the task isn't described clearly enough for the model to solve",
                isCorrect: false,
                explanation: "The numbers (30 students, groups of 4) and the two questions are clearly stated, so Specificity is present.",
              },
              {
                text: "Format — no instruction on how to present the final answer",
                isCorrect: true,
                explanation: "Correct. The prompt asks for numbered steps but doesn't say how the final answer should look — a sentence, a table, bold numbers? Adding something like 'State the final answer in one sentence at the end' would complete this criterion.",
              },
            ],
          },
          3: {

            title: "Application",
            task: 'Write a Chain-of-Thought prompt for the "Green Logistics" puzzle.\n\nThe school must deliver a fragile chemistry apparatus from City A to City D.\nRoute 1: A-B-D, cost $40, risk 5%, time 4h.\nRoute 2: A-C-D, cost $30, risk 20%, time 3h.\n\nConstraint: budget is $40, and if risk is over 15%, insurance adds $15.\nYour prompt should make the AI reason step by step and choose the best route.',
            hint: `### Structure your Chain-of-Thought prompt
1. Restate **both routes** with cost, risk %, and time.
2. State the **insurance rule** and **budget** in your own words.
3. Ask the model to compute **each route’s total cost** (including insurance when the rule fires).
4. Then compare **risk vs. time**, check the budget, and **only then** pick a route.

Phrases like *think step by step* or *show reasoning before the final answer* help signal CoT.`,
            referencePrompt:
              "A school needs to deliver a fragile chemistry apparatus from City A to City D. Route 1 (A-B-D): cost $40, risk 5%, time 4 hours. Route 2 (A-C-D): cost $30, risk 20%, time 3 hours. If risk is over 15%, insurance adds $15. Budget limit is $40. Think step by step: (1) compute total cost for each route including insurance when needed, (2) compare risk and delivery time, (3) verify budget compliance, and (4) recommend the best route with a short justification.",
            rubric: COT_RUBRIC,
          },
        },
    },
  },
  {
    id: "Technique Selection",
    title: "Technique Selection",
    description:
      "Selecting the best prompt engineering technique for a task, then applying it effectively.",
    content: {
        badExample:
          "Task: Build a nuanced synthesis across conflicting abstracts.\nTechnique: Zero-shot\nPrompt:\nSummarize these abstracts quickly.",
        goodExample:
          "Task: Build a nuanced synthesis across conflicting abstracts.\nTechnique: Chain-of-Thought\nPrompt:\nThink step by step: identify each paper's core claim, group agreements and disagreements, compare tensions, then propose one unified research question.",
        instruction: `### How to choose the right technique

Connect what you practiced in **Zero-shot**, **Few-shot**, and **Chain-of-Thought** to coursework and research tasks: match the **task pattern** to the **prompt structure** you will use.

| Technique | What it is (in your prompt) | When to choose it |
| :--- | :--- | :--- |
| **Zero-shot** | One detailed instruction—**no examples**. You spell out goal, audience, tone, output shape, and limits in plain language. | A **single** deliverable where you can describe "good output" clearly without demonstrating examples (one essay plan, one lab handout spec, one email brief). |
| **Few-shot** | **Two or more parallel examples** with the **same labels and layout** every time, then a new case for the model to complete. | **Many similar lines**—labeling, rubric-style scoring, templated feedback—where **consistency across items** matters more than deep reasoning on each line. |
| **Chain-of-Thought (CoT)** | **Numbered steps** or phrases like *think step by step* so the model **shows reasoning before** the final answer. | **Trade-offs, constraints, conflicting evidence, or planning**—when skipping intermediate steps usually produces shallow or wrong conclusions. |

**Make your choice visible:** Shape your prompt so a reader can tell which technique you used—**examples** vs **explicit steps** vs **one rich instruction**—then write the full prompt accordingly.`,
        levels: {

          1: {
            title: "Technique Match",
            task: 'You are a Graduate Research Assistant comparing 10 abstracts about "AI in the Classroom." Some argue AI improves engagement, others argue it increases cognitive load. Your advisor wants a synthesis that maps disagreements and proposes a unified research question. Which prompting method is MOST suitable?',
            hint: `### Hint 
Ask whether the core work is **repeating a format** (Few-shot), **one-shot generation with tight specs** (Zero-shot), or **multi-step reasoning across tensions** (Chain-of-Thought). Synthesis across *conflicting claims* usually needs explicit reasoning, not just speed or tone examples.`,
            choices: [
              {
                text: "A. Zero-shot Prompting: The model can summarize papers instantly.",
                isCorrect: false,
                retryFeedback:
                  "Zero-shot can produce a quick summary, but this task needs more than a single-pass gloss. Look at what the advisor asked for: mapping disagreements and proposing a research question.",
                explanation:
                  "The correct answer is **C. Chain-of-Thought (CoT)**. Zero-shot can produce a quick summary, but this task needs multi-step comparative reasoning across conflicting abstracts—not a single-pass gloss. CoT makes the model extract opposing claims, compare tensions, and then propose a unified research question.",
              },
              {
                text: "B. Few-shot Prompting: Two synthesis examples will enforce formal tone.",
                isCorrect: false,
                retryFeedback:
                  "Few-shot can help tone and format, but matching a formal style is not the hard part here. The task is about working through contradictions, not copying an example layout.",
                explanation:
                  "The correct answer is **C. Chain-of-Thought (CoT)**. Few-shot can help tone and format, but the hard part here is reasoning through contradictions and mapping disagreements. CoT fits because it forces explicit steps: opposing claims, comparison, then a unified question.",
              },
              {
                text: "C. Chain-of-Thought (CoT): Extract opposing claims, compare tensions, then propose a unified question.",
                isCorrect: true,
                explanation:
                  "Correct. This is a multi-step reasoning task that benefits from explicit decomposition.",
              },
            ],
          },
          2: {
            title: "Technique Mismatch",
            task: 'A professor wants to use AI to answer a straightforward factual question: "What year was the Eiffel Tower built?" They chose Chain-of-Thought (CoT) prompting. Why is CoT NOT the best choice here?',
            diagnosticPrompt: 'Task: Answer the question "What year was the Eiffel Tower built?"\nTechnique chosen: Chain-of-Thought (CoT)\nPrompt: "Think step by step and show your reasoning to determine what year the Eiffel Tower was built."',
            choices: [
              {
                text: "CoT requires the AI to have access to real-time data to answer factual questions",
                isCorrect: false,
                explanation: "CoT is about structuring reasoning, not about data access. This isn't why it's a poor fit here.",
              },
              {
                text: "CoT prompts always produce too many tokens and are impractical for short questions",
                isCorrect: false,
                explanation: "Token length is a side effect, not the reason CoT mismatches this task.",
              },
              {
                text: "CoT encourages step-by-step reasoning, which adds unnecessary complexity to a task that just needs a direct factual answer",
                isCorrect: true,
                explanation: "Correct. CoT is designed for tasks requiring multi-step reasoning — comparisons, trade-offs, or structured analysis. A single factual lookup has no reasoning chain to show. Zero-shot with a clear instruction would be simpler and more efficient here.",
              },
              {
                text: "CoT only works when the user provides worked examples alongside the steps",
                isCorrect: false,
                explanation: "CoT doesn't require worked examples — that would be Few-shot. CoT just uses step-by-step reasoning triggers.",
              },
            ],
          },
          3: {

            title: "Application",
            task: "You are a Head TA for a course with 300 students and raw peer-feedback comments. You need to detect non-constructive language, assign Contribution Level (High/Medium/Low), and output: Student Name | Constructive (Y/N) | Contribution | TA Note.",
            hint: `### After you pick a method (Step 1)
For **high-volume rows** with a **rigid pipe format**, **Few-shot** often fits: write **2–3 complete example lines** that show the exact **Name | Constructive | Contribution | Note** pattern, then a line with **Input:** (or similar) waiting for the next comment.

Define **what "constructive" means** and **how you judge High/Medium/Low** in plain language. Invent **original** example names and comments—do not copy any reference solution.`,
            referenceMethod: "Few-shot",
            referenceRationale:
              "Few-shot is most efficient and accurate because this is a high-volume, pattern-driven formatting task where consistency is critical across many records.",
            incorrectMethodFeedback: {
              "Zero-shot":
                "A single instruction without parallel input/output examples makes it easy for the model to drift on the exact pipe-delimited shape, column meanings, and how you judge constructive tone across hundreds of different comments.",
              "Chain-of-Thought":
                "CoT shines when each answer needs visible multi-step reasoning; here the bottleneck is repeating the same rigid row template at scale. Examples anchor the pattern far more reliably than reasoning steps alone.",
            },
            referencePrompt:
              "Method: Few-shot\nRationale: High-volume formatting tasks need strict pattern consistency for reliable outputs.\nPrompt:\nYou are an Academic Administrative Assistant. Your task is to process peer feedback for a university course.\nCriteria for Contribution: High = led complex tasks or helped others; Medium = completed assigned tasks; Low = unresponsive or missed deadlines.\nConvert feedback into: Name | Constructive (Y/N) | Contribution | TA Note\nInput: 'Feedback for Sarah: She wrote the entire Python script and helped me debug my part. Very polite.'\nOutput: Sarah | Y | High | Led technical development and supported teammates.\nInput: 'Feedback for Mark: We did not hear from him for two weeks and had to finish his slides.'\nOutput: Mark | Y | Low | Unresponsive for a significant period; group covered his workload.\nInput: [Insert Student Feedback Text Here]\nOutput:",
            rubric: TECHNIQUE_SELECTION_RUBRIC,
          },
        },
    },
  },
];
