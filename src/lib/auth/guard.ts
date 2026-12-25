import { cache } from "react";
import { cookies } from "next/headers";
import { connectDB } from "@/lib/db/mongoose";
import { RoleModel } from "@/lib/models/Role";
import { UserModel } from "@/lib/models/User";
import { collectPermissions, type Permission } from "@/lib/permissions";
import { SESSION_COOKIE, verifySession } from "@/lib/auth/session";

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  roles: { id: string; name: string; nameBn: string; slug: string }[];
  permissions: Permission[];
  assignedAreaIds: string[];
  isSuperAdmin: boolean;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

export const getAuthUser = cache(async (): Promise<AuthUser | null> => {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const session = await verifySession(token);
  if (!session) return null;

  await connectDB();
  const user = await UserModel.findById(session.sub).lean();
  if (!user || !user.isActive) return null;

  const roles = await RoleModel.find({ _id: { $in: user.roleIds || [] } }).lean();
  const permissions = collectPermissions(roles);

  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    phone: user.phone || "",
    roles: roles.map((r) => ({
      id: String(r._id),
      name: r.name,
      nameBn: (r as { nameBn?: string }).nameBn || r.name,
      slug: r.slug,
    })),
    permissions: Array.from(permissions),
    assignedAreaIds: (user.assignedAreaIds || []).map(String),
    isSuperAdmin: roles.some((r) => r.slug === "super_admin"),
  };
});

export async function requireAuth(permission?: Permission): Promise<AuthUser> {
  const user = await getAuthUser();
  if (!user) throw new AuthError("Authentication required", 401);
  if (permission && !user.permissions.includes(permission)) {
    throw new AuthError("You do not have permission for this action", 403);
  }
  return user;
}
