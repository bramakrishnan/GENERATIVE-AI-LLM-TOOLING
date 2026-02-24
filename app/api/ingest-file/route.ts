import { requireAdmin } from "@/lib/auth";
import { errorToResponse } from "@/lib/http";
import { ingestDocsForTenant } from "@/rag/memoryStore";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const auth = requireAdmin(req);
    const formData = await req.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return Response.json({ error: "Missing file field" }, { status: 400 });
    }

    const text = await file.text();

    const result = await ingestDocsForTenant({
      tenantId: auth.tenantId,
      docs: [
        {
          source: file.name,
          text,
        },
      ],
    });

    return Response.json({
      uploaded: file.name,
      chunksAdded: result.chunksAdded,
    });
  } catch (error) {
    return errorToResponse(error);
  }
}
