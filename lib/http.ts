import { ZodError } from "zod";
import { ForbiddenError, UnauthorizedError } from "@/lib/auth";

export function errorToResponse(error: unknown): Response {
  if (error instanceof Error) {
    console.error(error);
  }

  if (error instanceof UnauthorizedError || error instanceof ForbiddenError) {
    return Response.json({ error: error.message }, { status: error.status });
  }

  if (error instanceof ZodError) {
    return Response.json(
      {
        error: "Invalid request body",
        details: error.issues,
      },
      { status: 400 },
    );
  }

  if (error instanceof Error && error.message.startsWith("Invalid promptId")) {
    return Response.json({ error: error.message }, { status: 400 });
  }

  const maybeOpenAiStatus =
    typeof error === "object" && error !== null && "status" in error
      ? (error as { status?: unknown }).status
      : undefined;
  const maybeOpenAiMessage =
    typeof error === "object" && error !== null && "error" in error
      ? (error as { error?: { message?: string } }).error?.message
      : undefined;

  if (typeof maybeOpenAiStatus === "number") {
    return Response.json(
      {
        error:
          maybeOpenAiMessage ??
          (error instanceof Error ? error.message : "OpenAI request failed"),
      },
      { status: maybeOpenAiStatus >= 400 && maybeOpenAiStatus < 600 ? maybeOpenAiStatus : 502 },
    );
  }

  if (error instanceof Error && process.env.NODE_ENV !== "production") {
    return Response.json({ error: error.message }, { status: 500 });
  }

  return Response.json({ error: "Internal server error" }, { status: 500 });
}
