import { tool } from "ai";
import { z } from "zod";
import { useQuestionStore } from "@/lib/store/use-question-store";

export const ASK_USER_TOOL_NAME = "ask_user";

export class QuestionCancelledError extends Error {
  constructor() {
    super("Question cancelled");
    this.name = "QuestionCancelledError";
  }
}

const optionSchema = z.object({
  label: z.string().describe("Display text for the option."),
  description: z
    .string()
    .optional()
    .describe("Short explanation of what this option means."),
});

const questionSchema = z.object({
  header: z
    .string()
    .describe("Very short label for the question (max ~12 characters)."),
  question: z.string().describe("The full question to ask the user."),
  options: z
    .array(optionSchema)
    .max(3)
    .optional()
    .describe(
      "Provide 2–3 multiple-choice options when a choice is needed. For " +
        "open-ended input, omit `options` (the user gets a free-text field). " +
        "Never send exactly one option — add a second plausible alternative " +
        "or drop `options`. Users can always type their own answer.",
    ),
  multiple: z
    .union([z.boolean(), z.number().int().min(1).max(3)])
    .optional()
    .describe(
      "How many options may be picked. Omit or false for a single choice, " +
        "true for any number, or a number n to allow up to n picks. Use a " +
        "cap only when more picks would be incoherent.",
    ),
});

const answerSchema = z.object({
  question: z.string(),
  selected: z.array(z.string()),
  custom: z.string().optional(),
});

const askUserInputSchema = z.object({
  questions: z.array(questionSchema).min(1).max(5),
});
const askUserOutputSchema = z.object({
  skipped: z.boolean(),
  answers: z.array(answerSchema),
});

export type AskUserOption = z.infer<typeof optionSchema>;
export type AskUserQuestion = z.infer<typeof questionSchema>;
export type AskUserAnswer = z.infer<typeof answerSchema>;

/**
 * How many options this question allows to be picked at once. Derived from
 * `multiple`, clamped to the options that actually exist so a bad cap can
 * never lock the card.
 */
export const selectLimit = (question: AskUserQuestion): number => {
  const optionCount = question.options?.length ?? 0;
  if (question.multiple === true) return Math.max(optionCount, 1);
  if (typeof question.multiple !== "number") return 1;
  const cap = Math.max(question.multiple, 1);
  return optionCount > 0 ? Math.min(cap, optionCount) : cap;
};

export const isMultiSelect = (question: AskUserQuestion): boolean =>
  selectLimit(question) > 1;

export const questionMeta = (question: AskUserQuestion): string => {
  const parts: string[] = [question.header];
  if (isMultiSelect(question)) {
    const optionCount = question.options?.length ?? 0;
    const cap = selectLimit(question);
    parts.push(
      cap >= optionCount ? "Select all that apply" : `Select up to ${cap}`,
    );
  }
  return parts.filter(Boolean).join(" · ");
};

export const askUserToolSchemas = {
  [ASK_USER_TOOL_NAME]: { input: askUserInputSchema, output: askUserOutputSchema },
} as const;

export const askUserTools = (sessionId: string) => ({
  [ASK_USER_TOOL_NAME]: tool({
    title: "Ask User",
    description:
      "Ask the user one or more multiple-choice questions when requirements " +
      "are ambiguous or a decision is needed. Prefer this over guessing. " +
      "The user may also type a custom answer. Returns their selections.",
    inputSchema: askUserInputSchema,
    outputSchema: askUserOutputSchema,
    execute: async ({ questions }, { toolCallId, abortSignal }) => {
      const answers = await useQuestionStore.getState().requestAnswers({
        toolCallId,
        questions,
        sessionId,
        abortSignal,
      });

      if (abortSignal?.aborted) throw new QuestionCancelledError();
      if (!answers) return { skipped: true, answers: [] };

      return { skipped: false, answers };
    },
  }),
});

export type AskUserToolName = keyof ReturnType<typeof askUserTools>;
