import { OpenAIEmbeddings, ChatOpenAI } from "@langchain/openai";

let embeddingsSingleton: OpenAIEmbeddings | null = null;
let chatSingleton: ChatOpenAI | null = null;

export function isMockModeEnabled() {
  return process.env.MOCK_MODE?.trim().toLowerCase() === "true";
}

function getRequiredApiKey() {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY is missing. Set it in .env.local and restart the dev server.");
  }

  return apiKey;
}

export function getEmbeddings() {
  if (isMockModeEnabled()) {
    throw new Error("Embeddings are disabled in MOCK_MODE=true");
  }

  if (!embeddingsSingleton) {
    embeddingsSingleton = new OpenAIEmbeddings({
      model: "text-embedding-3-small",
      apiKey: getRequiredApiKey(),
    });
  }

  return embeddingsSingleton;
}

export function getChatModel() {
  if (isMockModeEnabled()) {
    throw new Error("Chat model is disabled in MOCK_MODE=true");
  }

  if (!chatSingleton) {
    chatSingleton = new ChatOpenAI({
      model: "gpt-5-mini",
      useResponsesApi: true,
      apiKey: getRequiredApiKey(),
    });
  }

  return chatSingleton;
}
