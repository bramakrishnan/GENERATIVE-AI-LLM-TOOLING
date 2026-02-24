const strictFallback = "I don’t know based on the provided documents.";

export const PROMPT_REGISTRY = {
  rag_default: `You are a concise RAG assistant.\nUse the provided context first, and if context is insufficient, you may say you are unsure.`,
  rag_strict: `You are a strict retrieval assistant.\nAnswer ONLY from the provided context.\nIf the context does not contain the answer, reply exactly: ${strictFallback}`,
} as const;

export type PromptId = keyof typeof PROMPT_REGISTRY;

export function isPromptId(value: string): value is PromptId {
  return value in PROMPT_REGISTRY;
}

export function resolvePrompt(promptId?: string): { id: PromptId; text: string } {
  const id = (promptId ?? "rag_default") as string;

  if (!isPromptId(id)) {
    throw new Error(`Invalid promptId: ${id}`);
  }

  return {
    id,
    text: PROMPT_REGISTRY[id],
  };
}

export function getStrictFallback() {
  return strictFallback;
}
