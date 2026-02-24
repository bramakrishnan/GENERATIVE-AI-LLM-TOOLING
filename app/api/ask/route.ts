import { z } from "zod";
import { requireAuth } from "@/lib/auth";
import { errorToResponse } from "@/lib/http";
import { answerQuestion } from "@/rag/answer";

export const runtime = "nodejs";

const askSchema = z.object({
  question: z.string().min(1),
  promptId: z.string().optional(),
});

export async function POST(req: Request) {
  try {
    const auth = requireAuth(req);
    const body = askSchema.parse(await req.json());

    const result = await answerQuestion({
      tenantId: auth.tenantId,
      question: body.question,
      promptId: body.promptId,
    });

    return Response.json(result);
  } catch (error) {
    return errorToResponse(error);
  }
}
