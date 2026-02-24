"use client";

import { useState } from "react";

type AskResult = {
  answer: string;
  sources: Array<{ source: string; excerpt: string }>;
};

export default function RagDemoPage() {
  const [tenantId, setTenantId] = useState("tenant-a");
  const [userId, setUserId] = useState("user-1");
  const [role, setRole] = useState<"admin" | "user">("admin");

  const [docSource, setDocSource] = useState("manual-note");
  const [docText, setDocText] = useState("");
  const [question, setQuestion] = useState("");
  const [promptId, setPromptId] = useState("rag_default");

  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const [answer, setAnswer] = useState("");
  const [streamedAnswer, setStreamedAnswer] = useState("");
  const [sources, setSources] = useState<Array<{ source: string; excerpt: string }>>([]);
  const [status, setStatus] = useState("");

  const authHeaders = {
    "x-tenant-id": tenantId,
    "x-user-id": userId,
    "x-role": role,
  };

  async function ingestText() {
    setStatus("Ingesting text...");

    const response = await fetch("/api/ingest", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
      },
      body: JSON.stringify({
        docs: [
          {
            source: docSource,
            text: docText,
          },
        ],
      }),
    });

    const payload = await response.json();

    if (!response.ok) {
      setStatus(`Ingest failed: ${payload.error ?? "unknown error"}`);
      return;
    }

    setStatus(`Ingested ${payload.chunksAdded} chunks`);
  }

  async function ingestFile() {
    if (!selectedFile) {
      setStatus("Choose a file first");
      return;
    }

    setStatus("Uploading file...");
    const formData = new FormData();
    formData.append("file", selectedFile);

    const response = await fetch("/api/ingest-file", {
      method: "POST",
      headers: {
        ...authHeaders,
      },
      body: formData,
    });

    const payload = await response.json();

    if (!response.ok) {
      setStatus(`Upload failed: ${payload.error ?? "unknown error"}`);
      return;
    }

    setStatus(`Uploaded ${payload.uploaded}, chunksAdded=${payload.chunksAdded}`);
  }

  async function ask() {
    setStatus("Asking...");
    setStreamedAnswer("");

    const response = await fetch("/api/ask", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
      },
      body: JSON.stringify({ question, promptId }),
    });

    const payload = (await response.json()) as AskResult & { error?: string };

    if (!response.ok) {
      setStatus(`Ask failed: ${payload.error ?? "unknown error"}`);
      return;
    }

    setAnswer(payload.answer);
    setSources(payload.sources ?? []);
    setStatus("Done");
  }

  async function askStream() {
    setStatus("Streaming answer...");
    setAnswer("");
    setSources([]);
    setStreamedAnswer("");

    const response = await fetch("/api/ask-stream", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...authHeaders,
      },
      body: JSON.stringify({ question, promptId }),
    });

    if (!response.ok) {
      const payload = await response.json();
      setStatus(`Stream failed: ${payload.error ?? "unknown error"}`);
      return;
    }

    if (!response.body) {
      setStatus("No stream body returned");
      return;
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { value, done } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value, { stream: true });
      setStreamedAnswer((prev) => prev + chunk);
    }

    setStatus("Stream finished");
  }

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-4 p-6">
      <h1 className="text-2xl font-semibold">Minimal RAG demo</h1>

      <section className="grid grid-cols-1 gap-2 rounded border p-3">
        <h2 className="font-medium">Auth headers</h2>
        <input className="rounded border p-2" value={tenantId} onChange={(e) => setTenantId(e.target.value)} placeholder="tenant" />
        <input className="rounded border p-2" value={userId} onChange={(e) => setUserId(e.target.value)} placeholder="user" />
        <select className="rounded border p-2" value={role} onChange={(e) => setRole(e.target.value as "admin" | "user")}>
          <option value="admin">admin</option>
          <option value="user">user</option>
        </select>
      </section>

      <section className="grid grid-cols-1 gap-2 rounded border p-3">
        <h2 className="font-medium">Ingest text</h2>
        <input className="rounded border p-2" value={docSource} onChange={(e) => setDocSource(e.target.value)} placeholder="source" />
        <textarea
          className="min-h-32 rounded border p-2"
          value={docText}
          onChange={(e) => setDocText(e.target.value)}
          placeholder="Paste docs text here"
        />
        <button className="rounded border px-3 py-2" onClick={ingestText}>
          Ingest
        </button>
      </section>

      <section className="grid grid-cols-1 gap-2 rounded border p-3">
        <h2 className="font-medium">Ingest file</h2>
        <input type="file" onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)} />
        <button className="rounded border px-3 py-2" onClick={ingestFile}>
          Ingest file
        </button>
      </section>

      <section className="grid grid-cols-1 gap-2 rounded border p-3">
        <h2 className="font-medium">Ask</h2>
        <select className="rounded border p-2" value={promptId} onChange={(e) => setPromptId(e.target.value)}>
          <option value="rag_default">rag_default</option>
          <option value="rag_strict">rag_strict</option>
        </select>
        <input className="rounded border p-2" value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Question" />
        <div className="flex gap-2">
          <button className="rounded border px-3 py-2" onClick={ask}>
            Ask
          </button>
          <button className="rounded border px-3 py-2" onClick={askStream}>
            Ask (stream)
          </button>
        </div>
      </section>

      <p className="text-sm">Status: {status}</p>

      <section className="rounded border p-3">
        <h2 className="font-medium">Answer</h2>
        <p className="whitespace-pre-wrap">{answer}</p>
        <pre className="mt-2 whitespace-pre-wrap rounded border p-2">{streamedAnswer}</pre>
      </section>

      <section className="rounded border p-3">
        <h2 className="font-medium">Sources</h2>
        {sources.length === 0 ? (
          <p className="text-sm">No sources</p>
        ) : (
          <ul className="list-disc space-y-2 pl-5">
            {sources.map((source, index) => (
              <li key={`${source.source}-${index}`}>
                <p className="font-medium">{source.source}</p>
                <p className="text-sm whitespace-pre-wrap">{source.excerpt}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
