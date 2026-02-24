import { z } from "zod";
import { requireAdmin } from "@/lib/auth";
import { errorToResponse } from "@/lib/http";
import { ingestDocsForTenant } from "@/rag/memoryStore";

export const runtime = "nodejs";

const ingestSchema = z.object({
  docs: z
    .array(
      z.object({
        source: z.string().min(1),
        text: z.string().min(1),
      }),
    )
    .min(1),
});

export async function POST(req: Request) {
  try {
    const auth = requireAdmin(req);
    const body = ingestSchema.parse(await req.json());

    const result = await ingestDocsForTenant({
      tenantId: auth.tenantId,
      docs: body.docs,
    });

    return Response.json(result);
  } catch (error) {
    return errorToResponse(error);
  }
}
