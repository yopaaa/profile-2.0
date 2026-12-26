import { jwtVerify, SignJWT } from "jose";

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET?.trim();
  if (!secret || secret.length < 16) {
    throw new Error(
      "JWT_SECRET belum dikonfigurasi atau terlalu pendek (minimal 16 karakter)."
    );
  }
  return new TextEncoder().encode(secret);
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

    const { payload } = await jwtVerify(token, getJwtSecret(), {
      algorithms: ["HS256"],
    });

    if (!payload || payload.role !== "admin") return null;

    // Jika ADMIN_EMAIL berubah di env, token lama otomatis tidak berlaku
    const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    if (envEmail && String(payload.email || "").toLowerCase() !== envEmail) {
      return null;
    }

    return payload;
  } catch {
    return null;
  }
}

export function isSameOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return true; // request non-browser / same-origin tanpa Origin header

  try {
    const originHost = new URL(origin).host;
    const host =
      request.headers.get("x-forwarded-host") || request.headers.get("host");
    return Boolean(host && originHost === host);
  } catch {
    return false;
  }
}
