import { Document } from "@langchain/core/documents";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import { MemoryVectorStore } from "@langchain/classic/vectorstores/memory";
import { getEmbeddings, isMockModeEnabled } from "@/lib/llm";

export type IngestDocInput = {
  source: string;
  text: string;
};

export type RagMetadata = {
  tenantId: string;
  source: string;
};

const splitter = new RecursiveCharacterTextSplitter({
  chunkSize: 1000,
  chunkOverlap: 150,
});

type RagGlobalState = {
  memoryStoreSingleton: MemoryVectorStore | null;
  mockChunks: Document<RagMetadata>[];
};

const globalForRag = globalThis as typeof globalThis & {
  __RAG_MEMORY_STATE__?: RagGlobalState;
};

const state: RagGlobalState =
  globalForRag.__RAG_MEMORY_STATE__ ??
  (globalForRag.__RAG_MEMORY_STATE__ = {
    memoryStoreSingleton: null,
    mockChunks: [],
  });

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "for",
  "from",
  "has",
  "he",
  "in",
  "is",
  "it",
  "its",
  "of",
  "on",
  "that",
  "the",
  "to",
  "was",
  "were",
  "will",
  "with",
  "what",
  "which",
  "who",
  "whom",
  "when",
  "where",
  "why",
  "how",
]);

function tokenize(text: string) {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((token) => Boolean(token) && !STOP_WORDS.has(token));
}

function scoreQuestionAgainstChunk(question: string, chunk: string) {
  const questionTokens = new Set(tokenize(question));
  if (questionTokens.size === 0) return 0;

  const chunkTokens = tokenize(chunk);
  let overlap = 0;

  for (const token of chunkTokens) {
    if (questionTokens.has(token)) overlap += 1;
  }

  return overlap;
}

function getMemoryStore() {
  if (!state.memoryStoreSingleton) {
    state.memoryStoreSingleton = new MemoryVectorStore(getEmbeddings());
  }

  return state.memoryStoreSingleton;
}

export async function ingestDocsForTenant(params: {
  tenantId: string;
  docs: IngestDocInput[];
}) {
  const { tenantId, docs } = params;

  const chunks: Document<RagMetadata>[] = [];

  for (const doc of docs) {
    const splitChunks = await splitter.splitText(doc.text);

    for (const chunk of splitChunks) {
      const trimmed = chunk.trim();
      if (!trimmed) continue;

      chunks.push(
        new Document({
          pageContent: trimmed,
          metadata: {
            tenantId,
            source: doc.source,
          },
        }),
      );
    }
  }

  if (chunks.length > 0) {
    if (isMockModeEnabled()) {
      state.mockChunks.push(...chunks);
    } else {
      await getMemoryStore().addDocuments(chunks);
    }
  }

  return {
    chunksAdded: chunks.length,
  };
}

export async function retrieveForTenant(params: {
  tenantId: string;
  question: string;
  topK?: number;
}) {
  const { tenantId, question, topK = 4 } = params;

  if (isMockModeEnabled()) {
    return state.mockChunks
      .filter((doc) => doc.metadata?.tenantId === tenantId)
      .map((doc) => ({
        doc,
        score: scoreQuestionAgainstChunk(question, doc.pageContent),
      }))
      .filter((entry) => entry.score > 0)
      .sort((left, right) => right.score - left.score)
      .slice(0, topK)
      .map((entry) => entry.doc);
  }

  return getMemoryStore().similaritySearch(question, topK, (doc) => {
    return doc.metadata?.tenantId === tenantId;
  });
}
