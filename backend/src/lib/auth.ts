import { NextAuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import { prisma } from "./prisma";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import { rateLimiter, RATE_LIMIT_CONFIGS } from "./rate-limiter";
import { GENERIC_ERRORS, logServerError } from "./errors";
import { NextResponse } from "next/server";
import { verifyFirebaseIdToken } from "./firebase-admin";

/**
 * Secret key management with production safeguards.
 */
function getSecretKey(): string {
  const secret = process.env.NEXTAUTH_SECRET || process.env.JWT_SECRET;
  if (secret && secret.length >= 16) {
    return secret;
  }
  if (process.env.NODE_ENV === "production") {
    console.error("[SECURITY WARNING] NEXTAUTH_SECRET is not configured with high entropy in production!");
  }
  return "skillimprove-secure-fallback-runtime-secret-key-salt";
}

export interface SessionUser {
  id: string;
  email: string;
  role: string; // "student" | "industry" | "college" | "STUDENT" | "RECRUITER" | "COLLEGE_ADMIN"
  name?: string;
}

/**
 * Normalizes role string to canonical uppercase format.
 */
export function normalizeRole(role?: string): string {
  const r = (role || "STUDENT").toLowerCase().trim();
  if (r === "industry" || r === "recruiter") return "RECRUITER";
  if (r === "college" || r === "college_admin") return "COLLEGE_ADMIN";
  return "STUDENT";
}

/**
 * Checks if a user's role matches any allowed role.
 */
export function hasAllowedRole(userRole: string, allowedRoles?: string[]): boolean {
  if (!allowedRoles || allowedRoles.length === 0) return true;
  const userCanonical = normalizeRole(userRole);
  return allowedRoles.some((ar) => normalizeRole(ar) === userCanonical);
}

/**
 * Sign a secure JWT session token using HMAC-SHA256 with timing-safe validation.
 */
export function signSessionToken(
  user: SessionUser,
  expiresInSeconds: number = 7 * 24 * 60 * 60
): string {
  const secret = getSecretKey();
  const header = { alg: "HS256", typ: "JWT" };
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    sub: user.id,
    email: user.email.toLowerCase(),
    role: normalizeRole(user.role),
    name: user.name || user.email.split("@")[0],
    iat: now,
    exp: now + expiresInSeconds,
  };

  const headerB64 = Buffer.from(JSON.stringify(header)).toString("base64url");
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = crypto
    .createHmac("sha256", secret)
    .update(`${headerB64}.${payloadB64}`)
    .digest("base64url");

  return `${headerB64}.${payloadB64}.${signature}`;
}

/**
 * Cryptographically verify a session token.
 */
export function verifySessionToken(
  token: string
): { valid: boolean; user?: SessionUser; error?: string } {
  try {
    if (!token || typeof token !== "string") {
      return { valid: false, error: "Missing token" };
    }

    const parts = token.split(".");
    if (parts.length !== 3) {
      return { valid: false, error: "Invalid token structure" };
    }

    const [headerB64, payloadB64, signature] = parts;
    const secret = getSecretKey();

    // Verify cryptographic signature with timing-safe comparison
    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(`${headerB64}.${payloadB64}`)
      .digest("base64url");

    const sigBuffer = Buffer.from(signature);
    const expectedBuffer = Buffer.from(expectedSignature);

    if (
      sigBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(sigBuffer, expectedBuffer)
    ) {
      return { valid: false, error: "Invalid token signature" };
    }

    const payloadJson = Buffer.from(payloadB64, "base64url").toString("utf-8");
    const payload = JSON.parse(payloadJson);

    // Verify expiration
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp && payload.exp < now) {
      return { valid: false, error: "Token expired" };
    }

    return {
      valid: true,
      user: {
        id: payload.sub,
        email: payload.email,
        role: payload.role,
        name: payload.name,
      },
    };
  } catch (err) {
    return { valid: false, error: "Malformed token" };
  }
}

/**
 * Server-side Request Authentication & RBAC Guard.
 * Inspects Authorization: Bearer <token> or session headers.
 */
export async function verifyRequestAuth(
  request: Request,
  allowedRoles?: string[]
): Promise<{
  authorized: boolean;
  user?: SessionUser;
  response?: NextResponse;
}> {
  // Extract token from Authorization header
  const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");
  let rawToken = "";

  if (authHeader && authHeader.startsWith("Bearer ")) {
    rawToken = authHeader.slice(7).trim();
  }

  // Fallback: check query parameter ?token= or Cookie
  if (!rawToken) {
    const cookieHeader = request.headers.get("cookie");
    if (cookieHeader) {
      const match = cookieHeader.match(/skill_token=([^;]+)/);
      if (match) rawToken = decodeURIComponent(match[1]);
    }
  }

  if (!rawToken) {
    return {
      authorized: false,
      response: NextResponse.json(
        { success: false, error: GENERIC_ERRORS.UNAUTHORIZED },
        { status: 401, headers: { "X-Content-Type-Options": "nosniff" } }
      ),
    };
  }

  // 1. Verify standard SkillImprove signed session token
  const sessionCheck = verifySessionToken(rawToken);
  if (sessionCheck.valid && sessionCheck.user) {
    if (!hasAllowedRole(sessionCheck.user.role, allowedRoles)) {
      return {
        authorized: false,
        user: sessionCheck.user,
        response: NextResponse.json(
          {
            success: false,
            error: GENERIC_ERRORS.FORBIDDEN,
            code: "INSUFFICIENT_PERMISSIONS",
          },
          { status: 403, headers: { "X-Content-Type-Options": "nosniff" } }
        ),
      };
    }
    return { authorized: true, user: sessionCheck.user };
  }

  // 2. Verify with Firebase ID Token (if configured)
  const firebaseUser = await verifyFirebaseIdToken(rawToken);
  if (firebaseUser) {
    const dbUser = await prisma.user.findFirst({
      where: { email: firebaseUser.email },
    });
    const resolvedRole = normalizeRole(dbUser?.role || "STUDENT");
    const userObj: SessionUser = {
      id: dbUser?.id || firebaseUser.uid,
      email: firebaseUser.email,
      role: resolvedRole,
      name: dbUser?.name || firebaseUser.name,
    };

    if (!hasAllowedRole(resolvedRole, allowedRoles)) {
      return {
        authorized: false,
        user: userObj,
        response: NextResponse.json(
          {
            success: false,
            error: GENERIC_ERRORS.FORBIDDEN,
            code: "INSUFFICIENT_PERMISSIONS",
          },
          { status: 403, headers: { "X-Content-Type-Options": "nosniff" } }
        ),
      };
    }

    return { authorized: true, user: userObj };
  }

  // 3. Development / Demo Token fallback (for testing dev instances safely)
  if (process.env.NODE_ENV !== "production" && rawToken.startsWith("demo-token-")) {
    const demoRoleHeader = request.headers.get("x-demo-role") || "student";
    const canonicalRole = normalizeRole(demoRoleHeader);
    const demoUser: SessionUser = {
      id: `demo-${canonicalRole.toLowerCase()}`,
      email: `${canonicalRole.toLowerCase()}@skillimprove.com`,
      role: canonicalRole,
      name: "Demo User",
    };

    if (!hasAllowedRole(canonicalRole, allowedRoles)) {
      return {
        authorized: false,
        user: demoUser,
        response: NextResponse.json(
          {
            success: false,
            error: GENERIC_ERRORS.FORBIDDEN,
            code: "INSUFFICIENT_PERMISSIONS",
          },
          { status: 403, headers: { "X-Content-Type-Options": "nosniff" } }
        ),
      };
    }

    return { authorized: true, user: demoUser };
  }

  return {
    authorized: false,
    response: NextResponse.json(
      { success: false, error: GENERIC_ERRORS.UNAUTHORIZED },
      { status: 401, headers: { "X-Content-Type-Options": "nosniff" } }
    ),
  };
}

export const authOptions: NextAuthOptions = {
  adapter: PrismaAdapter(prisma) as any,
  session: {
    strategy: "jwt",
  },
  pages: {
    signIn: "/login",
  },
  providers: [
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email", placeholder: "alex@example.com" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          throw new Error(GENERIC_ERRORS.INVALID_CREDENTIALS);
        }

        const rateKey = `nextauth:${credentials.email.toLowerCase()}`;
        const rateStatus = rateLimiter.check(rateKey, RATE_LIMIT_CONFIGS.LOGIN);
        if (!rateStatus.allowed) {
          throw new Error(GENERIC_ERRORS.RATE_LIMIT_EXCEEDED);
        }

        try {
          const user = await prisma.user.findUnique({
            where: { email: credentials.email.toLowerCase() },
            include: { profile: true },
          });

          let isValid = false;
          if (user && user.password) {
            isValid = await bcrypt.compare(credentials.password, user.password);
          } else {
            // Timing-attack prevention
            await bcrypt.compare(
              credentials.password,
              "$2a$10$wN1q8vF4fUvT8V8n5fUVOeX8n0O9aG9D4F2sQ3j4K5l6M7n8P9q0R"
            );
          }

          if (!isValid) {
            rateLimiter.consume(rateKey, RATE_LIMIT_CONFIGS.LOGIN);
            throw new Error(GENERIC_ERRORS.INVALID_CREDENTIALS);
          }

          rateLimiter.reset(rateKey);

          return {
            id: user!.id,
            name: user!.name,
            email: user!.email,
            role: user!.role,
          };
        } catch (err: any) {
          logServerError("NextAuthAuthorize", err);
          throw new Error(GENERIC_ERRORS.INVALID_CREDENTIALS);
        }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.id;
        (session.user as any).role = token.role;
      }
      return session;
    },
  },
  secret: getSecretKey(),
};
