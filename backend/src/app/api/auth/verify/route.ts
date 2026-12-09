import { NextResponse } from "next/server";
import { rateLimiter, RATE_LIMIT_CONFIGS, getClientIp } from "@/lib/rate-limiter";
import { firebaseVerifySchema, safeValidate } from "@/lib/validation";
import { signSessionToken } from "@/lib/auth";
import { verifyFirebaseIdToken, syncFirebaseUserWithDatabase } from "@/lib/firebase-admin";
import {
  GENERIC_ERRORS,
  genericErrorResponse,
  validationErrorResponse,
  rateLimitResponse,
  logServerError,
} from "@/lib/errors";

export async function POST(request: Request) {
  const clientIp = getClientIp(request);

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return validationErrorResponse("Invalid JSON payload.");
    }

    // 1. Server-Side Validation
    const validation = safeValidate(firebaseVerifySchema, body);
    if (!validation.success) {
      return validationErrorResponse(validation.error);
    }

    const { idToken, role } = validation.data;
    const rateLimitKey = `firebase-verify:${clientIp}`;

    // 2. Rate Limiting Check
    const rateStatus = rateLimiter.check(rateLimitKey, RATE_LIMIT_CONFIGS.AUTH_VERIFY);
    if (!rateStatus.allowed) {
      return rateLimitResponse(rateStatus.resetSeconds, false);
    }

    // 3. Verify Firebase ID Token
    const firebaseUser = await verifyFirebaseIdToken(idToken);
    if (!firebaseUser) {
      // Consume attempt on invalid token
      rateLimiter.consume(rateLimitKey, RATE_LIMIT_CONFIGS.AUTH_VERIFY);
      logServerError("FirebaseTokenVerificationFailed", { clientIp });

      // Generic authentication error
      return NextResponse.json(
        {
          success: false,
          error: GENERIC_ERRORS.INVALID_CREDENTIALS,
        },
        { status: 401 }
      );
    }

    // 4. Synchronize user with database
    const dbUser = await syncFirebaseUserWithDatabase(firebaseUser, role || "STUDENT");
    const resolvedRole = (dbUser?.role?.toLowerCase() || role?.toLowerCase() || "student");
    const resolvedId = dbUser?.id || firebaseUser.uid;
    const resolvedName = dbUser?.name || firebaseUser.name || firebaseUser.email.split("@")[0];

    const token = signSessionToken({
      id: resolvedId,
      email: firebaseUser.email,
      name: resolvedName,
      role: resolvedRole,
    });

    // 5. Return sanitized user data with session token and secure cookie
    const response = NextResponse.json({
      success: true,
      token,
      user: {
        id: resolvedId,
        name: resolvedName,
        email: firebaseUser.email,
        role: resolvedRole,
        readinessScore: dbUser?.profile?.readinessScore ?? 82,
      },
      message: "Firebase session authenticated successfully",
    });

    response.cookies.set({
      name: "skill_token",
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60,
      path: "/",
    });

    return response;
  } catch (error: unknown) {
    return genericErrorResponse("POST /api/auth/verify", error);
  }
}
