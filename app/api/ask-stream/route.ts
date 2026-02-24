import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { errorToResponse } from "@/lib/http";
import { streamAnswer } from "@/rag/answer";

export const runtime = "nodejs";

const askSchema = z.object({
  question: z.string().min(1),
  promptId: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const auth = requireAuth(req);
    const body = askSchema.parse(await req.json());

    const stream = await streamAnswer({
      tenantId: auth.tenantId,
      question: body.question,
      promptId: body.promptId,
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    return errorToResponse(error);
  }
}
