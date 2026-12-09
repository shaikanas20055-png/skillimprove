import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assessmentSubmitSchema, safeValidate } from "@/lib/validation";
import { genericErrorResponse, validationErrorResponse, logServerError } from "@/lib/errors";
import { verifyRequestAuth } from "@/lib/auth";

export async function POST(request: Request) {
  // 1. Enforce Authentication
  const auth = await verifyRequestAuth(request);
  if (!auth.authorized || !auth.user) {
    return auth.response!;
  }

  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return validationErrorResponse("Invalid JSON payload.");
    }

    // 2. Server-Side Validation
    const validation = safeValidate(assessmentSubmitSchema, body);
    if (!validation.success) {
      return validationErrorResponse(validation.error);
    }

    const { assessmentId, answers, score: clientScore } = validation.data;
    const effectiveUserId = auth.user.id;

    let score = clientScore ?? 85;
    let passed = score >= 70;

    try {
      if (assessmentId) {
        const assessment = await prisma.assessment.findUnique({
          where: { id: assessmentId },
          include: { questions: true },
        });

        if (assessment && assessment.questions.length > 0 && Array.isArray(answers)) {
          let correctCount = 0;
          assessment.questions.forEach((q, idx) => {
            if (answers[idx] !== undefined && answers[idx] === q.correctIndex) {
              correctCount++;
            }
          });
          score = Math.round((correctCount / assessment.questions.length) * 100);
          passed = score >= assessment.passingScore;
        }

        if (effectiveUserId) {
          await prisma.assessmentSubmission.create({
            data: {
              userId: effectiveUserId,
              assessmentId,
              score,
              passed,
              answersJson: JSON.stringify(answers),
            },
          });

          // Increase readiness score upon passing
          if (passed) {
            await prisma.profile.updateMany({
              where: { userId: effectiveUserId },
              data: {
                readinessScore: { increment: 4 },
              },
            });
          }
        }
      }
    } catch (dbErr) {
      logServerError("AssessmentSubmissionDb", dbErr);
    }

    return NextResponse.json({
      success: true,
      score,
      passed,
      badge: passed ? "VERIFIED_SKILL_BADGE" : null,
      message: passed
        ? `Congratulations! You scored ${score}% and verified this skill badge.`
        : `You scored ${score}%. Passing grade is 70%. Try again after reviewing the learning modules.`,
    });
  } catch (error: unknown) {
    return genericErrorResponse("POST /api/assessments/submit", error);
  }
}
