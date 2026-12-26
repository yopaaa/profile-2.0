import { jwtVerify, SignJWT } from "jose";

export function getJwtSecret() {
  return new TextEncoder().encode(
    process.env.JWT_SECRET || "rahasia-super-aman"
  );
}

export function getAdminEnvAccount() {
  const email = process.env.ADMIN_EMAIL?.trim();
  const passwordHash = process.env.ADMIN_PASSWORD_HASH?.trim();
  const name = process.env.ADMIN_NAME?.trim() || "Admin";

  if (!email || !passwordHash) {
    return null;
  }

  return {
    email,
    passwordHash,
    name,
    role: "admin",
  };
}

export async function signAdminToken(user) {
  return new SignJWT({
    email: user.email,
    name: user.name || "Admin",
    role: user.role || "admin",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function authenticateAdmin(request) {
  try {
    const token = request.cookies.get("token")?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, getJwtSecret());
    return payload && payload.role === "admin" ? payload : null;
  } catch {
    return null;
  }
}
