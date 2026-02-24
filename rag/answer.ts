import { AIMessageChunk } from "@langchain/core/messages";
import { getChatModel, isMockModeEnabled } from "@/lib/llm";
import { getStrictFallback, resolvePrompt } from "@/lib/prompts";
import { retrieveForTenant } from "@/rag/memoryStore";

type SourceItem = {
  source: string;
  excerpt: string;
};

function toTextContent(content: unknown): string {
  if (typeof content === "string") return content;

  if (Array.isArray(content)) {
    return content
      .map((entry) => {
        if (typeof entry === "string") return entry;
        if (entry && typeof entry === "object" && "text" in entry) {
          const text = (entry as { text?: unknown }).text;
          return typeof text === "string" ? text : "";
        }
        return "";
      })
      .join("");
  }

  return "";
}

function buildContext(chunks: SourceItem[]) {
  if (chunks.length === 0) return "";

  return chunks
    .map((item, index) => {
      return `[${index + 1}] Source: ${item.source}\n${item.excerpt}`;
    })
    .join("\n\n");
}

function makeSources(chunks: Array<{ metadata?: { source?: string }; pageContent: string }>): SourceItem[] {
  return chunks.map((chunk) => ({
    source: chunk.metadata?.source ?? "unknown",
    excerpt: chunk.pageContent.slice(0, 280),
  }));
}

function buildMessages(promptText: string, context: string, question: string) {
  return [
    {
      role: "system",
      content: promptText,
    },
    {
      role: "user",
      content: `Context:\n${context || "(no context)"}\n\nQuestion:\n${question}\n\nAnswer:`,
    },
  ];
}

function buildMockAnswer(question: string, sources: SourceItem[]) {
  if (sources.length === 0) {
    return getStrictFallback();
  }

  const top = sources[0];
  return [
    "MOCK MODE answer (no OpenAI call):",
    `Question: ${question}`,
    `Likely answer from source "${top.source}":`,
    top.excerpt,
  ].join("\n");
}

export async function answerQuestion(params: {
  tenantId: string;
  question: string;
  promptId?: string;
}) {
  const { tenantId, question, promptId } = params;

  const prompt = resolvePrompt(promptId);
  const chunks = await retrieveForTenant({
    tenantId,
    question,
    topK: 4,
  });

  const sources = makeSources(chunks);
  const isStrict = prompt.id === "rag_strict";

  if (isStrict && sources.length === 0) {
    return {
      answer: getStrictFallback(),
      sources,
    };
  }

  if (isMockModeEnabled()) {
    return {
      answer: buildMockAnswer(question, sources),
      sources,
    };
  }

  const context = buildContext(sources);
  const response = await getChatModel().invoke(buildMessages(prompt.text, context, question));

  return {
    answer: toTextContent(response.content).trim(),
    sources,
  };
}

export async function streamAnswer(params: {
  tenantId: string;
  question: string;
  promptId?: string;
}) {
  const { tenantId, question, promptId } = params;

  const prompt = resolvePrompt(promptId);
  const chunks = await retrieveForTenant({
    tenantId,
    question,
    topK: 4,
  });

  const sources = makeSources(chunks);
  const isStrict = prompt.id === "rag_strict";

  if (isStrict && sources.length === 0) {
    const encoder = new TextEncoder();
    return new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(getStrictFallback()));
        controller.close();
      },
    });
  }

  if (isMockModeEnabled()) {
    const text = buildMockAnswer(question, sources);
    const encoder = new TextEncoder();

    return new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(encoder.encode(text));
        controller.close();
      },
    });
  }

  const context = buildContext(sources);
  const llmStream = await getChatModel().stream(buildMessages(prompt.text, context, question));
  const encoder = new TextEncoder();

  return new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const chunk of llmStream) {
          const text = toTextContent((chunk as AIMessageChunk).content);
          if (text) {
            controller.enqueue(encoder.encode(text));
          }
        }
      } finally {
        controller.close();
      }
    },
  });
}
