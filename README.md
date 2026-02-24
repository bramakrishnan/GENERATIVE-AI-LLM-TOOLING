# Minimal RAG demo (Next.js + LangChain.js)

This is a Next.js App Router + TypeScript demo using an in-memory `MemoryVectorStore` and OpenAI via LangChain.js.

## Requirements

- Node.js 18+
- An OpenAI API key

## Environment

`.env.local` should contain:

```bash
OPENAI_API_KEY="your-key"
```

You asked for this export format as well:

```bash
export OPENAI_API_KEY="your-key"
```

## Run

```bash
npm install
npm run dev
```

Open:

- `http://localhost:3000/rag-demo`

## Auth headers

All API routes require:

- `x-tenant-id`
- `x-user-id`
- `x-role` (`admin` or `user`)

Ingest routes require `x-role: admin`.

## API examples (curl)

### Ingest JSON

```bash
curl -X POST http://localhost:3000/api/ingest \
	-H "Content-Type: application/json" \
	-H "x-tenant-id: tenant-a" \
	-H "x-user-id: admin-1" \
	-H "x-role: admin" \
	-d '{"docs":[{"source":"notes","text":"Paris is the capital of France."}]}'
```

### Ingest file

```bash
curl -X POST http://localhost:3000/api/ingest-file \
	-H "x-tenant-id: tenant-a" \
	-H "x-user-id: admin-1" \
	-H "x-role: admin" \
	-F "file=@./sample.txt"
```

### Ask

```bash
curl -X POST http://localhost:3000/api/ask \
	-H "Content-Type: application/json" \
	-H "x-tenant-id: tenant-a" \
	-H "x-user-id: user-1" \
	-H "x-role: user" \
	-d '{"question":"What is the capital of France?","promptId":"rag_default"}'
```

### Ask stream (`-N`)

```bash
curl -N -X POST http://localhost:3000/api/ask-stream \
	-H "Content-Type: application/json" \
	-H "x-tenant-id: tenant-a" \
	-H "x-user-id: user-1" \
	-H "x-role: user" \
	-d '{"question":"What is the capital of France?","promptId":"rag_strict"}'
```
