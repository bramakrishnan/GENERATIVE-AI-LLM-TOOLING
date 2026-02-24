export type UserRole = "admin" | "user";

export type AuthContext = {
  tenantId: string;
  userId: string;
  role: UserRole;
};

export class UnauthorizedError extends Error {
  status = 401;

  constructor(message = "Unauthorized") {
    super(message);
    this.name = "UnauthorizedError";
  }
}

export class ForbiddenError extends Error {
  status = 403;

  constructor(message = "Forbidden") {
    super(message);
    this.name = "ForbiddenError";
  }
}

export function requireAuth(req: Request): AuthContext {
  const tenantId = req.headers.get("x-tenant-id")?.trim();
  const userId = req.headers.get("x-user-id")?.trim();
  const roleHeader = req.headers.get("x-role")?.trim();

  if (!tenantId || !userId || !roleHeader) {
    throw new UnauthorizedError("Missing auth headers");
  }

  if (roleHeader !== "admin" && roleHeader !== "user") {
    throw new UnauthorizedError("Invalid role");
  }

  return {
    tenantId,
    userId,
    role: roleHeader,
  };
}

export function requireAdmin(req: Request): AuthContext {
  const auth = requireAuth(req);

  if (auth.role !== "admin") {
    throw new ForbiddenError("Admin role required");
  }

  return auth;
}
